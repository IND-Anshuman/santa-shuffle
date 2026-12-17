import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { heal, previewHeal } from "../shared/heal";
import { buildBlockedLookup, solve } from "../shared/solver";
import type { Assignment, BlockedPair, HealInput, HealMode, MemberId } from "../shared/types";
import { chiSquare, drawExists, everyDraw, pairsAmong, people } from "./support/oracle";
import { seededRng } from "./support/rng";

const SEED = 0x616c6f6b;
const runs = (numRuns: number) => ({ numRuns, seed: SEED });
const CAST = ["ira", "nikhil", "dev", "alok", "leela", "omkar", "kavya", "tara", "jai"];

const ring = (...members: MemberId[]): Assignment =>
  new Map(members.map((giver, at) => [giver, members[(at + 1) % members.length]]));

const giverTo = (assignment: Assignment, recipient: MemberId) =>
  [...assignment].find(([, to]) => to === recipient)?.[0] as MemberId;

const input = (
  over: Partial<HealInput> & Pick<HealInput, "assignment" | "leaving">,
): HealInput => ({
  mode: "ripple",
  blocked: [],
  noSwaps: true,
  bought: new Set(),
  rng: seededRng(SEED),
  ...over,
});

const differing = (before: Assignment, after: Assignment) =>
  [...after]
    .filter(([giver, to]) => before.get(giver) !== to)
    .map(([giver]) => giver)
    .sort();

function expectValid(
  assignment: Assignment,
  members: MemberId[],
  blocked: BlockedPair[],
  noSwaps: boolean,
) {
  const allowed = buildBlockedLookup(blocked);
  expect([...assignment.keys()].sort()).toEqual([...members].sort());
  expect([...assignment.values()].sort()).toEqual([...members].sort());
  for (const [giver, recipient] of assignment) {
    expect(allowed(giver, recipient)).toBe(true);
    if (noSwaps) expect(assignment.get(recipient)).not.toBe(giver);
  }
}

const dropouts = (min: number, max: number) =>
  fc
    .integer({ min, max })
    .chain((size) =>
      fc.record({
        members: fc.constant(people(size)),
        blocked: fc.subarray(pairsAmong(people(size)), {
          maxLength: Math.min(size * 2, (size * (size - 1)) / 2),
        }),
        noSwaps: fc.boolean(),
        seed: fc.nat(),
        leaving: fc.constantFrom(...people(size)),
        bought: fc.subarray(people(size)).map((chosen) => new Set(chosen)),
        mode: fc.constantFrom<HealMode>("splice", "ripple", "full"),
      }),
    )
    .map(({ members, seed, ...rest }) => {
      const drawn = solve({ ...rest, members, rng: seededRng(seed) });
      return { ...rest, members, seed, assignment: drawn.ok ? drawn.assignment : null };
    })
    .filter((dropout) => dropout.assignment !== null)
    .map((dropout) => ({ ...dropout, assignment: dropout.assignment as Assignment }));

function attempt(healing: HealInput) {
  try {
    return heal(healing);
  } catch (error) {
    expect((error as Error).message).toBe("no_valid_heal");
    return null;
  }
}

describe("splice", () => {
  it("hands the leaver's recipient to whoever was giving to the leaver", () => {
    const before = ring(...CAST);
    const result = heal(input({ assignment: before, leaving: "alok", mode: "splice" }));
    expect(result).toMatchObject({ mode: "splice", changed: ["dev"], weak: true });
    expect(result.assignment.get("dev")).toBe("leela");
    expect(result.assignment.has("alok")).toBe(false);
  });

  it("turns into a ripple when the two are not allowed to pair up", () => {
    const blocked = [{ a: "leela", b: "dev" }];
    const result = heal(
      input({ assignment: ring(...CAST), leaving: "alok", mode: "splice", blocked }),
    );
    expect(result.mode).toBe("ripple");
    expect(result.assignment.get("dev")).not.toBe("leela");
  });

  it("turns into a ripple when the leaver and one person had drawn each other", () => {
    const assignment = new Map([
      ...ring("ira", "nikhil", "dev", "leela"),
      ...ring("alok", "omkar"),
    ]);
    const result = heal(input({ assignment, leaving: "alok", mode: "splice", noSwaps: false }));
    expect(result.mode).toBe("ripple");
    expectValid(result.assignment, ["ira", "nikhil", "dev", "leela", "omkar"], [], false);
  });
});

describe("ripple", () => {
  it("changes exactly three people and lists them in an order that gives nothing away", () => {
    const before = ring(...CAST);
    const { assignment, changed, mode } = heal(input({ assignment: before, leaving: "alok" }));
    expect(mode).toBe("ripple");
    expect(changed).toHaveLength(3);
    expect(changed).toContain("dev");
    expect(changed).toEqual([...changed].sort());
    expect(changed).toEqual(differing(before, assignment));
  });

  it("leaves the affected giver exactly one chance in three of inheriting the recipient", () => {
    const rng = seededRng(SEED);
    const before = ring(...CAST);
    const rounds = 6000;
    let orphanInherits = 0;
    const decoys = new Map<MemberId, number>();
    for (let i = 0; i < rounds; i++) {
      const { assignment, changed } = heal(input({ assignment: before, leaving: "alok", rng }));
      if (giverTo(assignment, "leela") === "dev") orphanInherits++;
      for (const giver of changed) {
        if (giver !== "dev") decoys.set(giver, (decoys.get(giver) ?? 0) + 1);
      }
    }
    expect(Math.abs(orphanInherits / rounds - 1 / 3)).toBeLessThan(0.025);
    expect([...decoys.keys()].sort()).toEqual(["ira", "jai", "kavya", "nikhil", "omkar", "tara"]);
    expect(Math.min(...decoys.values())).toBeGreaterThan(rounds / 10);
  });

  it("keeps the odds at one in three when rules close some of the outcomes", () => {
    const blocked = [
      { a: "dev", b: "nikhil" },
      { a: "dev", b: "kavya" },
    ];
    const rng = seededRng(SEED);
    const before = ring(...CAST);
    let inherits = 0;
    for (let i = 0; i < 3000; i++) {
      const { assignment } = heal(input({ assignment: before, leaving: "alok", blocked, rng }));
      if (assignment.get("dev") === "leela") inherits++;
    }
    expect(Math.abs(inherits / 3000 - 1 / 3)).toBeLessThan(0.035);
  });

  it("brings in a third decoy when two would give the recipient away", () => {
    const before = new Map([
      ...ring("dev", "alok", "leela", "omkar"),
      ...ring("ira", "nikhil", "kavya"),
    ]);
    const rng = seededRng(SEED);
    const healing = input({ assignment: before, leaving: "alok", rng });
    expect(previewHeal(healing)).toEqual({
      notified: 4,
      cover: "1 in 4",
      weak: false,
      mode: "ripple",
    });
    let inherits = 0;
    for (let i = 0; i < 3000; i++) {
      const { assignment, changed } = heal(healing);
      expect(changed).toEqual(differing(before, assignment));
      if (assignment.get("dev") === "leela") inherits++;
    }
    expect(Math.abs(inherits / 3000 - 1 / 4)).toBeLessThan(0.035);
  });

  it.each([5, 6, 7, 8])(
    "always finds real cover when one of %i leaves and there are no rules",
    (size) => {
      const members = people(size);
      const rng = seededRng(SEED);
      for (const assignment of everyDraw(members, [], true)) {
        const { mode, cover } = previewHeal(input({ assignment, leaving: members[0], rng }));
        expect(mode).toBe("ripple");
        expect(["1 in 3", "1 in 4"]).toContain(cover);
      }
    },
  );

  it("uses one decoy at even odds when only one person is free to change", () => {
    const bought = new Set(CAST.filter((member) => member !== "tara"));
    const rng = seededRng(SEED);
    const before = ring(...CAST);
    let inherits = 0;
    for (let i = 0; i < 2000; i++) {
      const result = heal(input({ assignment: before, leaving: "alok", bought, rng }));
      expect(result).toMatchObject({ mode: "ripple", changed: ["dev", "tara"] });
      const pair = [result.assignment.get("dev"), result.assignment.get("tara")];
      expect([...pair].sort()).toEqual(["jai", "leela"]);
      if (pair[0] === "leela") inherits++;
    }
    expect(Math.abs(inherits / 2000 - 1 / 2)).toBeLessThan(0.05);
  });

  it("does not trouble a lone decoy who could never have inherited the recipient", () => {
    const bought = new Set(CAST.filter((member) => member !== "tara"));
    const blocked = [{ a: "tara", b: "leela" }];
    const result = heal(input({ assignment: ring(...CAST), leaving: "alok", bought, blocked }));
    expect(result).toMatchObject({ mode: "splice", changed: ["dev"] });
  });

  it("becomes a splice when everyone has already bought their gift", () => {
    const result = heal(
      input({ assignment: ring(...CAST), leaving: "alok", bought: new Set(CAST) }),
    );
    expect(result).toMatchObject({ mode: "splice", changed: ["dev"] });
  });

  it("becomes a full redraw when nothing smaller is legal", () => {
    const blocked = [{ a: "dev", b: "leela" }];
    const result = heal(
      input({ assignment: ring(...CAST), leaving: "alok", bought: new Set(CAST), blocked }),
    );
    expect(result.mode).toBe("full");
    expect(result.changed).toEqual(CAST.filter((member) => member !== "alok").sort());
    expectValid(
      result.assignment,
      CAST.filter((member) => member !== "alok"),
      blocked,
      true,
    );
  });
});

describe("full redraw", () => {
  it("reseals everyone and forgets the old draw", () => {
    const rng = seededRng(SEED);
    const before = ring(...CAST);
    const rest = CAST.filter((member) => member !== "alok");
    const given = new Map<MemberId, number>();
    for (let i = 0; i < 2100; i++) {
      const result = heal(input({ assignment: before, leaving: "alok", mode: "full", rng }));
      expect(result.mode).toBe("full");
      expect(result.changed).toEqual([...rest].sort());
      const to = result.assignment.get("dev") as MemberId;
      given.set(to, (given.get(to) ?? 0) + 1);
    }
    expect(given.size).toBe(7);
    expect(chiSquare([...given.values()], 300)).toBeLessThan(6 + 4 * Math.sqrt(12));
  });
});

describe("when it cannot be healed", () => {
  it("says so instead of returning a broken draw", () => {
    expect(() => heal(input({ assignment: ring("ira", "nikhil", "dev"), leaving: "dev" }))).toThrow(
      "no_valid_heal",
    );
  });

  it("refuses someone who is not in the draw", () => {
    expect(() => heal(input({ assignment: ring(...CAST), leaving: "nobody" }))).toThrow(
      "not_in_draw",
    );
  });
});

describe("invariants", () => {
  it("leaves a valid draw and touches nobody it should not", async () => {
    await fc.assert(
      fc.property(
        dropouts(4, 30),
        ({ members, leaving, bought, mode, blocked, noSwaps, assignment, seed }) => {
          const snapshot = new Map(assignment);
          const result = attempt({
            assignment,
            leaving,
            mode,
            blocked,
            noSwaps,
            bought,
            rng: seededRng(seed),
          });
          expect(assignment).toEqual(snapshot);
          if (!result) return;
          const rest = members.filter((member) => member !== leaving);
          expectValid(result.assignment, rest, blocked, noSwaps);
          expect(result.weak).toBe(rest.length < 6 || result.changed.length < 3);
          if (result.mode === "full") {
            expect(result.changed).toEqual([...rest].sort());
            return;
          }
          const orphan = giverTo(assignment, leaving);
          const moved = differing(assignment, result.assignment);
          if (result.changed.length === 2)
            expect(result.changed).toEqual(expect.arrayContaining(moved));
          else expect(result.changed).toEqual(moved);
          expect(result.changed).toContain(orphan);
          expect(result.changed).not.toContain(
            assignment.get(leaving) === orphan ? null : assignment.get(leaving),
          );
          expect(result.changed.filter((giver) => giver !== orphan && bought.has(giver))).toEqual(
            [],
          );
          if (result.mode === "splice") expect(result.changed).toEqual([orphan]);
          else expect([2, 3, 4]).toContain(result.changed.length);
          if (mode === "splice" && result.mode === "ripple") {
            const heir = assignment.get(leaving) as MemberId;
            const spliced = new Map(assignment).set(orphan, heir);
            const legal =
              buildBlockedLookup(blocked)(orphan, heir) &&
              !(noSwaps && spliced.get(heir) === orphan);
            expect(legal).toBe(false);
          }
        },
      ),
      runs(1000),
    );
  });

  it("only gives up when the people left cannot be drawn at all", async () => {
    await fc.assert(
      fc.property(
        dropouts(3, 8),
        ({ members, leaving, bought, mode, blocked, noSwaps, assignment, seed }) => {
          const result = attempt({
            assignment,
            leaving,
            mode,
            blocked,
            noSwaps,
            bought,
            rng: seededRng(seed),
          });
          const rest = members.filter((member) => member !== leaving);
          expect(result !== null).toBe(drawExists(rest, blocked, noSwaps));
        },
      ),
      runs(1000),
    );
  });

  it("survives one dropout after another", () => {
    const members = people(12);
    const rng = seededRng(SEED);
    const drawn = solve({ members, blocked: [], noSwaps: true, rng });
    let assignment = drawn.ok ? drawn.assignment : new Map();
    for (let left = 11; left >= 3; left--) {
      const leaving = [...assignment.keys()][rng(assignment.size)];
      assignment = heal(input({ assignment, leaving, rng })).assignment;
      expect(assignment.size).toBe(left);
      expectValid(assignment, [...assignment.keys()], [], true);
    }
  });
});

describe("privacy meter", () => {
  it("shows three notified and one in three for a ripple", () => {
    expect(previewHeal(input({ assignment: ring(...CAST), leaving: "alok" }))).toEqual({
      notified: 3,
      cover: "1 in 3",
      weak: false,
      mode: "ripple",
    });
  });

  it("is honest that a splice hides nothing and a redraw hides the most", () => {
    const assignment = ring(...CAST);
    expect(previewHeal(input({ assignment, leaving: "alok", mode: "splice" }))).toMatchObject({
      notified: 1,
      cover: "1 in 1",
    });
    expect(previewHeal(input({ assignment, leaving: "alok", mode: "full" }))).toMatchObject({
      notified: 8,
      cover: "1 in 7",
    });
  });

  it("disturbs nobody else when only one person could have inherited the recipient", () => {
    const blocked = CAST.filter(
      (member) => !["leela", "dev", "omkar", "alok"].includes(member),
    ).map((member) => ({ a: member, b: "leela" }));
    const healing = input({ assignment: ring(...CAST), leaving: "alok", blocked });
    expect(previewHeal(healing)).toEqual({
      notified: 1,
      cover: "1 in 1",
      weak: true,
      mode: "splice",
    });
    expect(heal(healing).assignment.get("dev")).toBe("leela");
  });

  it("states the giver's true odds for every mode", () => {
    const rng = seededRng(SEED);
    const assignment = ring(...CAST);
    for (const mode of ["splice", "ripple", "full"] as const) {
      const healing = input({ assignment, leaving: "alok", mode, rng });
      const promised = 1 / Number(previewHeal(healing).cover.replace("1 in ", ""));
      let inherits = 0;
      for (let i = 0; i < 4000; i++) {
        if (heal(healing).assignment.get("dev") === "leela") inherits++;
      }
      expect(Math.abs(inherits / 4000 - promised)).toBeLessThan(0.03);
    }
  });

  it("calls the cover weak when it is worse than one in three", () => {
    const assignment = ring(...CAST);
    const onlyTara = new Set(CAST.filter((member) => member !== "tara"));
    expect(previewHeal(input({ assignment, leaving: "alok", mode: "splice" })).weak).toBe(true);
    expect(previewHeal(input({ assignment, leaving: "alok", bought: onlyTara }))).toMatchObject({
      cover: "1 in 2",
      weak: true,
    });
    expect(previewHeal(input({ assignment, leaving: "alok", mode: "full" })).weak).toBe(false);
  });

  it("calls the cover weak with fewer than six people left", () => {
    const six = CAST.slice(0, 6);
    const seven = CAST.slice(0, 7);
    expect(previewHeal(input({ assignment: ring(...six), leaving: "dev" })).weak).toBe(true);
    expect(previewHeal(input({ assignment: ring(...seven), leaving: "dev" })).weak).toBe(false);
  });

  it("promises exactly what the repair then does, whatever the dice say", async () => {
    await fc.assert(
      fc.property(dropouts(4, 20), fc.nat(), (dropout, other) => {
        const { leaving, bought, mode, blocked, noSwaps, assignment, seed } = dropout;
        const healing = { assignment, leaving, mode, blocked, noSwaps, bought };
        const result = attempt({ ...healing, rng: seededRng(seed) });
        if (!result) return;
        const preview = previewHeal({ ...healing, rng: seededRng(other) });
        expect(preview).toEqual({
          notified: result.changed.length,
          cover: preview.cover,
          weak: result.weak,
          mode: result.mode,
        });
        const odds = result.mode === "full" ? result.changed.length - 1 : result.changed.length;
        expect(preview.cover).toBe(`1 in ${odds}`);
      }),
      runs(1000),
    );
  });
});
