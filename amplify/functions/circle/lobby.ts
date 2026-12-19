import { FEWEST_TO_DRAW, MOST_MEMBERS, type Lobby } from "../../../shared/api";
import { daysBefore, revealIsOpen } from "../../../shared/calendar";
import { circleFor, participants, rowsOf } from "../_common";
import { hasStalled } from "../_common/workflow";

export async function lobby({ circleId }: { circleId: string }, caller: string): Promise<Lobby> {
  const circle = await circleFor(circleId, caller);
  const [members, rules] = await Promise.all([
    participants(circleId),
    rowsOf("PublicRule", circleId),
  ]);
  const isOrganizer = circle.organizerId === caller;
  const me = members.find(({ userId }) => userId === caller);
  const repairing = isOrganizer ? ((circle.healing ?? circle.unsent)?.leavingId ?? null) : null;
  const isWaiting = isOrganizer && (circle.status === "drawing" || repairing !== null);
  const present = new Set(members.map(({ userId }) => userId));
  return {
    circle: {
      id: circle.id,
      name: circle.name,
      status: circle.status,
      budgetMin: circle.budgetMin ?? null,
      budgetMax: circle.budgetMax ?? null,
      currency: circle.currency,
      revealDate: circle.revealDate,
      revealTz: circle.revealTz,
      shipBy: daysBefore(circle.revealDate, circle.shipByDays),
      noSwaps: circle.noSwaps,
      healMode: circle.healMode,
      organizerId: circle.organizerId,
    },
    members: [...members]
      .sort((left, right) => left.joinedAt.localeCompare(right.joinedAt))
      .map(({ userId, name, city, leavingAt, shippedAt, proofAt, receivedAt }) => ({
        id: userId,
        name,
        city,
        ...(isOrganizer || userId === caller
          ? {
              leaving: Boolean(leavingAt),
              shipped: Boolean(shippedAt),
              proof: Boolean(proofAt),
              received: Boolean(receivedAt),
            }
          : {}),
      })),
    counts: { members: members.length, fewest: FEWEST_TO_DRAW, most: MOST_MEMBERS },
    rules: rules
      .filter(({ a, b }) => present.has(a) && present.has(b))
      .filter(({ a, b }) => isOrganizer || a === caller || b === caller)
      .map(({ a, b }) => ({ a, b })),
    me: {
      isOrganizer,
      takingPart: Boolean(me),
      leaving: Boolean(me?.leavingAt),
      bought: Boolean(me?.boughtAt),
      shipped: Boolean(me?.shippedAt),
      received: Boolean(me?.receivedAt),
    },
    revealOpen:
      ["drawn", "revealed"].includes(circle.status) &&
      revealIsOpen(circle.revealDate, circle.revealTz, new Date()),
    repairing,
    stalled: isWaiting && hasStalled(circle),
    trouble: isOrganizer && circle.status === "failed" ? (circle.trouble ?? null) : null,
  };
}
