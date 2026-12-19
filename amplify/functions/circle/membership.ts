import {
  MOST_MEMBERS,
  type BoughtLock,
  type JoinedCircle,
  type LeftCircle,
} from "../../../shared/api";
import {
  changeCircle,
  check,
  circleFor,
  circleRow,
  inviteMatches,
  notice,
  participants,
  refuse,
  remove,
  rowsOf,
  settle,
  SHIPPING,
  transact,
  update,
  type CircleRow,
} from "../_common";
import { textOf } from "./create";

const LONGEST_NAME = 60;
const EDITABLE = "(#status = :open OR #status = :failed)";
const editable = { open: "open", failed: "failed" };

export interface JoinCircleArgs {
  circleId: string;
  token: string;
  name: string;
  city: string;
}

export async function joinCircle(args: JoinCircleArgs, caller: string): Promise<JoinedCircle> {
  const { circleId } = args;
  const name = textOf(args.name, LONGEST_NAME) ?? refuse("invalid_name");
  const city = textOf(args.city, LONGEST_NAME) ?? refuse("invalid_city");
  return settle(async () => {
    const circle = await circleRow(circleId);
    if (!circle || !inviteMatches(args.token, circle.inviteTokenHash)) {
      return refuse("invite_invalid");
    }
    if (circle.status !== "open") return refuse("circle_closed");
    const known = circle.memberIds.includes(caller);
    if (!known && circle.memberIds.length >= MOST_MEMBERS) return refuse("circle_full");
    await transact([
      known
        ? check(
            "Circle",
            { id: circleId },
            {
              when: "#status = :open AND contains(#memberIds, :me)",
              values: { open: "open", me: caller },
            },
          )
        : changeCircle(circleId, {
            also: ["#memberIds = list_append(#memberIds, :joining)"],
            when: "#status = :open AND size(#memberIds) < :most AND NOT contains(#memberIds, :me)",
            values: { open: "open", most: MOST_MEMBERS, me: caller, joining: [caller] },
          }),
      update(
        "Member",
        { circleId, userId: caller },
        {
          set: { name, city, expiresAt: circle.expiresAt },
          also: ["#joinedAt = if_not_exists(#joinedAt, :now)"],
          values: { now: new Date().toISOString() },
        },
      ),
    ]);
    return { circleId, joined: true };
  });
}

async function leaveBeforeDraw(circle: CircleRow, caller: string): Promise<LeftCircle> {
  const at = circle.memberIds.indexOf(caller);
  const named = (await rowsOf("PublicRule", circle.id)).filter(
    ({ a, b }) => a === caller || b === caller,
  );
  await transact([
    circle.organizerId === caller
      ? check("Circle", { id: circle.id }, { when: EDITABLE, values: editable })
      : changeCircle(circle.id, {
          drop: [`memberIds[${at}]`],
          when: `#memberIds[${at}] = :me AND ${EDITABLE}`,
          values: { ...editable, me: caller },
        }),
    remove("Member", { circleId: circle.id, userId: caller }),
    remove("Veto", { circleId: circle.id, userId: caller }),
    ...named.map(({ ruleId }) => remove("PublicRule", { circleId: circle.id, ruleId })),
  ]);
  return { left: true, leaving: false };
}

async function askToLeave(circle: CircleRow, caller: string): Promise<LeftCircle> {
  const me = (await participants(circle.id)).find(({ userId }) => userId === caller);
  if (!me) return refuse("not_taking_part");
  if (!me.leavingAt) {
    await transact([
      check("Circle", { id: circle.id }, { when: "#status = :drawn", values: { drawn: "drawn" } }),
      update(
        "Member",
        { circleId: circle.id, userId: caller },
        {
          set: { leavingAt: new Date().toISOString() },
          when: "attribute_exists(#userId) AND attribute_not_exists(#leftAt)",
        },
      ),
      notice(circle, circle.organizerId, "member_leaving", caller),
    ]);
  }
  return { left: false, leaving: true };
}

export function leaveCircle(
  { circleId }: { circleId: string },
  caller: string,
): Promise<LeftCircle> {
  return settle(async () => {
    const circle = await circleRow(circleId);
    if (!circle?.memberIds.includes(caller)) return { left: true, leaving: false };
    if (circle.status === "drawing") return refuse("draw_in_progress");
    if (circle.status === "revealed") return refuse("circle_closed");
    return circle.status === "drawn" ? askToLeave(circle, caller) : leaveBeforeDraw(circle, caller);
  });
}

export interface SetBoughtArgs {
  circleId: string;
  bought: boolean;
  version?: number | null;
}

export function setBought(
  { circleId, bought, version }: SetBoughtArgs,
  caller: string,
): Promise<BoughtLock> {
  return settle(async () => {
    const circle = await circleFor(circleId, caller);
    if (circle.status === "revealed") return refuse("circle_closed");
    if (circle.status !== "drawn") return refuse("not_drawn_yet");
    const me = (await participants(circleId)).find(({ userId }) => userId === caller);
    if (!me) return refuse("not_taking_part");
    const seen = version ?? me.resealed ?? 0;
    if ((me.resealed ?? 0) > seen) return refuse("envelope_changed");
    if (Boolean(me.boughtAt) !== bought) {
      await transact([
        update(
          "Member",
          { circleId, userId: caller },
          {
            set: { boughtAt: bought ? new Date().toISOString() : undefined },
            drop: bought ? [] : ["boughtAt", ...SHIPPING],
            when: "attribute_exists(#userId) AND attribute_not_exists(#leftAt) AND (attribute_not_exists(#resealed) OR #resealed <= :seen)",
            values: { seen },
          },
        ),
      ]);
    }
    return { bought };
  });
}
