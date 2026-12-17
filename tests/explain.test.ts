import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import { diagnose, solve } from "../shared/solver";
import type { BlockedPair, Veto } from "../shared/types";
import { drawExists, isBlocked, pairsAmong, people } from "./support/oracle";
import { seededRng } from "./support/rng";

const SEED = 0x616c6f6b;
const asPairs = (vetoes: Veto[]): BlockedPair[] =>
  vetoes.map(({ by, against }) => ({ a: by, b: against }));

const troubled = fc.integer({ min: 3, max: 8 }).chain((size) => {
  const members = people(size);
  const pairs = pairsAmong(members);
  return fc.record({
    members: fc.constant(members),
    rules: fc.subarray(pairs),
    vetoes: fc
      .tuple(
        ...members.map((by) =>
          fc
            .subarray(
              members.filter((against) => against !== by),
              { maxLength: 2 },
            )
            .map((chosen) => chosen.map((against) => ({ by, against }))),
        ),
      )
      .map((perMember) => perMember.flat()),
    noSwaps: fc.boolean(),
  });
});

describe("when the public rules are to blame", () => {
  const members = ["ira", "nikhil", "dev", "alok", "leela", "omkar", "kavya"];
  const housemates = pairsAmong(["ira", "nikhil", "dev", "alok"]);

  it("counts who is stuck and lists every rule whose removal is enough", () => {
    const unrelated = { a: "leela", b: "omkar" };
    const rules = [...housemates, unrelated];
    expect(diagnose({ members, rules, vetoes: [], noSwaps: true })).toEqual({
      cause: "rules",
      givers: 4,
      recipients: 3,
      fixes: housemates,
      relax: [],
    });
  });

  it("lists a rule once even when it was entered twice", () => {
    const rules = [...housemates, { a: "nikhil", b: "ira" }];
    expect(diagnose({ members, rules, vetoes: [], noSwaps: true })?.fixes).toEqual(housemates);
  });

  it("offers no single fix when one rule is not enough", () => {
    const rules = members.slice(1).map((other) => ({ a: "ira", b: other }));
    const found = diagnose({ members, rules, vetoes: [], noSwaps: true });
    expect(found).toEqual({ cause: "rules", givers: 1, recipients: 0, fixes: [], relax: [] });
  });

  it("says the same thing whatever anyone has vetoed", async () => {
    await fc.assert(
      fc.property(troubled, ({ members: circle, rules, vetoes, noSwaps }) => {
        fc.pre(!drawExists(circle, rules, noSwaps));
        expect(diagnose({ members: circle, rules, vetoes, noSwaps })).toEqual(
          diagnose({ members: circle, rules, vetoes: [], noSwaps }),
        );
      }),
      { numRuns: 500, seed: SEED },
    );
  });
});

describe("when only the no-swaps switch is to blame", () => {
  const members = ["ira", "nikhil", "dev", "alok"];
  const rules = [
    { a: "ira", b: "dev" },
    { a: "ira", b: "alok" },
    { a: "nikhil", b: "alok" },
  ];

  it("says so and still lists the rules that would help", () => {
    expect(diagnose({ members, rules, vetoes: [], noSwaps: true })).toEqual({
      cause: "swaps",
      givers: 0,
      recipients: 0,
      fixes: [{ a: "ira", b: "alok" }],
      relax: [],
    });
    expect(diagnose({ members, rules, vetoes: [], noSwaps: false })).toBeNull();
  });
});

describe("when private preferences are to blame", () => {
  const members = ["ira", "nikhil", "dev", "alok", "leela"];

  it("finds whoever can unblock the draw alone and gives the organizer no numbers", () => {
    const rules = [{ a: "ira", b: "nikhil" }];
    const vetoes = [
      { by: "dev", against: "ira" },
      { by: "alok", against: "ira" },
      { by: "leela", against: "ira" },
      { by: "leela", against: "dev" },
    ];
    expect(diagnose({ members, rules, vetoes, noSwaps: false })).toEqual({
      cause: "private",
      givers: 0,
      recipients: 0,
      fixes: [],
      relax: ["dev", "leela"],
    });
  });

  it("prompts everyone involved when no single person can unblock it", () => {
    const vetoes = [
      { by: "nikhil", against: "ira" },
      { by: "dev", against: "ira" },
      { by: "alok", against: "ira" },
      { by: "leela", against: "ira" },
      { by: "dev", against: "leela" },
    ];
    const found = diagnose({ members, rules: [], vetoes, noSwaps: true });
    expect(found?.cause).toBe("private");
    expect(found?.relax).toEqual(["nikhil", "dev", "alok", "leela"]);
  });

  it("does not bother someone whose veto changes nothing", () => {
    const vetoes = [
      { by: "nikhil", against: "ira" },
      { by: "dev", against: "ira" },
      { by: "alok", against: "ira" },
      { by: "ira", against: "leela" },
      { by: "nikhil", against: "dev" },
    ];
    expect(diagnose({ members, rules: [], vetoes, noSwaps: false })?.relax).toEqual([
      "nikhil",
      "dev",
    ]);
  });
});

describe("the diagnosis is always right", () => {
  it("matches brute force on cause, fixes and who to ask", async () => {
    await fc.assert(
      fc.property(troubled, ({ members, rules, vetoes, noSwaps }) => {
        const found = diagnose({ members, rules, vetoes, noSwaps });
        const blocked = [...rules, ...asPairs(vetoes)];
        if (drawExists(members, blocked, noSwaps)) {
          expect(found).toBeNull();
          return;
        }
        expect(solve({ members, blocked, noSwaps, rng: seededRng(1) }).ok).toBe(false);
        if (drawExists(members, rules, noSwaps)) {
          expect(found).toMatchObject({ cause: "private", givers: 0, recipients: 0, fixes: [] });
          const decisive = vetoes.filter((veto) =>
            drawExists(
              members,
              [...rules, ...asPairs(vetoes.filter((other) => other !== veto))],
              noSwaps,
            ),
          );
          const holders = [...new Set(decisive.map(({ by }) => by))];
          if (holders.length > 0) expect(found?.relax).toEqual(holders);
          else expect(found?.relax.length).toBeGreaterThan(0);
          return;
        }
        const swapsWouldDo = drawExists(members, rules, false);
        expect(found?.cause).toBe(swapsWouldDo ? "swaps" : "rules");
        expect(found?.relax).toEqual([]);
        expect(found?.fixes).toEqual(
          rules.filter((rule) =>
            drawExists(
              members,
              rules.filter((other) => other !== rule),
              noSwaps,
            ),
          ),
        );
        if (!swapsWouldDo) expect(found?.recipients).toBeLessThan(found?.givers ?? 0);
      }),
      { numRuns: 1500, seed: SEED },
    );
  });

  it("stays quick for forty people with a wall of rules", () => {
    const members = people(40);
    const walled = pairsAmong(members.slice(0, 21));
    const started = performance.now();
    const found = diagnose({ members, rules: walled, vetoes: [], noSwaps: true });
    expect(found).toMatchObject({ cause: "rules", givers: 21, recipients: 19 });
    expect(found?.fixes.every(({ a, b }) => isBlocked(walled, a, b))).toBe(true);
    expect(performance.now() - started).toBeLessThan(4000);
  });
});
