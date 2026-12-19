import { createHmac } from "node:crypto";
import type { NoticeKind } from "../../../shared/api";
import type { Diagnosis, MemberId } from "../../../shared/types";
import { put, type CircleRow } from "./dynamo";

export const GENERIC_TROUBLE =
  "No valid draw with the current rules. Try removing a pair rule or ask people to loosen their private choices.";

const SMALLEST_TO_EXPLAIN = 5;

const BODIES: Record<NoticeKind, string> = {
  draw_failed: GENERIC_TROUBLE,
  envelope_ready: "Your envelope is ready. Open it to see who you're buying for.",
  recipient_changed: "Your envelope was resealed. Open it again to see who you're buying for.",
  draw_interrupted: "The draw didn't finish, so nothing was sealed. You can press Draw again.",
  veto_prompt:
    "The draw is stuck on private choices. Loosening one of yours could help. Nobody else is told.",
  member_leaving: "Someone can't make it any more. Open the circle to repair the draw.",
  heal_interrupted: "The repair didn't finish, so no envelope changed. You can try again.",
  ship_reminder:
    "Your gift isn't marked as posted yet. Send it soon so it arrives before reveal night, then tick shipped.",
};

export function notice(
  circle: Pick<CircleRow, "id" | "expiresAt" | "noticeSeed">,
  userId: MemberId,
  kind: NoticeKind,
  occasion: string | number,
  body = BODIES[kind],
) {
  const now = new Date().toISOString();
  const id = createHmac("sha256", circle.noticeSeed)
    .update([kind, occasion, userId].join("|"))
    .digest("hex");
  return put("Notice", {
    __typename: "Notice",
    id,
    owner: userId,
    userId,
    circleId: circle.id,
    kind,
    body,
    read: false,
    expiresAt: circle.expiresAt,
    createdAt: now,
    updatedAt: now,
  });
}

const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);

export function troubleFor(
  found: Diagnosis | null,
  size: number,
  nameOf: (member: MemberId) => string,
): string {
  if (!found || size < SMALLEST_TO_EXPLAIN) return GENERIC_TROUBLE;
  if (found.cause === "private") {
    return "No valid draw yet: private preferences are too tight. The people who can help have been asked privately.";
  }
  const pairs = found.fixes
    .slice(0, 3)
    .map(({ a, b }) => `${nameOf(a)} and ${nameOf(b)}`)
    .join(", or ");
  if (found.cause === "swaps") {
    const other = pairs ? `remove the rule for ${pairs}` : "loosen a few pair rules";
    return `The pair rules leave no valid draw while no-swaps is on. Turn it off, or ${other}.`;
  }
  const choice = found.recipients === 0 ? "nobody" : `only ${people(found.recipients)}`;
  const advice = pairs
    ? `Removing the rule for ${pairs} would fix it.`
    : "Removing one pair rule isn't enough, so try loosening a few.";
  return `${people(found.givers)} can give to ${choice}. ${advice}`;
}
