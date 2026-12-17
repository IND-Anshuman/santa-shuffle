/**
 * shared/solver — bipartite matching + randomisation. technical-plan.md §6.
 * Owner: C2. Pure TS, no AWS, rng injected. Gated by tests/solver.test.ts.
 */
import type { SolveInput, SolveResult, BlockedPair, MemberId } from "../types";

const sepKey = (i: MemberId, j: MemberId) => `${i}\u0000${j}`;

/** allowed(i, j) = i != j && no blocked pair links them (both directions). */
export function buildBlockedLookup(
  blocked: BlockedPair[],
): (i: MemberId, j: MemberId) => boolean {
  const set = new Set<string>();
  for (const { a, b } of blocked) {
    set.add(sepKey(a, b));
    set.add(sepKey(b, a));
  }
  return (i, j) => i !== j && !set.has(sepKey(i, j));
}

/**
 * Find a valid Secret Santa assignment, then mix it.
 *
 * Steps (see §6):
 *  1. Build allowed graph.
 *  2. Shuffle adjacency with rng, run Hopcroft-Karp.
 *  3. Not perfect -> { ok:false, blockers }.
 *  4. noSwaps on -> break 2-cycles (swap through a third giver; backtrack fallback).
 *  5. Randomise with max(2000, 50*n*n) legal swap moves.
 */
export function solve(_input: SolveInput): SolveResult {
  // TODO(C2): implement Hopcroft-Karp + swap-mixing. Until then, fail loudly so
  // nothing downstream trusts an empty assignment.
  throw new Error("solver.solve not implemented yet (technical-plan.md §6)");
}
