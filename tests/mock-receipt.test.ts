import { describe, expect, it } from 'vitest';
import { buildReceipt, merkleRoot, verifyReveal, type Pairing } from '../src/lib/receipt';

const circleId = 'c1';
const pairings: Pairing[] = [
  { giverId: 'a', recipientId: 'b', salt: 's1' },
  { giverId: 'b', recipientId: 'c', salt: 's2' },
  { giverId: 'c', recipientId: 'a', salt: 's3' },
];

describe('receipt', () => {
  it('root does not depend on input order', async () => {
    const r1 = await merkleRoot(['aa', 'bb', 'cc']);
    const r2 = await merkleRoot(['cc', 'aa', 'bb']);
    expect(r1).toBe(r2);
  });

  it('verifies an untouched draw', async () => {
    const receipt = await buildReceipt(circleId, pairings, 1);
    const out = await verifyReveal({
      circleId,
      memberIds: ['a', 'b', 'c'],
      pairings,
      receipts: [receipt],
      rules: [],
      myId: 'a',
      myVetoes: [],
    });
    expect(out.ok).toBe(true);
  });

  it('catches a pairing changed after the draw', async () => {
    const receipt = await buildReceipt(circleId, pairings, 1);
    const tampered = pairings.map((p) => (p.giverId === 'a' ? { ...p, salt: 'other' } : p));
    const out = await verifyReveal({
      circleId,
      memberIds: ['a', 'b', 'c'],
      pairings: tampered,
      receipts: [receipt],
      rules: [],
      myId: 'b',
      myVetoes: [],
    });
    expect(out.ok).toBe(false);
    expect(out.linkOk.a).toBe(false);
    expect(out.linkOk.b).toBe(true);
  });

  it('counts only changed pairings after a heal', async () => {
    const v1 = await buildReceipt(circleId, pairings, 1);
    const healed = [pairings[0], pairings[1], { giverId: 'c', recipientId: 'a', salt: 'new' }];
    const v2 = await buildReceipt(circleId, healed, 2, v1);
    expect(v2.changedCount).toBe(1);
    expect(v2.prevRoot).toBe(v1.root);
  });
});
