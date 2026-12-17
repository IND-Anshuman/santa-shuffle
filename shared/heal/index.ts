import { buildBlockedLookup, solve } from "../solver";
import type { HealInput, HealMode, HealPreview, HealResult, MemberId } from "../types";

type Moves = [giver: MemberId, recipient: MemberId][];

const WEAK_BELOW = 6;
const FAIR_ODDS = 3;

function choose<T>(items: T[], count: number): T[][] {
  if (count === 0) return [[]];
  return items.flatMap((item, at) =>
    choose(items.slice(at + 1), count - 1).map((rest) => [item, ...rest]),
  );
}

function trades(size: number, taken: number[] = []): number[][] {
  const at = taken.length;
  if (at === size) return [taken];
  return Array.from({ length: size }, (_, to) => to)
    .filter((to) => !taken.includes(to) && (at === 0 || to !== at))
    .flatMap((to) => trades(size, [...taken, to]));
}

function repair({
  assignment,
  leaving,
  mode,
  blocked,
  noSwaps,
  bought,
  rng,
}: HealInput): HealResult & { odds: number } {
  const inherited = assignment.get(leaving);
  const orphan = [...assignment].find(([, recipient]) => recipient === leaving)?.[0];
  if (inherited === undefined || orphan === undefined) throw new Error("not_in_draw");

  const remaining = new Map([...assignment].filter(([giver]) => giver !== leaving));
  const members = [...remaining.keys()];
  const allowed = buildBlockedLookup(blocked);
  const currentOf = (giver: MemberId) => remaining.get(giver) as MemberId;

  const isLegal = (moves: Moves) => {
    const moved = new Map(moves);
    return moves.every(
      ([giver, recipient]) =>
        allowed(giver, recipient) &&
        !(noSwaps && (moved.get(recipient) ?? remaining.get(recipient)) === giver),
    );
  };

  const free = members.filter(
    (member) => member !== orphan && member !== inherited && !bought.has(member),
  );
  const splice = (): Moves[] => [[[orphan, inherited]]];
  const oneDecoy = (): Moves[] =>
    free.flatMap((decoy) => {
      const kept: Moves = [
        [orphan, inherited],
        [decoy, currentOf(decoy)],
      ];
      const traded: Moves = [
        [orphan, currentOf(decoy)],
        [decoy, inherited],
      ];
      return isLegal(traded) ? [kept, traded] : [];
    });
  const decoys = (count: number) => (): Moves[] =>
    choose(free, count).flatMap((chosen) => {
      const givers = [orphan, ...chosen];
      const offered = [inherited, ...chosen.map(currentOf)];
      return trades(givers.length).map((trade): Moves =>
        givers.map((giver, at) => [giver, offered[trade[at]]]),
      );
    });

  const ripples = [decoys(2), decoys(3), oneDecoy];
  const attempts: Record<HealMode, (() => Moves[])[]> = {
    splice: [splice, ...ripples],
    ripple: [...ripples, splice],
    full: [],
  };
  for (const attempt of attempts[mode]) {
    const legal = attempt().filter(isLegal);
    const inherits = ([[, recipient]]: Moves) => recipient === inherited;
    const exposed = legal.filter(inherits);
    const hidden = legal.filter((moves) => !inherits(moves));
    if ((attempt === splice ? exposed : hidden).length === 0) continue;
    const odds = legal[0].length;
    const pool = exposed.length > 0 && rng(odds) === 0 ? exposed : hidden;
    const moves = pool[rng(pool.length)];
    return {
      assignment: new Map([...remaining, ...moves]),
      changed: moves.map(([giver]) => giver).sort(),
      mode: attempt === splice ? "splice" : "ripple",
      weak: members.length < WEAK_BELOW || odds < FAIR_ODDS,
      odds,
    };
  }

  const redrawn = solve({ members, blocked, noSwaps, rng });
  if (!redrawn.ok) throw new Error("no_valid_heal");
  return {
    assignment: redrawn.assignment,
    changed: [...members].sort(),
    mode: "full",
    weak: members.length < WEAK_BELOW,
    odds: members.length - 1,
  };
}

export function heal(input: HealInput): HealResult {
  const { assignment, changed, mode, weak } = repair(input);
  return { assignment, changed, mode, weak };
}

export function previewHeal(input: HealInput): HealPreview {
  const { changed, mode, weak, odds } = repair(input);
  return { notified: changed.length, cover: `1 in ${odds}`, weak, mode };
}
