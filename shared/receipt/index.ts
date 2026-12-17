import type {
  BlockedPair,
  CircleId,
  Commitment,
  Receipt,
  RevealedPair,
  VerifyResult,
} from "../types";

const SEPARATOR = "|";

export interface ReceiptOptions {
  version: number;
  prevRoot: Commitment | null;
  prevCommitments?: Commitment[];
  createdAt?: string;
}

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function commit(circleId: CircleId, pair: RevealedPair): Promise<Commitment> {
  if (!isCommittable(pair)) throw new Error("a committed field contains the separator");
  return sha256Hex([circleId, pair.giver, pair.recipient, pair.salt].join(SEPARATOR));
}

export async function merkleRoot(commitments: Commitment[]): Promise<Commitment> {
  if (commitments.length === 0) throw new Error("cannot root an empty list");
  let level = [...commitments].sort();
  while (level.length > 1) {
    const parents: Promise<Commitment>[] = [];
    for (let i = 0; i < level.length; i += 2) {
      parents.push(sha256Hex(level[i] + (level[i + 1] ?? level[i])));
    }
    level = await Promise.all(parents);
  }
  return level[0];
}

export async function assembleReceipt(
  commitments: Commitment[],
  { version, prevRoot, prevCommitments = [], createdAt }: ReceiptOptions,
): Promise<Receipt> {
  return {
    version,
    root: await merkleRoot(commitments),
    commitments: [...commitments].sort(),
    prevRoot,
    changedCount: countNew(commitments, prevCommitments),
    createdAt: createdAt ?? new Date().toISOString(),
  };
}

export async function buildReceipt(
  circleId: CircleId,
  pairs: RevealedPair[],
  options: ReceiptOptions,
): Promise<Receipt> {
  return assembleReceipt(await commitAll(circleId, pairs), options);
}

export async function isCommitted(
  circleId: CircleId,
  pair: RevealedPair,
  receipt: Receipt,
): Promise<boolean> {
  return isCommittable(pair) && receipt.commitments.includes(await commit(circleId, pair));
}

export async function verifyReveal({
  circleId,
  pairs,
  receipts,
  publicRules,
  ownVetoes,
}: {
  circleId: CircleId;
  pairs: RevealedPair[];
  receipts: Receipt[];
  publicRules: BlockedPair[];
  ownVetoes: BlockedPair[];
}): Promise<VerifyResult> {
  const chain = [...receipts].sort((left, right) => left.version - right.version);
  const givers = new Set(pairs.map((pair) => pair.giver));
  const recipients = new Set(pairs.map((pair) => pair.recipient));
  const checks: VerifyResult["checks"] = {
    rootMatches: await matchesLatest(circleId, pairs, chain.at(-1)),
    everyoneGivesOnce: pairs.length > 0 && givers.size === pairs.length,
    everyoneReceivesOnce:
      recipients.size === pairs.length && [...recipients].every((member) => givers.has(member)),
    noSelfDraw: pairs.every((pair) => pair.giver !== pair.recipient),
    publicRulesHeld: holds(pairs, publicRules),
    ownVetoesRespected: holds(pairs, ownVetoes),
    chainLinksToPrev: await linksBack(chain),
  };
  const failedAt = (Object.keys(checks) as (keyof typeof checks)[]).find((name) => !checks[name]);
  return failedAt ? { ok: false, checks, failedAt } : { ok: true, checks };
}

function isCommittable({ giver, recipient, salt }: RevealedPair): boolean {
  return [giver, recipient, salt].every((field) => !field.includes(SEPARATOR));
}

function commitAll(circleId: CircleId, pairs: RevealedPair[]): Promise<Commitment[]> {
  return Promise.all(pairs.map((pair) => commit(circleId, pair)));
}

function countNew(commitments: Commitment[], previous: Commitment[]): number {
  const known = new Set(previous);
  return commitments.filter((commitment) => !known.has(commitment)).length;
}

function holds(pairs: RevealedPair[], blocked: BlockedPair[]): boolean {
  return pairs.every(({ giver, recipient }) =>
    blocked.every(
      ({ a, b }) => !(giver === a && recipient === b) && !(giver === b && recipient === a),
    ),
  );
}

async function matchesLatest(
  circleId: CircleId,
  pairs: RevealedPair[],
  latest: Receipt | undefined,
): Promise<boolean> {
  if (!latest || pairs.length === 0 || !pairs.every(isCommittable)) return false;
  const opened = await commitAll(circleId, pairs);
  return (
    opened.sort().join() === [...latest.commitments].sort().join() &&
    (await merkleRoot(opened)) === latest.root
  );
}

async function linksBack(chain: Receipt[]): Promise<boolean> {
  if (chain.length === 0) return false;
  for (const [i, receipt] of chain.entries()) {
    const previous = i > 0 ? chain[i - 1] : null;
    const sound =
      receipt.version === i + 1 &&
      receipt.prevRoot === (previous?.root ?? null) &&
      receipt.commitments.length > 0 &&
      receipt.root === (await merkleRoot(receipt.commitments)) &&
      receipt.changedCount === countNew(receipt.commitments, previous?.commitments ?? []);
    if (!sound) return false;
  }
  return true;
}
