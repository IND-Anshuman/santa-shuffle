import { FEWEST_TO_DRAW, type StartedDraw } from "../../../shared/api";
import {
  changeCircle,
  organizedBy,
  participants,
  refuse,
  resolver,
  settle,
  transact,
} from "../_common";
import { busyUntil, hasStalled, hasWorkflow, launch } from "../_common/workflow";
import { runDraw } from "../draw-steps/inline";
import { handler as release } from "../draw-steps/release";

const MACHINE = "DRAW_SM_ARN";

interface Claim {
  version: number;
  isNew: boolean;
}

async function claim(circleId: string, caller: string): Promise<Claim> {
  return settle(async () => {
    const circle = await organizedBy(circleId, caller);
    const { status, drawVersion } = circle;
    if (status === "drawn" || status === "revealed") return refuse("already_drawn");
    if (status === "drawing") {
      if (!hasStalled(circle)) return { version: drawVersion, isNew: false };
    } else if ((await participants(circleId)).length < FEWEST_TO_DRAW) {
      return refuse("too_few_members");
    }
    const version = drawVersion + 1;
    await transact([
      changeCircle(circleId, {
        set: { status: "drawing", drawVersion: version, busyUntil: busyUntil(MACHINE) },
        drop: ["staged", "unsent", "trouble"],
        when: "#status = :was AND #drawVersion = :seen",
        values: { was: status, seen: drawVersion },
      }),
    ]);
    return { version, isNew: true };
  });
}

async function startDraw({ circleId }: { circleId: string }, caller: string): Promise<StartedDraw> {
  const { version, isNew } = await claim(circleId, caller);
  if (isNew || hasWorkflow(MACHINE)) {
    const run = { circleId, version };
    try {
      await launch(MACHINE, "v", run, runDraw);
    } catch (error) {
      if (isNew) await release(run);
      throw error;
    }
  }
  return { status: "drawing", version };
}

export const handler = resolver({ startDraw });
