// In-browser mock of the backend. Same shape of calls the Amplify client will
// make later, so screens don't change when we wire the real API in.
import { useSyncExternalStore } from 'react';
import { buildReceipt, verifyReveal, type Pairing, type VerifyOutput } from './receipt';
import { planHeal, solve, type Allowed, type HealPlan } from './draw';
import { firstName, todayIso } from './format';
import { uid } from './rng';
import {
  ME,
  seedCircles,
  seedNotices,
  seedSealed,
  seedUsers,
  seedVetoes,
  seedWishlists,
} from './seed';
import type {
  Circle,
  CircleId,
  HealMode,
  Member,
  Notice,
  NoticeKind,
  PairRule,
  PendingDropout,
  ReceiptVersion,
  RuleLabel,
  SealedRow,
  User,
  UserId,
  Wishlist,
} from './types';

export interface State {
  v: 3;
  meId: UserId | null;
  users: User[];
  circles: Circle[];
  wishlists: Record<string, Wishlist>;
  vetoes: Record<string, UserId[]>;
  sealed: Record<CircleId, Record<UserId, SealedRow>>;
  receipts: Record<CircleId, ReceiptVersion[]>;
  opened: Record<string, boolean>;
  notices: Notice[];
  pending: Record<CircleId, PendingDropout | undefined>;
  drawStep: Record<CircleId, number>;
  forceReveal: Record<CircleId, boolean>;
  tampered: Record<CircleId, boolean>;
}

const KEY = 'sealed-santa-demo';

function fresh(): State {
  return {
    v: 3,
    meId: null,
    users: seedUsers,
    circles: seedCircles,
    wishlists: seedWishlists,
    vetoes: seedVetoes,
    sealed: seedSealed,
    receipts: {},
    opened: {},
    notices: seedNotices(),
    pending: {},
    drawStep: {},
    forceReveal: {},
    tampered: {},
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (s.v === 3) return s;
    }
  } catch {
    /* fall through to a fresh demo */
  }
  return fresh();
}

let state: State = load();
const listeners = new Set<() => void>();

function set(next: Partial<State> | ((s: State) => Partial<State>)) {
  const patch = typeof next === 'function' ? next(state) : next;
  state = { ...state, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode, ignore */
  }
  listeners.forEach((l) => l());
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => select(state),
  );
}

export const getState = () => state;

// ---------- helpers ----------

const k = (circleId: string, userId: string) => `${circleId}:${userId}`;
const now = () => new Date().toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function patchCircle(id: CircleId, fn: (c: Circle) => Circle) {
  set((s) => ({ circles: s.circles.map((c) => (c.id === id ? fn(c) : c)) }));
}

function notice(userId: UserId, circleId: CircleId, kind: NoticeKind, text: string): Notice {
  return { id: uid('n-'), userId, circleId, kind, text, createdAt: now(), read: false };
}

export function activeMembers(c: Circle): Member[] {
  return c.members.filter((m) => !m.leftAt);
}

function allowedFor(c: Circle, vetoes: State['vetoes']): Allowed {
  const blocked = new Set<string>();
  const block = (a: string, b: string) => {
    blocked.add(`${a}>${b}`);
    blocked.add(`${b}>${a}`);
  };
  c.rules.forEach((r) => block(r.a, r.b));
  for (const m of c.members) (vetoes[k(c.id, m.id)] ?? []).forEach((v) => block(m.id, v));
  return (g, r) => !blocked.has(`${g}>${r}`);
}

function saltHex(): string {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

function pairingsOf(c: Circle, sealed: Record<UserId, SealedRow>): Pairing[] {
  return activeMembers(c)
    .filter((m) => sealed[m.id])
    .map((m) => ({ giverId: m.id, recipientId: sealed[m.id].recipientId, salt: sealed[m.id].salt }));
}

/** Seeded circles start with sealed rows but no receipt; build it once. */
export async function ensureReceipts() {
  for (const c of state.circles) {
    if ((c.status === 'drawn') && !state.receipts[c.id]?.length && state.sealed[c.id]) {
      const r = await buildReceipt(c.id, pairingsOf(c, state.sealed[c.id]), 1);
      set((s) => ({ receipts: { ...s.receipts, [c.id]: [{ ...r, createdAt: c.createdAt }] } }));
    }
  }
}

// ---------- auth (mock) ----------

export function signIn(email: string): User {
  const clean = email.trim().toLowerCase();
  let user = state.users.find((u) => u.email === clean);
  if (!user) {
    user = { id: uid('u-'), email: clean };
    set((s) => ({ users: [...s.users, user!] }));
  }
  set({ meId: user.id });
  return user;
}

export function signOut() {
  set({ meId: null });
}

export function viewAs(userId: UserId) {
  set({ meId: userId });
}

// ---------- circles ----------

export interface NewCircleInput {
  name: string;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  revealDate: string;
  noSwaps: boolean;
  myName: string;
  myCity: string;
}

export function createCircle(input: NewCircleInput): Circle {
  const me = state.meId!;
  const circle: Circle = {
    id: uid('c-'),
    name: input.name.trim(),
    budgetMin: input.budgetMin,
    budgetMax: input.budgetMax,
    currency: input.currency,
    revealDate: input.revealDate,
    shipByDays: 5,
    status: 'open',
    noSwaps: input.noSwaps,
    healMode: 'ripple',
    organizerId: me,
    members: [{ id: me, name: input.myName.trim(), city: input.myCity.trim(), joinedAt: now() }],
    rules: [],
    inviteToken: uid(),
    createdAt: now(),
  };
  set((s) => ({ circles: [circle, ...s.circles] }));
  return circle;
}

export type JoinError = 'not-found' | 'bad-link' | 'closed' | 'full';

export function checkInvite(circleId: string, token: string): JoinError | null {
  const c = state.circles.find((x) => x.id === circleId);
  if (!c) return 'not-found';
  if (c.inviteToken !== token) return 'bad-link';
  if (c.status !== 'open') return 'closed';
  if (activeMembers(c).length >= 40) return 'full';
  return null;
}

export function joinCircle(circleId: string, token: string, name: string, city: string): JoinError | null {
  const err = checkInvite(circleId, token);
  if (err) return err;
  const me = state.meId!;
  const c = state.circles.find((x) => x.id === circleId)!;
  if (c.members.some((m) => m.id === me && !m.leftAt)) return null;
  patchCircle(circleId, (x) => ({
    ...x,
    members: [...x.members.filter((m) => m.id !== me), { id: me, name: name.trim(), city: city.trim(), joinedAt: now() }],
  }));
  set((s) => ({
    notices: [notice(c.organizerId, circleId, 'joined', `${firstName(name)} joined ${c.name}.`), ...s.notices],
  }));
  return null;
}

export function saveWishlist(circleId: string, w: Wishlist) {
  set((s) => ({ wishlists: { ...s.wishlists, [k(circleId, s.meId!)]: w } }));
}

export function setVetoes(circleId: string, ids: UserId[]) {
  set((s) => ({ vetoes: { ...s.vetoes, [k(circleId, s.meId!)]: ids.slice(0, 2) } }));
}

export function addRule(circleId: string, a: UserId, b: UserId, label: RuleLabel) {
  patchCircle(circleId, (c) => ({ ...c, rules: [...c.rules, { id: uid('r-'), a, b, label } as PairRule] }));
}

export function removeRule(circleId: string, ruleId: string) {
  patchCircle(circleId, (c) => ({ ...c, rules: c.rules.filter((r) => r.id !== ruleId) }));
}

export function setNoSwaps(circleId: string, noSwaps: boolean) {
  patchCircle(circleId, (c) => ({ ...c, noSwaps }));
}

// ---------- the draw ----------

export const DRAW_STEPS = ['Checking the circle', 'Drawing names', 'Sealing envelopes', 'Publishing the receipt'];

export async function startDraw(circleId: string) {
  const c0 = state.circles.find((c) => c.id === circleId);
  if (!c0 || (c0.status !== 'open' && c0.status !== 'failed')) return;
  patchCircle(circleId, (c) => ({ ...c, status: 'drawing' }));
  const step = (n: number) => set((s) => ({ drawStep: { ...s.drawStep, [circleId]: n } }));

  step(0);
  await sleep(900);
  const c = state.circles.find((x) => x.id === circleId)!;
  const members = activeMembers(c);
  step(1);
  await sleep(1100);
  const assign = members.length >= 3 ? solve(members.map((m) => m.id), allowedFor(c, state.vetoes), c.noSwaps) : null;

  if (!assign) {
    const withVetoes = members.filter((m) => (state.vetoes[k(c.id, m.id)] ?? []).length);
    patchCircle(circleId, (x) => ({ ...x, status: 'failed' }));
    set((s) => ({
      notices: [
        notice(c.organizerId, c.id, 'draw-failed', `No valid draw for ${c.name} with the current rules.`),
        ...withVetoes.map((m) =>
          notice(m.id, c.id, 'veto-relax', `The draw in ${c.name} is stuck. Dropping one of your private vetoes would help.`),
        ),
        ...s.notices,
      ],
    }));
    return;
  }

  step(2);
  const sealed: Record<UserId, SealedRow> = {};
  for (const [g, r] of Object.entries(assign)) sealed[g] = { recipientId: r, salt: saltHex(), version: 1 };
  await sleep(1100);

  step(3);
  const receipt = await buildReceipt(c.id, pairingsOf(c, sealed), 1);
  await sleep(800);

  patchCircle(circleId, (x) => ({ ...x, status: 'drawn' }));
  set((s) => ({
    sealed: { ...s.sealed, [c.id]: sealed },
    receipts: { ...s.receipts, [c.id]: [{ ...receipt, createdAt: now() }] },
    opened: Object.fromEntries(Object.entries(s.opened).filter(([key]) => !key.startsWith(`${c.id}:`))),
    notices: [
      ...members.map((m) => notice(m.id, c.id, 'envelope-ready', `Your envelope is sealed and waiting in ${c.name}.`)),
      ...s.notices,
    ],
  }));
}

export function openEnvelope(circleId: string) {
  set((s) => ({ opened: { ...s.opened, [k(circleId, s.meId!)]: true } }));
}

export function markBought(circleId: string, bought: boolean) {
  const me = state.meId!;
  patchCircle(circleId, (c) => ({
    ...c,
    members: c.members.map((m) => (m.id === me ? { ...m, boughtAt: bought ? now() : undefined } : m)),
  }));
}

// ---------- dropout and Ripple Heal ----------

export function leaveCircle(circleId: string) {
  const me = state.meId!;
  const c = state.circles.find((x) => x.id === circleId)!;
  const name = c.members.find((m) => m.id === me)?.name ?? 'Someone';
  if (c.status !== 'drawn') {
    patchCircle(circleId, (x) => ({ ...x, members: x.members.filter((m) => m.id !== me) }));
    return;
  }
  set((s) => ({
    pending: { ...s.pending, [circleId]: { userId: me, at: now() } },
    notices: [
      notice(c.organizerId, circleId, 'dropout', `${firstName(name)} can't make it. Choose how to repair the draw.`),
      ...s.notices,
    ],
  }));
}

export function previewHeal(circleId: string, mode: HealMode): HealPlan | null {
  const c = state.circles.find((x) => x.id === circleId);
  const p = state.pending[circleId];
  const sealed = state.sealed[circleId];
  if (!c || !p || !sealed) return null;
  const assign = Object.fromEntries(
    activeMembers(c).filter((m) => sealed[m.id]).map((m) => [m.id, sealed[m.id].recipientId]),
  );
  const bought = new Set(c.members.filter((m) => m.boughtAt).map((m) => m.id));
  return planHeal(assign, p.userId, mode, allowedFor(c, state.vetoes), c.noSwaps, bought);
}

export async function confirmHeal(circleId: string, plan: HealPlan) {
  const c = state.circles.find((x) => x.id === circleId)!;
  const p = state.pending[circleId]!;
  const prevSealed = state.sealed[circleId];
  const version = (state.receipts[circleId]?.length ?? 0) + 1;
  const sealed: Record<UserId, SealedRow> = {};
  for (const [g, r] of Object.entries(plan.next)) {
    sealed[g] = plan.changed.includes(g) ? { recipientId: r, salt: saltHex(), version } : prevSealed[g];
  }
  const left = { ...c, members: c.members.map((m) => (m.id === p.userId ? { ...m, leftAt: now() } : m)) };
  const prev = state.receipts[circleId]?.[state.receipts[circleId].length - 1];
  const receipt = await buildReceipt(c.id, pairingsOf(left, sealed), version, prev);

  patchCircle(circleId, () => ({ ...left, healMode: plan.requested }));
  set((s) => ({
    sealed: { ...s.sealed, [circleId]: sealed },
    receipts: { ...s.receipts, [circleId]: [...(s.receipts[circleId] ?? []), { ...receipt, createdAt: now() }] },
    pending: { ...s.pending, [circleId]: undefined },
    opened: Object.fromEntries(
      Object.entries(s.opened).filter(([key]) => !plan.changed.some((g) => key === k(circleId, g))),
    ),
    notices: [
      ...plan.changed.map((g) =>
        notice(g, circleId, 'recipient-changed', `Your recipient in ${c.name} has changed. Open your envelope again.`),
      ),
      ...s.notices,
    ],
  }));
}

// ---------- reveal ----------

export function isRevealOpen(c: Circle, s: State = state): boolean {
  return c.status === 'drawn' && (todayIso() >= c.revealDate || !!s.forceReveal[c.id]);
}

export interface RevealData {
  pairings: Pairing[];
  result: VerifyOutput;
}

export async function revealCircle(circleId: string): Promise<RevealData | null> {
  const c = state.circles.find((x) => x.id === circleId);
  const sealed = state.sealed[circleId];
  const receipts = state.receipts[circleId] ?? [];
  if (!c || !sealed || !isRevealOpen(c) || !receipts.length) return null;
  let pairings = pairingsOf(c, sealed);
  if (state.tampered[circleId] && pairings.length > 2) {
    // Demo: someone with database access swaps two recipients after the draw.
    // Pick a pair whose swap still looks like a plausible draw (no self-pairs),
    // so only the receipt check can catch it.
    const okSwap = (x: Pairing, y: Pairing) => x.giverId !== y.recipientId && y.giverId !== x.recipientId;
    let a = pairings[0];
    let b = pairings[1];
    // Prefer a swap that touches the viewer's own Santa, so the demo shows it.
    const mine = pairings.find((p) => p.recipientId === state.meId);
    const partner = mine && pairings.find((p) => p !== mine && okSwap(mine, p));
    if (mine && partner) {
      a = mine;
      b = partner;
    } else outer: for (let i = 0; i < pairings.length; i++)
      for (let j = i + 1; j < pairings.length; j++)
        if (okSwap(pairings[i], pairings[j])) {
          a = pairings[i];
          b = pairings[j];
          break outer;
        }
    pairings = pairings.map((p) =>
      p === a ? { ...a, recipientId: b.recipientId } : p === b ? { ...b, recipientId: a.recipientId } : p,
    );
  }
  const me = state.meId!;
  const result = await verifyReveal({
    circleId,
    memberIds: activeMembers(c).map((m) => m.id),
    pairings,
    receipts,
    rules: c.rules,
    myId: me,
    myVetoes: state.vetoes[k(circleId, me)] ?? [],
  });
  return { pairings, result };
}

// ---------- notices and demo ----------

export function markNoticesRead(ids: string[]) {
  set((s) => ({ notices: s.notices.map((n) => (ids.includes(n.id) ? { ...n, read: true } : n)) }));
}

export function setForceReveal(circleId: string, on: boolean) {
  set((s) => ({ forceReveal: { ...s.forceReveal, [circleId]: on } }));
}

export function setTampered(circleId: string, on: boolean) {
  set((s) => ({ tampered: { ...s.tampered, [circleId]: on } }));
}

export function resetDemo() {
  const me = state.meId;
  state = fresh();
  set({ meId: me && seedUsers.some((u) => u.id === me) ? me : ME });
  void ensureReceipts();
}

// ---------- selectors ----------

export const wishlistKey = k;

export function myRecipient(s: State, circleId: string): Member | null {
  const me = s.meId;
  const c = s.circles.find((x) => x.id === circleId);
  const row = me ? s.sealed[circleId]?.[me] : undefined;
  if (!c || !row) return null;
  return c.members.find((m) => m.id === row.recipientId) ?? null;
}
