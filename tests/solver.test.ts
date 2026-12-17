/**
 * Property tests for the solver (fast-check, 1000 runs, groups of 3..30).
 * technical-plan.md §6. Owner: C2. These are the gate before solveAndSeal is trusted.
 */
import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { solve } from "../shared/solver";
import type { Rng } from "../shared/types";

/** Seeded PRNG so a failing case is reproducible (never Math.random). */
function seededRng(seed: number): Rng {
  let s = seed >>> 0;
  return (maxExclusive: number) => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s % maxExclusive;
  };
}

describe.skip("solver (TODO C2: unskip once solve() is implemented)", () => {
  it("every member gives once and receives once; nobody draws themselves", () => {
    fc.assert(
      fc.property(fc.integer({ min: 3, max: 30 }), fc.integer(), (n, seed) => {
        const members = Array.from({ length: n }, (_, i) => `m${i}`);
        const res = solve({ members, blocked: [], noSwaps: true, rng: seededRng(seed) });
        expect(res.ok).toBe(true);
        if (!res.ok) return;
        expect(new Set(res.assignment.values()).size).toBe(n);
        for (const [g, r] of res.assignment) expect(g).not.toBe(r);
      }),
      { numRuns: 1000 },
    );
  });

  it.todo("no blocked pair is used, in either direction");
  it.todo("no 2-cycles when noSwaps is on");
  it.todo("ok:false agrees with brute force for n <= 8");
});
