import { describe, expect, it } from 'vitest';
import { getState, markBought, markReceived, markShipped, viewAs } from '../src/lib/store';
import { COURIERS, TRACKING_MAX, cleanTracking, courierLabel, shipCount } from '../src/lib/shipping';

const C = 'c-cousins';
const member = (id: string) => getState().circles.find((c) => c.id === C)!.members.find((m) => m.id === id)!;

describe('shipping helpers', () => {
  it('cleans a pasted tracking number', () => {
    expect(cleanTracking('  EE 123  456 IN ')).toBe('EE 123 456 IN');
    expect(cleanTracking('   ')).toBeUndefined();
    expect(cleanTracking('x'.repeat(200))).toHaveLength(TRACKING_MAX);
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
