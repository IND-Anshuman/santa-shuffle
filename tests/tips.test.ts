import { beforeEach, describe, expect, it } from 'vitest';
import { markTipSeen, tipSeen } from '../src/lib/tips';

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

describe('one-time tips', () => {
  beforeEach(() => localStorage.clear());

  it('starts unseen and stays seen once marked', () => {
    expect(tipSeen('sleigh')).toBe(false);
    markTipSeen('sleigh');
    expect(tipSeen('sleigh')).toBe(true);
    expect(tipSeen('snow')).toBe(false);
  });

  it('survives a corrupt stored value', () => {
    localStorage.setItem('santa-shuffle-tips', '{not json');
    expect(tipSeen('snow')).toBe(false);
    markTipSeen('snow');
    expect(tipSeen('snow')).toBe(true);
  });
});
