import type { HealMeter, StartedHeal } from "../../../shared/api";
import { previewHeal as measure } from "../../../shared/heal";
import type { HealMode, MemberId } from "../../../shared/types";
import { isHealMode } from "../circle/rules";
import {
  changeCircle,
  organizedBy,
  refuse,
  resolver,
  rowsOf,
  settle,
  transact,
  type CircleRow,
} from "../_common";
import { busyUntil, hasStalled, hasWorkflow, launch } from "../_common/workflow";
import { handler as release } from "../draw-steps/release";
import { runHeal } from "../heal-step/inline";
import { drawnCircle, healable } from "./drawn";

const MACHINE = "HEAL_SM_ARN";

interface HealArgs {
  circleId: string;
  leavingId: MemberId;
  mode?: HealMode | null;
}

const isBusy = (circle: CircleRow) => Boolean(circle.healing || circle.staged || circle.unsent);

const hasLeft = async (circleId: string, member: MemberId) =>
  (await rowsOf("Member", circleId)).some(({ userId, leftAt }) => userId === member && leftAt);

async function remember(circle: CircleRow, stuck: boolean) {
  if (stuck === Boolean(circle.stuck)) return;
  await transact([
    changeCircle(circle.id, {
      set: { stuck: stuck || undefined },
      drop: stuck ? [] : ["stuck"],
      when: "#status = :drawn AND #drawVersion = :seen AND #rulesVersion = :edited",
      values: { drawn: "drawn", seen: circle.drawVersion, edited: circle.rulesVersion },
    }),
  ]);
}

async function meterFor(
  circle: CircleRow,
  leavingId: MemberId,
  mode: HealMode,
): Promise<HealMeter> {
  const { members, healing } = await drawnCircle(circle);
  if (!members.some(({ userId, leavingAt }) => userId === leavingId && leavingAt)) {
    return refuse("not_leaving");
  }
  const meter = healable(() => measure({ ...healing, leaving: leavingId, mode }));
  await remember(circle, !meter);
  return meter ? { ...meter, remaining: members.length - 1 } : refuse("no_valid_heal");
}

function modeOf(circle: CircleRow, mode: HealArgs["mode"]): HealMode {
  const chosen = mode ?? circle.healMode;
  return isHealMode(chosen) ? chosen : refuse("invalid_heal_mode");
}

async function drawnBy(circleId: string, caller: string): Promise<CircleRow> {
  const circle = await organizedBy(circleId, caller);
  if (circle.status === "revealed") return refuse("circle_closed");
  return circle.status === "drawn" ? circle : refuse("not_drawn_yet");
}

function previewHeal({ circleId, leavingId, mode }: HealArgs, caller: string) {
  return settle(async () => {
    const circle = await drawnBy(circleId, caller);
    if (circle.healing && !hasStalled(circle)) return refuse("repair_in_progress");
    return meterFor(circle, leavingId, modeOf(circle, mode));
  });
}

interface Claim {
  version: number;
  isNew: boolean;
  isDone?: boolean;
}

async function claim({ circleId, leavingId, mode }: HealArgs, caller: string): Promise<Claim> {
  return settle(async () => {
    let circle = await drawnBy(circleId, caller);
    if (isBusy(circle)) {
      if (!hasStalled(circle)) {
        if (circle.healing?.leavingId !== leavingId) return refuse("repair_in_progress");
        return { version: circle.healing.version, isNew: false };
      }
      await release({ circleId, version: circle.drawVersion });
      circle = await drawnBy(circleId, caller);
    }
    if (await hasLeft(circleId, leavingId)) {
      return { version: circle.drawVersion, isNew: false, isDone: true };
    }
    const chosen = modeOf(circle, mode);
    const meter = await meterFor(circle, leavingId, chosen);
    if (meter.mode === "full" && chosen !== "full") return refuse("needs_full_redraw");

    const version = circle.drawVersion + 1;
    await transact([
      changeCircle(circleId, {
        set: {
          drawVersion: version,
          busyUntil: busyUntil(MACHINE),
          healing: { version, leavingId, mode: chosen },
        },
        when: "#status = :drawn AND #drawVersion = :seen AND attribute_not_exists(#healing) AND attribute_not_exists(#staged) AND attribute_not_exists(#unsent)",
        values: { drawn: "drawn", seen: circle.drawVersion },
      }),
    ]);
    return { version, isNew: true };
  });
}

async function confirmHeal(args: HealArgs, caller: string): Promise<StartedHeal> {
  const { version, isNew, isDone } = await claim(args, caller);
  if (isNew || (hasWorkflow(MACHINE) && !isDone)) {
    const run = { circleId: args.circleId, version };
    try {
      await launch(MACHINE, "h", run, runHeal);
    } catch (error) {
      if (isNew) await release(run);
      throw error;
    }
  }
  return { status: "healing", version };
}

export const handler = resolver({ previewHeal, confirmHeal });
