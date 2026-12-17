/**
 * Receipt primitives + round-trip. technical-plan.md §11. Owner: C2.
 * Runs under the node env (WebCrypto is global in Node 20), same code path the browser uses.
 */
import { describe, it, expect } from "vitest";
import { sha256Hex } from "../shared/receipt";

describe("receipt primitives", () => {
  it("sha256Hex is stable and hex (known SHA-256 of 'abc')", async () => {
    const h = await sha256Hex("abc");
    expect(h).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe.skip("receipt round-trip (TODO C2: unskip once buildReceipt/verifyReveal exist)", () => {
  it.todo("build then verify, result ok");
  it.todo("tampering one pairing flips verify to false at rootMatches");
});
