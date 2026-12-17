import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { buildBlockedLookup, solve } from "../shared/solver";
import { mix } from "../shared/solver/mixing";
import type { Assignment, BlockedPair, MemberId } from "../shared/types";
import {
  chiSquare,
  drawExists,
  everyDraw,
  isBlocked,
  keyOf,
  pairsAmong,
  people,
} from "./support/oracle";
import { seededRng } from "./support/rng";

const SEED = 0x616c6f6b;
const runs = (numRuns: number) => ({ numRuns, seed: SEED });

const circles = (min: number, max: number, mostBlocked: (size: number) => number) =>
  fc.integer({ min, max }).chain((size) =>
    fc.record({
      members: fc.constant(people(size)),
      blocked: fc.subarray(pairsAmong(people(size)), {
        maxLength: Math.min(mostBlocked(size), (size * (size - 1)) / 2),
      }),
      noSwaps: fc.boolean(),
      seed: fc.nat(),
    }),
  );

function expectValid(
  assignment: Assignment,
  members: MemberId[],
  blocked: BlockedPair[],
  noSwaps: boolean,
) {
  expect([...assignment.keys()].sort()).toEqual([...members].sort());
  expect([...assignment.values()].sort()).toEqual([...members].sort());
  const lookup = new Set(blocked.flatMap(({ a, b }) => [`${a}>${b}`, `${b}>${a}`]));
  for (const [giver, recipient] of assignment) {
    expect(giver).not.toBe(recipient);
    expect(lookup.has(`${giver}>${recipient}`)).toBe(false);
    if (noSwaps) expect(assignment.get(recipient)).not.toBe(giver);
  }
}

function tally(
  members: MemberId[],
  blocked: BlockedPair[],
  noSwaps: boolean,
  draws: number,
): Map<string, number> {
  const rng = seededRng(SEED);
  const seen = new Map<string, number>();
  for (let i = 0; i < draws; i++) {
    const result = solve({ members, blocked, noSwaps, rng });
    if (!result.ok) throw new Error("expected a draw");
    const key = keyOf(result.assignment);
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  return seen;
}

describe("allowed pairs", () => {
  it("blocks both directions and nobody gives to themselves", () => {
    const allowed = buildBlockedLookup([{ a: "x", b: "y" }]);
    expect(allowed("x", "y")).toBe(false);
    expect(allowed("y", "x")).toBe(false);
    expect(allowed("x", "x")).toBe(false);
    expect(allowed("x", "z")).toBe(true);
  });
});

describe("every draw is valid", () => {
  it("gives and receives once, never to oneself, for any circle without rules", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 3, max: 30 }),
        fc.boolean(),
        fc.nat(),
        (size, noSwaps, seed) => {
          const members = people(size);
          const result = solve({ members, blocked: [], noSwaps, rng: seededRng(seed) });
          expect(result.ok).toBe(true);
          if (result.ok) expectValid(result.assignment, members, [], noSwaps);
        },
      ),
      runs(1000),
    );
  });

  it("respects random rules and the no-swaps switch", async () => {
    await fc.assert(
      fc.property(
        circles(3, 30, (size) => size * 3),
        ({ members, blocked, noSwaps, seed }) => {
          const result = solve({ members, blocked, noSwaps, rng: seededRng(seed) });
          if (result.ok) expectValid(result.assignment, members, blocked, noSwaps);
        },
      ),
      runs(1000),
    );
  });

  it("repeats itself for the same randomness and varies otherwise", () => {
    const members = people(12);
    const draw = (seed: number) => {
      const result = solve({ members, blocked: [], noSwaps: true, rng: seededRng(seed) });
      return result.ok ? keyOf(result.assignment) : "none";
    };
    expect(draw(1)).toBe(draw(1));
    expect(new Set(Array.from({ length: 20 }, (_, seed) => draw(seed))).size).toBeGreaterThan(15);
  });

  it("does not change its input", () => {
    const members = Object.freeze(people(8)) as MemberId[];
    const blocked = Object.freeze([Object.freeze({ a: "m00", b: "m01" })]) as BlockedPair[];
    expect(solve({ members, blocked, noSwaps: true, rng: seededRng(1) }).ok).toBe(true);
  });
});

describe("it gives up exactly when no draw exists", () => {
  it("agrees with brute force on circles of two to eight", async () => {
    await fc.assert(
      fc.property(
        circles(2, 8, (size) => (size * (size - 1)) / 2),
        ({ members, blocked, noSwaps, seed }) => {
          const result = solve({ members, blocked, noSwaps, rng: seededRng(seed) });
          expect(result.ok).toBe(drawExists(members, blocked, noSwaps));
          if (result.ok) expectValid(result.assignment, members, blocked, noSwaps);
        },
      ),
      runs(3000),
    );
  });

  it("agrees with brute force when hardly anything is allowed", async () => {
    const sparse = fc.integer({ min: 4, max: 9 }).chain((size) =>
      fc.record({
        members: fc.constant(people(size)),
        allowed: fc.subarray(pairsAmong(people(size)), {
          minLength: size - 1,
          maxLength: Math.min(size + 4, (size * (size - 1)) / 2),
        }),
        noSwaps: fc.boolean(),
        seed: fc.nat(),
      }),
    );
    await fc.assert(
      fc.property(sparse, ({ members, allowed, noSwaps, seed }) => {
        const blocked = pairsAmong(members).filter(({ a, b }) => !isBlocked(allowed, a, b));
        const result = solve({ members, blocked, noSwaps, rng: seededRng(seed) });
        expect(result.ok).toBe(drawExists(members, blocked, noSwaps));
        if (result.ok) expectValid(result.assignment, members, blocked, noSwaps);
      }),
      runs(3000),
    );
  });

  it("cannot draw for fewer than two people", () => {
    for (const members of [[], ["m00"]]) {
      expect(solve({ members, blocked: [], noSwaps: false, rng: seededRng(1) })).toEqual({
        ok: false,
        blockers: members,
      });
    }
  });

  it("names givers who have too few people to give to", async () => {
    await fc.assert(
      fc.property(
        circles(3, 8, (size) => (size * (size - 1)) / 2),
        ({ members, blocked, seed }) => {
          const result = solve({ members, blocked, noSwaps: false, rng: seededRng(seed) });
          if (result.ok) return;
          const reachable = members.filter((recipient) =>
            result.blockers.some(
              (giver) => giver !== recipient && !isBlocked(blocked, giver, recipient),
            ),
          );
          expect(new Set(result.blockers).size).toBe(result.blockers.length);
          expect(reachable.length).toBeLessThan(result.blockers.length);
        },
      ),
      runs(1000),
    );
  });

  it("names the stranded people when only the no-swaps switch stands in the way", () => {
    const members = people(6);
    const allowed = [
      { a: "m00", b: "m01" },
      { a: "m02", b: "m03" },
      { a: "m03", b: "m04" },
      { a: "m04", b: "m05" },
      { a: "m05", b: "m02" },
    ];
    const blocked = pairsAmong(members).filter(({ a, b }) => !isBlocked(allowed, a, b));
    expect(solve({ members, blocked, noSwaps: false, rng: seededRng(1) }).ok).toBe(true);
    const result = solve({ members, blocked, noSwaps: true, rng: seededRng(1) });
    expect(result).toEqual({ ok: false, blockers: ["m00", "m01"] });
  });
});

describe("draws are fair", () => {
  const cases: [string, number, BlockedPair[], boolean, number][] = [
    ["three people", 3, [], true, 2],
    ["four people without swaps", 4, [], true, 6],
    ["five people", 5, [], false, 44],
    ["five people without swaps", 5, [], true, 24],
    [
      "six people with a couple and a veto",
      6,
      [
        { a: "m00", b: "m01" },
        { a: "m02", b: "m04" },
      ],
      true,
      64,
    ],
  ];

  it.each(cases)(
    "%s: every possible draw comes up equally often",
    (_, size, blocked, noSwaps, total) => {
      const members = people(size);
      const possible = [...everyDraw(members, blocked, noSwaps)].map(keyOf);
      expect(possible).toHaveLength(total);
      const draws = total * 400;
      const seen = tally(members, blocked, noSwaps, draws);
      expect([...seen.keys()].sort()).toEqual([...possible].sort());
      const freedom = total - 1;
      const limit = freedom + 4 * Math.sqrt(2 * freedom);
      expect(chiSquare([...seen.values()], draws / total)).toBeLessThan(limit);
    },
  );
});

describe("tight circles", () => {
  const ringOnly = (size: number) => {
    const members = people(size);
    const allowed = members.map((a, i) => ({ a, b: members[(i + 1) % size] }));
    return {
      members,
      blocked: pairsAmong(members).filter(({ a, b }) => !isBlocked(allowed, a, b)),
    };
  };

  it.each([11, 12])("turns a circle of %i both ways when only neighbours are allowed", (size) => {
    const { members, blocked } = ringOnly(size);
    const seen = tally(members, blocked, true, 200);
    expect(seen.size).toBe(2);
    for (const count of seen.values()) expect(count).toBeGreaterThan(60);
  });

  it.each([
    ["five people without swaps", 5, [], true],
    [
      "six people with a couple and a veto",
      6,
      [
        { a: "m00", b: "m01" },
        { a: "m02", b: "m04" },
      ],
      true,
    ],
    ["four people", 4, [], false],
  ] as [string, number, BlockedPair[], boolean][])(
    "reaches every draw evenly from one fixed start: %s",
    (_, size, blocked, noSwaps) => {
      const members = people(size);
      const options = members.map((giver) =>
        members.flatMap((to, at) => (to !== giver && !isBlocked(blocked, giver, to) ? [at] : [])),
      );
      const [first, ...others] = [...everyDraw(members, blocked, noSwaps)];
      const start = members.map((giver) => members.indexOf(first.get(giver) as MemberId));
      const total = others.length + 1;
      const rng = seededRng(SEED);
      const seen = new Map<string, number>();
      for (let i = 0; i < total * 60; i++) {
        const key = mix(options, start, noSwaps, rng).join();
        seen.set(key, (seen.get(key) ?? 0) + 1);
      }
      expect(seen.size).toBe(total);
      const limit = total - 1 + 4 * Math.sqrt(2 * (total - 1));
      expect(chiSquare([...seen.values()], 60)).toBeLessThan(limit);
    },
  );

  it("mixes two families of twenty who may only give across", () => {
    const members = people(40);
    const blocked = [...pairsAmong(members.slice(0, 20)), ...pairsAmong(members.slice(20))];
    const rng = seededRng(SEED);
    const counts = new Map<MemberId, number>();
    const draws = 200;
    for (let i = 0; i < draws; i++) {
      const result = solve({ members, blocked, noSwaps: true, rng });
      if (!result.ok) throw new Error("expected a draw");
      expectValid(result.assignment, members, blocked, true);
      const recipient = result.assignment.get("m00") as MemberId;
      counts.set(recipient, (counts.get(recipient) ?? 0) + 1);
    }
    expect(counts.size).toBe(20);
    expect(chiSquare([...counts.values()], draws / 20)).toBeLessThan(19 + 4 * Math.sqrt(38));
  });

  it("settles forty people with three options each, quickly", () => {
    const members = people(40);
    const rng = seededRng(SEED);
    const started = performance.now();
    for (let round = 0; round < 25; round++) {
      const links = new Set<string>();
      for (let offset = 0; offset < 3; offset++) {
        const order = [...members];
        for (let i = order.length - 1; i > 0; i--) {
          const j = rng(i + 1);
          [order[i], order[j]] = [order[j], order[i]];
        }
        for (let i = 0; i < order.length; i += 2) links.add([order[i], order[i + 1]].sort().join());
      }
      const blocked = pairsAmong(members).filter(({ a, b }) => !links.has([a, b].sort().join()));
      const result = solve({ members, blocked, noSwaps: true, rng });
      if (result.ok) expectValid(result.assignment, members, blocked, true);
      else expect(result.blockers.length).toBeGreaterThan(0);
    }
    expect((performance.now() - started) / 25).toBeLessThan(1000);
  });
});
