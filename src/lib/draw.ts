// Mock solver and heal, good enough for the UI. The real ones live in
// shared/solver and shared/heal and run in Lambda.
import { secureInt, shuffle } from './rng';
import type { HealMode, UserId } from './types';

export type Assignment = Record<UserId, UserId>;
export type Allowed = (giver: UserId, recipient: UserId) => boolean;

/**
 * Assign every id a recipient. `fixed` pairs are kept as they are (people who
 * already bought their gift); only the rest are drawn.
 */
export function solve(
  ids: readonly UserId[],
  allowed: Allowed,
  noSwaps: boolean,
  fixed: Assignment = {},
): Assignment | null {
  const givers = shuffle(ids.filter((g) => !(g in fixed)));
  const used = new Set<UserId>(Object.values(fixed));
  const out: Assignment = { ...fixed };
  let steps = 0;

  const place = (i: number): boolean => {
    if (i === givers.length) return true;
    if (++steps > 200_000) return false;
    const g = givers[i];
    for (const r of shuffle(ids)) {
      if (r === g || used.has(r) || !allowed(g, r)) continue;
      if (noSwaps && out[r] === g) continue;
      out[g] = r;
      used.add(r);
      if (place(i + 1)) return true;
      used.delete(r);
      delete out[g];
    }
    return false;
  };

  return place(0) ? out : null;
}

export interface HealPlan {
  mode: HealMode;
  requested: HealMode;
  possible: boolean;
  next: Assignment;
  changed: UserId[];
  notified: number;
  remaining: number;
  coverOneIn: number;
  weak: boolean;
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

export function planHeal(
  assign: Assignment,
  leaving: UserId,
  requested: HealMode,
  allowed: Allowed,
  noSwaps: boolean,
  bought: ReadonlySet<UserId>,
  noDecoy: ReadonlySet<UserId> = new Set(),
): HealPlan {
  const G = Object.keys(assign).find((g) => assign[g] === leaving)!;
  const R = assign[leaving];
  const base: Assignment = { ...assign };
  delete base[leaving];
  const remaining = Object.keys(base).length;
  const weak = remaining < 6;

  const ok = (next: Assignment, g: UserId) => {
    const r = next[g];
    if (r === g || !allowed(g, r)) return false;
    if (noSwaps && next[r] === g) return false;
    return true;
  };

  // People who already bought keep their recipient, even in a full redraw.
  // The dropout's Santa can't be kept: their recipient is gone.
  const pinned: Assignment = Object.fromEntries(
    Object.keys(base)
      .filter((g) => g !== G && bought.has(g))
      .map((g) => [g, base[g]]),
  );
  const free = remaining - Object.keys(pinned).length;

  const result = (mode: HealMode, next: Assignment): HealPlan => {
    const changed = Object.keys(next).filter((g) => next[g] !== assign[g]);
    return {
      mode,
      requested,
      possible: true,
      next,
      changed,
      notified: changed.length,
      remaining,
      coverOneIn: mode === 'full' ? Math.max(1, free - 1) : Math.max(1, changed.length),
      weak,
    };
  };

  const trySplice = (): Assignment | null => {
    if (G === R) return null;
    const next = { ...base, [G]: R };
    return ok(next, G) ? next : null;
  };

  const tryRipple = (k: number): Assignment | null => {
    const candidates = Object.keys(base).filter((c) => c !== G && c !== R && !bought.has(c) && !noDecoy.has(c));
    const groups: UserId[][] =
      k === 2
        ? shuffle(candidates.flatMap((a, i) => candidates.slice(i + 1).map((b) => [a, b])))
        : shuffle(candidates).map((c) => [c]);
    for (const decoys of groups) {
      const givers = [G, ...decoys];
      const pool = [R, ...decoys.map((d) => base[d])];
      const valid = permutations(pool)
        .map((perm) => {
          const next = { ...base };
          givers.forEach((g, i) => (next[g] = perm[i]));
          return next;
        })
        .filter((next) => decoys.every((d) => next[d] !== base[d]) && givers.every((g) => ok(next, g)));
      if (valid.length) return valid[secureInt(valid.length)];
    }
    return null;
  };

  const tryFull = (): Assignment | null => solve(Object.keys(base), allowed, noSwaps, pinned);

  if (requested === 'full') {
    const n = tryFull();
    return n ? result('full', n) : impossible();
  }
  if (requested === 'ripple') {
    const n2 = tryRipple(2);
    if (n2) return result('ripple', n2);
    const n1 = tryRipple(1);
    if (n1) return result('ripple', n1);
  }
  const s = trySplice();
  if (s) return result('splice', s);
  const f = tryFull();
  return f ? result('full', f) : impossible();

  function impossible(): HealPlan {
    return {
      mode: requested,
      requested,
      possible: false,
      next: base,
      changed: [],
      notified: 0,
      remaining,
      coverOneIn: 0,
      weak,
    };
  }
}
