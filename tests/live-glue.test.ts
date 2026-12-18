// The live-mode glue: what the frontend does with the real API's answers.
// The API layer is mocked; receipts are built and checked with the real code.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Lobby, Reveal } from '../shared/api';
import { buildReceipt } from '../shared/receipt';

vi.mock('../src/lib/api', async () => {
  class ApiError extends Error {
    constructor(public code: string) {
      super(code);
    }
  }
  return {
    ApiError,
    lobby: vi.fn(),
    joinCircle: vi.fn(),
    previewHeal: vi.fn(),
    confirmHeal: vi.fn(),
    revealPairings: vi.fn(),
    startDraw: vi.fn(),
    santaView: vi.fn(),
    getWishlist: vi.fn(),
    setVetoes: vi.fn(),
    myNotices: vi.fn(async () => []),
    myCircleIds: vi.fn(async () => []),
  };
});

import * as api from '../src/lib/api';
import { applyLobby as applyLobbyForTest, joinCircle, previewHeal, revealCircle, startDraw } from '../src/lib/live';
import { getState, patchState } from '../src/lib/store';

const C = 'c1';
const lobbyOf = (over: Partial<Lobby> = {}, members: Lobby['members'] = []): Lobby => ({
  circle: {
    id: C, name: 'Office Santa', status: 'drawn', budgetMin: 500, budgetMax: 1000, currency: 'INR',
    revealDate: '2026-12-25', revealTz: 'Asia/Kolkata', shipBy: '2026-12-18', noSwaps: true,
    healMode: 'ripple', organizerId: 'org',
  },
  members: members.length
    ? members
    : [
        { id: 'org', name: 'Org', city: 'Pune' },
        { id: 'a', name: 'Aarav', city: 'Delhi' },
        { id: 'b', name: 'Bela', city: 'Goa' },
      ],
  counts: { members: 3, fewest: 3, most: 40 },
  rules: [],
  me: { isOrganizer: false, takingPart: true, leaving: false, bought: false },
  revealOpen: false,
  repairing: null,
  stalled: false,
  trouble: null,
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  patchState({ meId: 'a', circles: [], pending: {}, queue: {}, sealed: {}, receipts: {} });
});

describe('reading the lobby', () => {
  it('turns the server circle into the shape the screens use', () => {
    applyLobbyForTest(lobbyOf());
    const c = getState().circles[0];
    expect(c.name).toBe('Office Santa');
    expect(c.members.map((m) => m.name)).toEqual(['Org', 'Aarav', 'Bela']);
    expect(c.shipByDays).toBe(7);
    expect(getState().revealOpen[C]).toBe(false);
  });

  it('a revealed circle still looks drawn to the screens', () => {
    applyLobbyForTest(lobbyOf({ circle: { ...lobbyOf().circle, status: 'revealed' }, revealOpen: true }));
    expect(getState().circles[0].status).toBe('drawn');
    expect(getState().revealOpen[C]).toBe(true);
  });

  it('a member who is leaving shows as the repair to do, others queue behind', () => {
    patchState({ meId: 'org' });
    applyLobbyForTest(
      lobbyOf(
        { me: { isOrganizer: true, takingPart: true, leaving: false, bought: false } },
        [
          { id: 'org', name: 'Org', city: 'Pune', leaving: false },
          { id: 'a', name: 'Aarav', city: 'Delhi', leaving: true },
          { id: 'b', name: 'Bela', city: 'Goa', leaving: true },
        ],
      ),
    );
    expect(getState().pending[C]?.userId).toBe('a');
    expect(getState().queue[C].map((q) => q.userId)).toEqual(['b']);
  });

  it('the one already being repaired goes first, even if listed later', () => {
    patchState({ meId: 'org' });
    applyLobbyForTest(
      lobbyOf(
        { repairing: 'b', me: { isOrganizer: true, takingPart: true, leaving: false, bought: false } },
        [
          { id: 'org', name: 'Org', city: 'Pune', leaving: false },
          { id: 'a', name: 'Aarav', city: 'Delhi', leaving: true },
          { id: 'b', name: 'Bela', city: 'Goa', leaving: true },
        ],
      ),
    );
    expect(getState().pending[C]?.userId).toBe('b');
    expect(getState().queue[C].map((q) => q.userId)).toEqual(['a']);
  });

  it('a normal member only ever sees their own leaving flag', () => {
    applyLobbyForTest(lobbyOf({ me: { isOrganizer: false, takingPart: true, leaving: true, bought: false } }, [
      { id: 'org', name: 'Org', city: 'Pune' },
      { id: 'a', name: 'Aarav', city: 'Delhi', leaving: true },
    ]));
    expect(getState().pending[C]?.userId).toBe('a');
  });
});

describe('joining', () => {
  it('turns refusals into the messages the join screen knows', async () => {
    const { ApiError } = await import('../src/lib/api');
    vi.mocked(api.joinCircle).mockRejectedValueOnce(new ApiError('invite_invalid'));
    expect(await joinCircle(C, 't', 'A', 'B')).toBe('bad-link');
    vi.mocked(api.joinCircle).mockRejectedValueOnce(new ApiError('circle_closed'));
    expect(await joinCircle(C, 't', 'A', 'B')).toBe('closed');
    vi.mocked(api.joinCircle).mockRejectedValueOnce(new ApiError('circle_full'));
    expect(await joinCircle(C, 't', 'A', 'B')).toBe('full');
  });

  it('lets other failures through, so a network error is not shown as a bad link', async () => {
    const { ApiError } = await import('../src/lib/api');
    vi.mocked(api.joinCircle).mockRejectedValueOnce(new ApiError('network'));
    await expect(joinCircle(C, 't', 'A', 'B')).rejects.toThrow();
  });
});

describe('repair preview', () => {
  beforeEach(() => {
    applyLobbyForTest(lobbyOf({ me: { isOrganizer: true, takingPart: true, leaving: false, bought: false } }, [
      { id: 'org', name: 'Org', city: 'Pune', leaving: false },
      { id: 'a', name: 'Aarav', city: 'Delhi', leaving: true },
      { id: 'b', name: 'Bela', city: 'Goa', leaving: false },
    ]));
  });

  it('reads the cover from the server text', async () => {
    vi.mocked(api.previewHeal).mockResolvedValueOnce({ notified: 3, cover: '1 in 4', weak: false, mode: 'ripple', remaining: 7 });
    const plan = await previewHeal(C, 'ripple');
    expect(plan).toMatchObject({ possible: true, notified: 3, coverOneIn: 4, remaining: 7, mode: 'ripple' });
  });

  it('reports "no repair works" instead of throwing', async () => {
    const { ApiError } = await import('../src/lib/api');
    vi.mocked(api.previewHeal).mockRejectedValueOnce(new ApiError('no_valid_heal'));
    const plan = await previewHeal(C, 'ripple');
    expect(plan?.possible).toBe(false);
  });

  it('other failures reach the screen so it can say what went wrong', async () => {
    const { ApiError } = await import('../src/lib/api');
    vi.mocked(api.previewHeal).mockRejectedValueOnce(new ApiError('repair_in_progress'));
    await expect(previewHeal(C, 'ripple')).rejects.toThrow();
  });
});

describe('the draw', () => {
  it('waits until the server leaves "drawing", then shows the new status', async () => {
    vi.useFakeTimers();
    applyLobbyForTest(lobbyOf({ circle: { ...lobbyOf().circle, status: 'open' } }));
    vi.mocked(api.startDraw).mockResolvedValue({ status: 'drawing', version: 1 });
    vi.mocked(api.lobby)
      .mockResolvedValueOnce(lobbyOf({ circle: { ...lobbyOf().circle, status: 'drawing' } }))
      .mockResolvedValue(lobbyOf());
    vi.mocked(api.santaView).mockResolvedValue({
      recipient: { id: 'b', name: 'Bela', city: 'Goa' },
      wishlist: { items: [], neverBuy: [] },
      budget: { min: 500, max: 1000, currency: 'INR' },
      revealDate: '2026-12-25', shipBy: '2026-12-18', bought: false, version: 1,
    });
    vi.mocked(api.getWishlist).mockResolvedValue(null);
    vi.mocked(api.setVetoes).mockResolvedValue({ vetoedIds: [] });

    const done = startDraw(C);
    await vi.advanceTimersByTimeAsync(1500 * 3);
    await done;
    expect(getState().circles[0].status).toBe('drawn');
    // only my own recipient is ever fetched
    expect(Object.keys(getState().sealed[C])).toEqual(['a']);
    expect(getState().sealed[C].a.recipientId).toBe('b');
    vi.useRealTimers();
  });

  it('puts the circle back as it was if the server refuses', async () => {
    applyLobbyForTest(lobbyOf({ circle: { ...lobbyOf().circle, status: 'open' } }));
    const { ApiError } = await import('../src/lib/api');
    vi.mocked(api.startDraw).mockRejectedValueOnce(new ApiError('too_few_members'));
    vi.mocked(api.lobby).mockResolvedValue(lobbyOf({ circle: { ...lobbyOf().circle, status: 'open' } }));
    await expect(startDraw(C)).rejects.toThrow();
    expect(getState().circles[0].status).toBe('open');
  });
});

describe('reveal night', () => {
  const ids = ['org', 'a', 'b', 'c'];
  const ring = (shift: number) =>
    ids.map((giver, i) => ({ giver, recipient: ids[(i + shift) % ids.length], salt: `salt-${giver}` }));

  async function revealOf(pairs = ring(1)): Promise<Reveal> {
    const receipt = await buildReceipt(C, ring(1), { version: 1, prevRoot: null });
    return {
      circleId: C,
      pairs,
      receipts: [receipt],
      publicRules: [],
      ownVetoes: [],
      members: ids.map((id) => ({ id, name: id })),
    };
  }

  it('passes when every pairing matches the receipt', async () => {
    vi.mocked(api.revealPairings).mockResolvedValueOnce(await revealOf());
    const out = await revealCircle(C);
    expect(out?.result.ok).toBe(true);
    expect(Object.values(out!.result.linkOk).every(Boolean)).toBe(true);
    expect(out!.result.checks.every((c) => c.ok)).toBe(true);
  });

  it('catches a pairing changed after the draw, and says which one', async () => {
    const swapped = ring(1);
    [swapped[0].recipient, swapped[1].recipient] = [swapped[1].recipient, swapped[0].recipient];
    vi.mocked(api.revealPairings).mockResolvedValueOnce(await revealOf(swapped));
    const out = await revealCircle(C);
    expect(out?.result.ok).toBe(false);
    expect(out!.result.linkOk.org).toBe(false);
    expect(out!.result.linkOk.a).toBe(false);
    expect(out!.result.linkOk.b).toBe(true);
    expect(out!.result.checks.find((c) => c.id === 'unchanged')?.ok).toBe(false);
  });

  it('treats a row the server could not open as tampered', async () => {
    const blank = ring(1);
    blank[2] = { ...blank[2], recipient: '', salt: '' };
    vi.mocked(api.revealPairings).mockResolvedValueOnce(await revealOf(blank));
    const out = await revealCircle(C);
    expect(out?.result.ok).toBe(false);
    expect(out!.result.linkOk.b).toBe(false);
  });

  it('flags a broken repair chain', async () => {
    const first = await buildReceipt(C, ring(1), { version: 1, prevRoot: null });
    const second = await buildReceipt(C, ring(1), { version: 2, prevRoot: 'not-the-first-root', prevCommitments: first.commitments });
    vi.mocked(api.revealPairings).mockResolvedValueOnce({
      ...(await revealOf()),
      receipts: [first, second],
    });
    const out = await revealCircle(C);
    expect(out?.result.checks.find((c) => c.id === 'chain')?.ok).toBe(false);
    expect(out?.result.ok).toBe(false);
  });
});
