import type { TestProject } from "vitest/node";
import { buildReceipt, sha256Hex } from "../../shared/receipt";
import type { Receipt, RevealedPair } from "../../shared/types";

const CIRCLE = "0b7e6f0a-9f64-4c1e-8f0e-6a6c6f6b0001";
const ring = ["ira", "nikhil", "dev", "alok", "leela"];

export interface FromNode {
  circleId: string;
  pairs: RevealedPair[];
  receipts: Receipt[];
}

declare module "vitest" {
  export interface ProvidedContext {
    fromNode: FromNode;
  }
}

export default async function setup({ provide }: TestProject): Promise<void> {
  if (typeof window !== "undefined") throw new Error("this half has to run in node");
  const pairs = await Promise.all(
    ring.map(async (giver, i) => ({
      giver,
      recipient: ring[(i + 1) % ring.length],
      salt: await sha256Hex(giver),
    })),
  );
  const first = await buildReceipt(CIRCLE, pairs, { version: 1, prevRoot: null });
  const healed = [
    ...pairs.slice(0, 3),
    { giver: "alok", recipient: "ira", salt: await sha256Hex("alok again") },
  ];
  const second = await buildReceipt(CIRCLE, healed, {
    version: 2,
    prevRoot: first.root,
    prevCommitments: first.commitments,
  });
  provide("fromNode", { circleId: CIRCLE, pairs: healed, receipts: [first, second] });
}
