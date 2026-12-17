import { createHash } from "node:crypto";
import { describe, expect, inject, it } from "vitest";
import { sha256Hex, verifyReveal } from "../../shared/receipt";

describe("a receipt built in node, read in a page", () => {
  const built = inject("fromNode");
  const reveal = { ...built, publicRules: [{ a: "ira", b: "dev" }], ownVetoes: [] };

  it("really runs in a page", () => {
    expect(window.document.createElement("p")).toBeInstanceOf(HTMLElement);
  });

  it("verifies", async () => {
    expect(await verifyReveal(reveal)).toMatchObject({ ok: true });
  });

  it("fails once a single pairing is changed", async () => {
    const [first, ...rest] = reveal.pairs;
    const pairs = [{ ...first, salt: first.salt.replace(/^./, "g") }, ...rest];
    expect(await verifyReveal({ ...reveal, pairs })).toMatchObject({
      ok: false,
      failedAt: "rootMatches",
    });
  });

  it("hashes like node does", async () => {
    for (const text of ["", "santa", "नमस्ते 🎁"]) {
      expect(await sha256Hex(text)).toBe(createHash("sha256").update(text).digest("hex"));
    }
  });
});
