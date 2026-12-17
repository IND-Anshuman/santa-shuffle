import type { Assignment, BlockedPair, MemberId } from "../../shared/types";

export const people = (size: number): MemberId[] =>
  Array.from({ length: size }, (_, i) => `m${String(i).padStart(2, "0")}`);

export const pairsAmong = (members: MemberId[]): BlockedPair[] =>
  members.flatMap((a, i) => members.slice(i + 1).map((b) => ({ a, b })));

export function isBlocked(blocked: BlockedPair[], giver: MemberId, recipient: MemberId): boolean {
  return blocked.some(
    ({ a, b }) => (a === giver && b === recipient) || (a === recipient && b === giver),
  );
}

export function* everyDraw(
  members: MemberId[],
  blocked: BlockedPair[],
  noSwaps: boolean,
): Generator<Assignment> {
  const drawn: Assignment = new Map();
  const taken = new Set<MemberId>();
  function* extend(next: number): Generator<Assignment> {
    if (next === members.length) {
      yield new Map(drawn);
      return;
    }
    const giver = members[next];
    for (const recipient of members) {
      if (recipient === giver || taken.has(recipient)) continue;
      if (isBlocked(blocked, giver, recipient)) continue;
      if (noSwaps && drawn.get(recipient) === giver) continue;
      drawn.set(giver, recipient);
      taken.add(recipient);
      yield* extend(next + 1);
      drawn.delete(giver);
      taken.delete(recipient);
    }
  }
  yield* extend(0);
}

export function drawExists(members: MemberId[], blocked: BlockedPair[], noSwaps: boolean): boolean {
  return !everyDraw(members, blocked, noSwaps).next().done;
}

export const keyOf = (assignment: Assignment): string =>
  [...assignment]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([giver, recipient]) => `${giver}>${recipient}`)
    .join();

export function chiSquare(counts: number[], expected: number): number {
  return counts.reduce((sum, count) => sum + (count - expected) ** 2 / expected, 0);
}
