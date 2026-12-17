import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  assembleReceipt,
  buildReceipt,
  commit,
  isCommitted,
  merkleRoot,
  sha256Hex,
  verifyReveal,
} from "../shared/receipt";
import type { BlockedPair, Receipt, RevealedPair } from "../shared/types";

const circleId = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const salt = (n: number) => n.toString(16).padStart(64, "0");

function ring(size: number, offset = 1, saltFrom = 1): RevealedPair[] {
  return Array.from({ length: size }, (_, i) => ({
    giver: id(i),
    recipient: id((i + offset) % size),
    salt: salt(saltFrom + i),
  }));
}

const first = (pairs: RevealedPair[]) =>
  buildReceipt(circleId, pairs, { version: 1, prevRoot: null });

const verify = (
  pairs: RevealedPair[],
  receipts: Receipt[],
  publicRules: BlockedPair[] = [],
  ownVetoes: BlockedPair[] = [],
) => verifyReveal({ circleId, pairs, receipts, publicRules, ownVetoes });

describe("commitments", () => {
  it("hashes 'abc' to its published sha-256", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("joins the circle, giver, recipient and salt with a bar", async () => {
    const pair = { giver: id(1), recipient: id(2), salt: salt(3) };
    expect(await commit(circleId, pair)).toBe(
      await sha256Hex(`${circleId}|${id(1)}|${id(2)}|${salt(3)}`),
    );
  });

  it("refuses a field that could move the separator", async () => {
    const pair = { giver: `${id(1)}|x`, recipient: id(2), salt: salt(3) };
    await expect(commit(circleId, pair)).rejects.toThrow("separator");
  });

  it("changes when the circle, giver, recipient or salt changes", async () => {
    const pair = { giver: id(1), recipient: id(2), salt: salt(3) };
    const all = await Promise.all([
      commit(circleId, pair),
      commit(id(9), pair),
      commit(circleId, { ...pair, giver: id(4) }),
      commit(circleId, { ...pair, recipient: id(4) }),
      commit(circleId, { ...pair, salt: salt(4) }),
    ]);
    expect(new Set(all).size).toBe(5);
  });
});

describe("merkle root", () => {
  it("is the leaf itself for a single commitment", async () => {
    expect(await merkleRoot(["aa"])).toBe("aa");
  });

  it("hashes sorted neighbours together", async () => {
    expect(await merkleRoot(["bb", "aa"])).toBe(await sha256Hex("aabb"));
  });

  it("pairs the last node with itself on an odd level", async () => {
    const left = await sha256Hex("aabb");
    const right = await sha256Hex("cccc");
    expect(await merkleRoot(["cc", "aa", "bb"])).toBe(await sha256Hex(left + right));
  });

  it("does not depend on the order it is given", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.nat(1_000_000), { minLength: 1, maxLength: 40 }),
        async (numbers) => {
          const leaves = await Promise.all(numbers.map((n) => sha256Hex(String(n))));
          expect(await merkleRoot([...leaves].reverse())).toBe(await merkleRoot(leaves));
        },
      ),
      { numRuns: 50 },
    );
  });

  it("leaves the list it was given untouched", async () => {
    const leaves = ["bb", "aa"];
    await merkleRoot(leaves);
    expect(leaves).toEqual(["bb", "aa"]);
  });

  it("refuses an empty list", async () => {
    await expect(merkleRoot([])).rejects.toThrow("empty");
  });
});

describe("receipts", () => {
  it("publishes sorted commitments, their root and every pairing as changed", async () => {
    const pairs = ring(7);
    const receipt = await first(pairs);
    const expected = (await Promise.all(pairs.map((p) => commit(circleId, p)))).sort();
    expect(receipt).toMatchObject({ version: 1, prevRoot: null, changedCount: 7 });
    expect(receipt.commitments).toEqual(expected);
    expect(receipt.root).toBe(await merkleRoot(expected));
    expect(new Date(receipt.createdAt).toISOString()).toBe(receipt.createdAt);
  });

  it("counts only the commitments that were not there before", async () => {
    const before = ring(7);
    const v1 = await first(before);
    const after = before.map((pair, i) => (i < 3 ? { ...pair, salt: salt(900 + i) } : pair));
    const v2 = await buildReceipt(circleId, after, {
      version: 2,
      prevRoot: v1.root,
      prevCommitments: v1.commitments,
    });
    expect(v2).toMatchObject({ version: 2, prevRoot: v1.root, changedCount: 3 });
  });

  it("assembles the same receipt from commitments alone", async () => {
    const pairs = ring(5);
    const built = await first(pairs);
    const assembled = await assembleReceipt([...built.commitments].reverse(), {
      version: 1,
      prevRoot: null,
      createdAt: built.createdAt,
    });
    expect(assembled).toEqual(built);
  });

  it("tells whether one opened pairing was committed", async () => {
    const pairs = ring(5);
    const receipt = await first(pairs);
    expect(await isCommitted(circleId, pairs[2], receipt)).toBe(true);
    expect(await isCommitted(circleId, { ...pairs[2], recipient: id(0) }, receipt)).toBe(false);
    expect(await isCommitted(circleId, { ...pairs[2], recipient: "", salt: "" }, receipt)).toBe(
      false,
    );
  });
});

describe("reveal night", () => {
  const passing = {
    rootMatches: true,
    everyoneGivesOnce: true,
    everyoneReceivesOnce: true,
    noSelfDraw: true,
    publicRulesHeld: true,
    ownVetoesRespected: true,
    chainLinksToPrev: true,
  };

  it("passes every check on an untouched draw", async () => {
    const pairs = ring(7);
    expect(await verify(pairs, [await first(pairs)], [{ a: id(0), b: id(3) }])).toEqual({
      ok: true,
      checks: passing,
    });
  });

  it("passes for any size and any order of the opened pairings", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 3, max: 40 }),
        fc.integer({ min: 1, max: 39 }),
        async (size, turn) => {
          const pairs = ring(size, 1 + (turn % (size - 1)));
          const result = await verify([...pairs].reverse(), [await first(pairs)]);
          expect(result.ok).toBe(true);
        },
      ),
      { numRuns: 60 },
    );
  });

  it("catches two swapped recipients at the root", async () => {
    const pairs = ring(7);
    const receipt = await first(pairs);
    const swapped = pairs.map((pair, i) =>
      i === 1
        ? { ...pair, recipient: pairs[4].recipient }
        : i === 4
          ? { ...pair, recipient: pairs[1].recipient }
          : pair,
    );
    const result = await verify(swapped, [receipt]);
    expect(result).toMatchObject({ ok: false, failedAt: "rootMatches" });
    expect(result.checks.everyoneReceivesOnce).toBe(true);
  });

  it("catches a changed salt, a missing pairing and an extra pairing", async () => {
    const pairs = ring(7);
    const receipt = await first(pairs);
    const resalted = pairs.map((pair, i) => (i === 0 ? { ...pair, salt: salt(99) } : pair));
    for (const tampered of [resalted, pairs.slice(1), [...pairs, pairs[0]]]) {
      expect(await verify(tampered, [receipt])).toMatchObject({
        ok: false,
        failedAt: "rootMatches",
      });
    }
  });

  it("catches commitments rewritten under the old root", async () => {
    const pairs = ring(7);
    const receipt = await first(pairs);
    const forged = ring(7, 2);
    const rewritten = { ...receipt, commitments: (await first(forged)).commitments };
    expect((await verify(forged, [rewritten])).checks.rootMatches).toBe(false);
  });

  it("goes red instead of throwing on a pairing that could not be opened", async () => {
    const pairs = ring(7);
    const receipt = await first(pairs);
    const broken = pairs.map((pair, i) => (i === 2 ? { ...pair, recipient: "", salt: "" } : pair));
    const result = await verify(broken, [receipt]);
    expect(result.ok).toBe(false);
    expect(result.checks.everyoneReceivesOnce).toBe(false);
  });

  it("goes red instead of throwing on a smuggled separator", async () => {
    const pairs = ring(7);
    const receipt = await first(pairs);
    const smuggled = pairs.map((pair, i) =>
      i === 2 ? { ...pair, recipient: `${pair.recipient}|`, salt: pair.salt } : pair,
    );
    expect(await isCommitted(circleId, smuggled[2], receipt)).toBe(false);
    expect(await verify(smuggled, [receipt])).toMatchObject({ ok: false, failedAt: "rootMatches" });
  });

  it("names the one check each bad draw breaks", async () => {
    const twoReceiveOne = ring(5).map((pair, i) =>
      i === 0 ? { ...pair, recipient: id(3) } : pair,
    );
    const twiceGiving = ring(5).map((pair, i) => (i === 0 ? { ...pair, giver: id(1) } : pair));
    const selfDraw = ring(5).map((pair, i) =>
      i === 0 ? { ...pair, recipient: id(0) } : i === 4 ? { ...pair, recipient: id(1) } : pair,
    );
    expect((await verify(twoReceiveOne, [await first(twoReceiveOne)])).failedAt).toBe(
      "everyoneReceivesOnce",
    );
    expect((await verify(twiceGiving, [await first(twiceGiving)])).failedAt).toBe(
      "everyoneGivesOnce",
    );
    expect((await verify(selfDraw, [await first(selfDraw)])).failedAt).toBe("noSelfDraw");
  });

  it("holds public rules and the viewer's own vetoes in both directions", async () => {
    const pairs = ring(5);
    const receipts = [await first(pairs)];
    const forwards = { a: id(0), b: id(1) };
    const backwards = { a: id(1), b: id(0) };
    for (const pair of [forwards, backwards]) {
      expect((await verify(pairs, receipts, [pair])).failedAt).toBe("publicRulesHeld");
      expect((await verify(pairs, receipts, [], [pair])).failedAt).toBe("ownVetoesRespected");
    }
  });

  it("accepts a healed chain and rejects a broken one", async () => {
    const before = ring(7);
    const v1 = await first(before);
    const after = ring(6, 1, 50);
    const v2 = await buildReceipt(circleId, after, {
      version: 2,
      prevRoot: v1.root,
      prevCommitments: v1.commitments,
    });
    expect((await verify(after, [v1, v2])).ok).toBe(true);
    const broken: Receipt[][] = [
      [v2],
      [v1, { ...v2, prevRoot: null }],
      [v1, { ...v2, prevRoot: v2.root }],
      [v1, { ...v2, version: 1 }],
      [v1, { ...v2, changedCount: 2 }],
      [{ ...v1, commitments: v2.commitments }, v2],
      [{ ...v1, commitments: ["0".repeat(64), ...v1.commitments.slice(1)] }, v2],
      [{ ...v1, prevRoot: v2.root }, v2],
    ];
    for (const receipts of broken) {
      expect(await verify(after, receipts)).toMatchObject({
        ok: false,
        failedAt: "chainLinksToPrev",
      });
    }
  });

  it("reads receipts oldest first whatever order they arrive in", async () => {
    const before = ring(7);
    const v1 = await first(before);
    const after = ring(6, 1, 50);
    const v2 = await buildReceipt(circleId, after, {
      version: 2,
      prevRoot: v1.root,
      prevCommitments: v1.commitments,
    });
    expect((await verify(after, [v2, v1])).ok).toBe(true);
  });

  it("fails when no receipt was ever published", async () => {
    expect(await verify(ring(5), [])).toMatchObject({ ok: false, failedAt: "rootMatches" });
  });
});
