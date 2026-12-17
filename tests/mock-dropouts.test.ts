import { describe, expect, it } from 'vitest';
import {
  cancelLeave,
  confirmHeal,
  getState,
  isLeaving,
  leaveCircle,
  previewHeal,
  viewAs,
} from '../src/lib/store';
import { cleanLink, shipDaysFor, todayIso } from '../src/lib/format';

const C = 'c-cousins';

describe('several people dropping out', () => {
  it('a second dropout waits in line instead of replacing the first', async () => {
    viewAs('u-sara');
    await leaveCircle(C);
    viewAs('u-om');
    await leaveCircle(C);
    const s = getState();
    expect(s.pending[C]?.userId).toBe('u-sara');
    expect(s.queue[C].map((q) => q.userId)).toEqual(['u-om']);
    expect(isLeaving(s, C, 'u-om')).toBe(true);
  });

  it('tapping twice does not queue the same person twice', async () => {
    viewAs('u-om');
    await leaveCircle(C);
    expect(getState().queue[C].filter((q) => q.userId === 'u-om')).toHaveLength(1);
  });

  it('the person waiting next is never used as a decoy', async () => {
    viewAs('u-tanvi');
    for (let i = 0; i < 30; i++) {
      const plan = (await previewHeal(C, 'ripple'))!;
      expect(plan.changed).not.toContain('u-om');
    }
  });

  it('taking it back hands the repair to the next person in line', () => {
    viewAs('u-sara');
    cancelLeave(C);
    const s = getState();
    expect(s.pending[C]?.userId).toBe('u-om');
    expect(s.queue[C]).toEqual([]);
    expect(isLeaving(s, C, 'u-sara')).toBe(false);
  });

  it('after a repair, the next waiting dropout becomes the repair to do', async () => {
    viewAs('u-priya');
    await leaveCircle(C); // queued behind Om
    viewAs('u-tanvi');
    const plan = (await previewHeal(C, 'ripple'))!;
    await confirmHeal(C, plan);
    const s = getState();
    expect(s.circles.find((c) => c.id === C)!.members.find((m) => m.id === 'u-om')!.leftAt).toBeTruthy();
    expect(s.pending[C]?.userId).toBe('u-priya');
    expect(s.queue[C]).toEqual([]);
  });
});

describe('small input edge cases', () => {
  it('rejects things that are not web links', () => {
    expect(cleanLink("my sister's shop")).toBeNull();
    expect(cleanLink('notalink')).toBeNull();
    expect(cleanLink('amazon.in/dp/123')).toBe('https://amazon.in/dp/123');
    expect(cleanLink('  ')).toBeNull();
  });

  it('never gives a ship-by date that has already passed', () => {
    const inDays = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    expect(shipDaysFor(inDays(30))).toBe(5);
    expect(shipDaysFor(inDays(4))).toBe(2);
    expect(shipDaysFor(inDays(1))).toBe(0);
    expect(inDays(0)).toBe(todayIso());
  });
});
