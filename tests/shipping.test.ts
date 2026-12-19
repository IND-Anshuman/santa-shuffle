import { describe, expect, it } from 'vitest';
import {
  getState,
  loadProof,
  loadShipments,
  markBought,
  markReceived,
  markShipped,
  remindShippers,
  saveProof,
  viewAs,
} from '../src/lib/store';
import { COURIERS, TRACKING_MAX, cleanTracking, courierLabel, shipCount, trackingSite } from '../src/lib/shipping';

const C = 'c-cousins';
const member = (id: string) => getState().circles.find((c) => c.id === C)!.members.find((m) => m.id === id)!;

describe('shipping helpers', () => {
  it('cleans a pasted tracking number', () => {
    expect(cleanTracking('  EE 123  456 IN ')).toBe('EE 123 456 IN');
    expect(cleanTracking('   ')).toBeUndefined();
    expect(cleanTracking('x'.repeat(200))).toHaveLength(TRACKING_MAX);
    expect(cleanTracking(' #<b>AB-12/3</b> ')).toBe('bAB-12/3/b');
    expect(cleanTracking('<>')).toBeUndefined();
  });

  it('points tracked couriers at their own tracking page', () => {
    expect(trackingSite('india-post')).toMatch(/^https:\/\/www\.indiapost\.gov\.in/);
    expect(trackingSite('shop')).toBeUndefined();
    expect(trackingSite('hand')).toBeUndefined();
  });

  it('knows the courier names, and that hand delivery has no tracking', () => {
    expect(courierLabel('india-post')).toBe('India Post');
    expect(courierLabel('nope')).toBeUndefined();
    expect(COURIERS.find((c) => c.id === 'hand')?.tracked).toBe(false);
  });

  it('counts posted and arrived per person', () => {
    expect(shipCount([{ shippedAt: 'a' }, { shippedAt: 'b', receivedAt: 'c' }, {}])).toEqual({
      total: 3,
      shipped: 2,
      received: 1,
    });
  });
});

describe('marking a gift shipped and received', () => {
  it('cannot be shipped before it is bought', async () => {
    viewAs('u-sara');
    await markShipped(C, true, { courier: 'dtdc' });
    expect(member('u-sara').shippedAt).toBeUndefined();
  });

  it('saves the courier and tracking number, and clears them on unmarking', async () => {
    viewAs('u-sara');
    await markBought(C, true);
    await markShipped(C, true, { courier: 'delhivery', trackingId: 'DL123' });
    expect(member('u-sara')).toMatchObject({ courier: 'delhivery', trackingId: 'DL123' });
    expect(member('u-sara').shippedAt).toBeTruthy();
    await markShipped(C, false);
    expect(member('u-sara')).toMatchObject({ shippedAt: undefined, courier: undefined, trackingId: undefined });
  });

  it('saving details again keeps the original shipped time', async () => {
    viewAs('u-sara');
    await markShipped(C, true);
    const at = member('u-sara').shippedAt;
    await markShipped(C, true, { courier: 'hand' });
    expect(member('u-sara').shippedAt).toBe(at);
  });

  it('keeps a receipt photo with the posting, and drops it when unmarked', async () => {
    viewAs('u-sara');
    await saveProof(C, { type: 'image/jpeg', image: '/9j/4A==' });
    expect(member('u-sara').proofAt).toBeTruthy();
    expect(await loadProof(C, 'u-sara')).toBe('data:image/jpeg;base64,/9j/4A==');
    await saveProof(C, null);
    expect(member('u-sara').proofAt).toBeUndefined();
    await expect(loadProof(C, 'u-sara')).rejects.toThrow();
    await saveProof(C, { type: 'image/png', image: 'iVBORw0KGgo=' });
    await markShipped(C, false);
    expect(member('u-sara').proofAt).toBeUndefined();
    await expect(loadProof(C, 'u-sara')).rejects.toThrow();
  });

  it('will not take a photo before the gift is posted', async () => {
    viewAs('u-sara');
    await expect(saveProof(C, { type: 'image/jpeg', image: '/9j/4A==' })).rejects.toThrow();
  });

  it('shows the santa their own posting before reveal night', async () => {
    viewAs('u-sara');
    await markShipped(C, true, { courier: 'dtdc', trackingId: 'D1' });
    const seen = await loadShipments(C);
    expect(seen).toEqual([expect.objectContaining({ giverId: 'u-sara', courier: 'dtdc', trackingId: 'D1' })]);
    expect(seen[0].recipientId).toBeUndefined();
  });

  it('counts the people a reminder goes to', async () => {
    const c = getState().circles.find((x) => x.id === C)!;
    viewAs(c.organizerId);
    const waiting = c.members.filter((m) => !m.leftAt && !m.shippedAt).length;
    expect(await remindShippers(C)).toBe(waiting);
  });

  it('un-buying a gift also un-ships it', async () => {
    viewAs('u-sara');
    await markBought(C, false);
    expect(member('u-sara')).toMatchObject({ boughtAt: undefined, shippedAt: undefined, courier: undefined });
  });

  it('only changes my own received flag', async () => {
    viewAs('u-om');
    await markReceived(C, true);
    expect(member('u-om').receivedAt).toBeTruthy();
    expect(member('u-sara').receivedAt).toBeUndefined();
    await markReceived(C, false);
    expect(member('u-om').receivedAt).toBeUndefined();
  });
});
