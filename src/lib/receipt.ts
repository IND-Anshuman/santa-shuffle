// Draw receipt: commitments + Merkle root. Runs in Lambda (to build) and in the
// browser (to verify on reveal night). Uses Web Crypto only, which both have.

export interface Pairing {
  giverId: string;
  recipientId: string;
  salt: string;
}

export interface Receipt {
  version: number;
  root: string;
  commitments: string[];
  prevRoot?: string;
  changedCount: number;
}

const enc = new TextEncoder();

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', enc.encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function commitmentInput(circleId: string, p: Pairing): string {
  return `${circleId}|${p.giverId}|${p.recipientId}|${p.salt}`;
}

export function commitment(circleId: string, p: Pairing): Promise<string> {
  return sha256Hex(commitmentInput(circleId, p));
}

/** Binary Merkle tree over sorted commitments; odd levels duplicate the last node. */
export async function merkleRoot(commitments: readonly string[]): Promise<string> {
  if (commitments.length === 0) return sha256Hex('');
  let level = [...commitments].sort();
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? left;
      next.push(await sha256Hex(left + right));
    }
    level = next;
  }
  return level[0];
}

export async function buildReceipt(
  circleId: string,
  pairings: readonly Pairing[],
  version: number,
  prev?: Receipt,
): Promise<Receipt> {
  const commitments = (await Promise.all(pairings.map((p) => commitment(circleId, p)))).sort();
  const old = new Set(prev?.commitments ?? []);
  return {
    version,
    root: await merkleRoot(commitments),
    commitments,
    prevRoot: prev?.root,
    changedCount: prev ? commitments.filter((c) => !old.has(c)).length : commitments.length,
  };
}

export type CheckId = 'once' | 'self' | 'rules' | 'unchanged' | 'chain' | 'vetoes';

export interface CheckResult {
  id: CheckId;
  label: string;
  ok: boolean;
  detail: string;
}

export interface VerifyInput {
  circleId: string;
  memberIds: readonly string[];
  pairings: readonly Pairing[];
  receipts: readonly Receipt[]; // oldest first
  rules: readonly { a: string; b: string }[];
  myId: string;
  myVetoes: readonly string[];
}

export interface VerifyOutput {
  checks: CheckResult[];
  /** Per giver: did their revealed pairing match a published commitment? */
  linkOk: Record<string, boolean>;
  ok: boolean;
}

export async function verifyReveal(input: VerifyInput): Promise<VerifyOutput> {
  const { circleId, memberIds, pairings, receipts, rules, myId, myVetoes } = input;
  const latest = receipts[receipts.length - 1];
  const published = new Set(latest?.commitments ?? []);

  const linkOk: Record<string, boolean> = {};
  const revealed: string[] = [];
  for (const p of pairings) {
    const c = await commitment(circleId, p);
    revealed.push(c);
    linkOk[p.giverId] = published.has(c);
  }

  const givers = new Set(pairings.map((p) => p.giverId));
  const recipients = new Set(pairings.map((p) => p.recipientId));
  const everyone = memberIds.every((m) => givers.has(m) && recipients.has(m));
  const onceOk = everyone && givers.size === pairings.length && recipients.size === pairings.length;

  const selfOk = pairings.every((p) => p.giverId !== p.recipientId);

  const blocked = (x: string, y: string) =>
    rules.some((r) => (r.a === x && r.b === y) || (r.a === y && r.b === x));
  const rulesOk = pairings.every((p) => !blocked(p.giverId, p.recipientId));

  const rootOk = latest ? (await merkleRoot(revealed)) === latest.root : false;
  const unchangedOk = rootOk && Object.values(linkOk).every(Boolean);

  let chainOk = true;
  for (let i = 1; i < receipts.length; i++) {
    if (receipts[i].prevRoot !== receipts[i - 1].root) chainOk = false;
  }

  const mine = pairings.find((p) => p.giverId === myId);
  const toMe = pairings.find((p) => p.recipientId === myId);
  const vetoOk =
    (!mine || !myVetoes.includes(mine.recipientId)) && (!toMe || !myVetoes.includes(toMe.giverId));

  const failed = Object.values(linkOk).filter((v) => !v).length;

  const checks: CheckResult[] = [
    {
      id: 'once',
      label: 'Everyone gives once and receives once',
      ok: onceOk,
      detail: `${givers.size} givers, ${recipients.size} recipients`,
    },
    { id: 'self', label: 'Nobody drew themselves', ok: selfOk, detail: selfOk ? 'No self-pairs' : 'A self-pair was found' },
    {
      id: 'rules',
      label: 'Pair rules held',
      ok: rulesOk,
      detail: `${rules.length} ${rules.length === 1 ? 'rule' : 'rules'} checked`,
    },
    {
      id: 'unchanged',
      label: 'Nothing changed after the draw',
      ok: unchangedOk,
      detail: unchangedOk ? 'Every pairing matches its sealed commitment' : `${failed} pairing${failed === 1 ? '' : 's'} do not match the receipt`,
    },
  ];
  if (receipts.length > 1) {
    checks.push({
      id: 'chain',
      label: 'Repairs are on the record',
      ok: chainOk,
      detail: `${receipts.length - 1} repair${receipts.length > 2 ? 's' : ''} linked to the original draw`,
    });
  }
  checks.push({
    id: 'vetoes',
    label: 'Your private vetoes were respected',
    ok: vetoOk,
    detail: myVetoes.length ? 'Checked on this phone only' : 'You set no vetoes',
  });

  return { checks, linkOk, ok: checks.every((c) => c.ok) };
}
