import { beforeEach, describe, expect, it } from 'vitest';
import { GUIDE, guideSeen, markGuideSeen } from '../src/lib/guide';

const memory = new Map<string, string>();
globalThis.localStorage ??= {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: (i: number) => [...memory.keys()][i] ?? null,
  get length() {
    return memory.size;
  },
} as Storage;

describe('first-launch guide', () => {
  beforeEach(() => localStorage.clear());

  it('shows once per device', () => {
    expect(guideSeen()).toBe(false);
    markGuideSeen();
    expect(guideSeen()).toBe(true);
  });

  it('counts as seen when storage is unavailable, so it never nags', () => {
    const real = localStorage.getItem;
    localStorage.getItem = () => {
      throw new Error('blocked');
    };
    try {
      expect(guideSeen()).toBe(true);
    } finally {
      localStorage.getItem = real;
    }
  });

  it('walks through the whole game in order, in plain words', () => {
    expect(GUIDE.map((step) => step.title)).toEqual([
      'Start or join a circle',
      'Add your wishlist',
      'Names are drawn',
      'Open your envelope',
      'Buy and post the gift',
      'Tick when yours arrives',
      'Reveal night',
    ]);
    for (const step of GUIDE) expect(step.text.length).toBeLessThan(220);
    const words = GUIDE.map((step) => step.text).join(' ');
    expect(words).toMatch(/receipt/);
    expect(words).toMatch(/My gift has arrived/);
  });
});
