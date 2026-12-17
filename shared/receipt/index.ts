/**
 * shared/receipt — commitments + Merkle root, built in Lambda and verified in the
 * browser from the SAME code. technical-plan.md §11.
 * Owner: C2 (build) + C3 (wires verify into the reveal screen).
 *
 * Uses WebCrypto (globalThis.crypto.subtle), which exists in Node 20 and the browser,
 * so this file stays free of `node:crypto`. Hashing is async as a result.
 */
import type {
  CircleId,
  RevealedPair,
  Commitment,
  Receipt,
  VerifyResult,
  BlockedPair,
} from "../types";

const SEP = "|";

/** c = SHA-256(circleId | giverId | recipientId | salt), hex. ids must be uuids. */
export async function commit(
  circleId: CircleId,
  pair: RevealedPair,
): Promise<Commitment> {
  return sha256Hex([circleId, pair.giver, pair.recipient, pair.salt].join(SEP));
}

/** Sort commitments as hex, build a binary Merkle tree (dup last on odd levels). */
export async function merkleRoot(_commitments: Commitment[]): Promise<Commitment> {
  // TODO(C2): sort, then fold pairs with sha256Hex until one node remains.
  throw new Error("receipt.merkleRoot not implemented yet (§11)");
}

/** Build a draw receipt (version 1) or an appended heal receipt (prevRoot set). */
export async function buildReceipt(
  _circleId: CircleId,
  _pairs: RevealedPair[],
  _opts: { version: number; prevRoot: Commitment | null; prevCommitments?: Commitment[] },
): Promise<Receipt> {
  // TODO(C2): commit each pair, compute root, compute changedCount vs prevCommitments.
  throw new Error("receipt.buildReceipt not implemented yet (§11)");
}

/**
 * Browser-side verification on reveal night. Recomputes every commitment + root and
 * runs the integrity checks from plan.md. Each check maps to one ring link.
 */
export async function verifyReveal(_args: {
  circleId: CircleId;
  pairs: RevealedPair[];
  receipts: Receipt[]; // all versions, oldest first
  publicRules: BlockedPair[];
  ownVetoes: BlockedPair[]; // caller's own, decrypted server-side and returned to them
}): Promise<VerifyResult> {
  // TODO(C2/C3): recompute root, walk prevRoot chain, run per-pair checks.
  throw new Error("receipt.verifyReveal not implemented yet (§11)");
}

/** SHA-256 hex via WebCrypto — identical in Node 20 and the browser. */
export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
