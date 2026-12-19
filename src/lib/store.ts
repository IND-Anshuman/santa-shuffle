// The app's state, and every action a screen can take.
//
// Two backends sit behind the same calls. With amplify_outputs.json present
// (LIVE), actions go to the real API through ./live and the state is a cache of
// what the server returned. Without it, everything runs in this browser as a
// demo, so the frontend works on its own.
import { useSyncExternalStore } from 'react';
import { LIVE } from './backend';
import * as live from './live';
import { buildReceipt, verifyReveal, type Pairing, type VerifyOutput } from './receipt';
import { planHeal, solve, type Allowed, type HealPlan } from './draw';
import { shipDaysFor, firstName, todayIso } from './format';
import { uid } from './rng';
import type { Photo, Shipment, ShipmentView } from './shipping';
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
  /** People who dropped out while another repair was still waiting. */
  queue: Record<CircleId, PendingDropout[]>;
  drawStep: Record<CircleId, number>;
  forceReveal: Record<CircleId, boolean>;
  tampered: Record<CircleId, boolean>;
  proofs: Record<string, string>;
  // ----- live backend only -----
  /** False until the saved session has been checked. */
  ready: boolean;
  /** The list of my circles has been read from the server at least once. */
  listed: boolean;
  /** Server's word on whether reveal night has started (its time zone, not ours). */
  revealOpen: Record<CircleId, boolean>;
  /** Organizer-only explanation of a failed draw. */
  trouble: Record<CircleId, string | null>;
  /** A draw or repair whose worker stopped; calling again resumes it. */
  stalled: Record<CircleId, boolean>;
  /** The server keeps pairs only; the couple/family label is kept on this phone. */
  ruleLabels: Record<string, RuleLabel>;
  /** Invite tokens are returned once, at creation. */
  invites: Record<CircleId, string>;
  synced: Record<CircleId, 'loading' | 'ok' | 'missing'>;
  /** Own wishlist and vetoes have been read from the server. */
  mineLoaded: Record<CircleId, boolean>;
  /** Wishlist row exists on the server (update rather than create). */
  wishlistSaved: Record<CircleId, boolean>;
  /** Envelope version last opened on this phone, per circle:me. */
  seen: Record<string, number>;
}

const KEY = LIVE ? 'santa-shuffle' : 'santa-shuffle-demo';
/** In live mode only these stay on the phone. Recipients and pairings never do. */
const KEPT_LIVE = ['opened', 'seen', 'ruleLabels', 'invites'] as const;

function fresh(): State {
  const empty = {
    ready: !LIVE,
    listed: !LIVE,
    revealOpen: {},
    trouble: {},
    stalled: {},
    ruleLabels: {},
    invites: {},
    synced: {},
    mineLoaded: {},
    wishlistSaved: {},
    seen: {},
    proofs: {},
  };
  if (LIVE) {
    return {
      v: 3, meId: null, users: [], circles: [], wishlists: {}, vetoes: {}, sealed: {}, receipts: {},
      opened: {}, notices: [], pending: {}, queue: {}, drawStep: {}, forceReveal: {}, tampered: {},
      ...empty,
    };
  }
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
    queue: {},
    drawStep: {},
    forceReveal: {},
    tampered: {},
    ...empty,
  };
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (LIVE) {
        const kept = Object.fromEntries(KEPT_LIVE.map((key) => [key, s[key] ?? {}]));
        return { ...fresh(), ...kept };
      }
      // Older saved demos may miss newer fields; fill them from a fresh state.
      if (s.v === 3) return { ...fresh(), ...s, ready: true };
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
    const saved = LIVE ? Object.fromEntries(KEPT_LIVE.map((key) => [key, state[key]])) : state;
    localStorage.setItem(KEY, JSON.stringify(saved));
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
/** For ./live only: write fetched data into the cache. */
export const patchState = set;
export { LIVE };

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
  if (LIVE) return;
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
  if (LIVE) return void live.signOut();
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

export async function createCircle(input: NewCircleInput): Promise<Circle> {
  if (LIVE) return live.createCircle(input);
  const me = state.meId!;
  const circle: Circle = {
    id: uid('c-'),
    name: input.name.trim(),
    budgetMin: input.budgetMin,
    budgetMax: input.budgetMax,
    currency: input.currency,
    revealDate: input.revealDate,
    shipByDays: shipDaysFor(input.revealDate),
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
  // The server only answers this when you actually join.
  if (LIVE) return token ? null : 'bad-link';
  const c = state.circles.find((x) => x.id === circleId);
  if (!c) return 'not-found';
  if (c.inviteToken !== token) return 'bad-link';
  if (c.status !== 'open') return 'closed';
  if (activeMembers(c).length >= 40) return 'full';
  return null;
}

export async function joinCircle(circleId: string, token: string, name: string, city: string): Promise<JoinError | null> {
  if (LIVE) return live.joinCircle(circleId, token, name, city);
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

export async function saveWishlist(circleId: string, w: Wishlist) {
  if (LIVE) return live.saveWishlist(circleId, w);
  set((s) => ({ wishlists: { ...s.wishlists, [k(circleId, s.meId!)]: w } }));
}

export async function setVetoes(circleId: string, ids: UserId[]) {
  if (LIVE) return live.setVetoes(circleId, ids);
  set((s) => ({ vetoes: { ...s.vetoes, [k(circleId, s.meId!)]: ids.slice(0, 2) } }));
}

export async function addRule(circleId: string, a: UserId, b: UserId, label: RuleLabel) {
  if (LIVE) return live.addRule(circleId, a, b, label);
  patchCircle(circleId, (c) => ({ ...c, rules: [...c.rules, { id: uid('r-'), a, b, label } as PairRule] }));
}

export async function removeRule(circleId: string, ruleId: string) {
  if (LIVE) return live.removeRule(circleId, ruleId);
  patchCircle(circleId, (c) => ({ ...c, rules: c.rules.filter((r) => r.id !== ruleId) }));
}

export async function setNoSwaps(circleId: string, noSwaps: boolean) {
  if (LIVE) return live.setNoSwaps(circleId, noSwaps);
  patchCircle(circleId, (c) => ({ ...c, noSwaps }));
}

// ---------- the draw ----------

export const DRAW_STEPS = ['Checking the circle', 'Drawing names', 'Sealing envelopes', 'Publishing the receipt'];

export async function startDraw(circleId: string) {
  if (LIVE) return live.startDraw(circleId);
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

export async function openEnvelope(circleId: string) {
  if (LIVE) return live.openEnvelope(circleId);
  set((s) => ({ opened: { ...s.opened, [k(circleId, s.meId!)]: true } }));
}

export async function markBought(circleId: string, bought: boolean) {
  if (LIVE) return live.markBought(circleId, bought);
  const me = state.meId!;
  patchCircle(circleId, (c) => ({
    ...c,
    members: c.members.map((m) =>
      m.id === me ? { ...m, boughtAt: bought ? now() : undefined, ...(bought ? {} : { shippedAt: undefined, courier: undefined, trackingId: undefined, proofAt: undefined }) } : m,
    ),
  }));
  if (!bought) dropProof(circleId, me);
}

export async function markShipped(circleId: string, shipped: boolean, details?: Shipment) {
  if (LIVE) return live.markShipped(circleId, shipped, details);
  const me = state.meId!;
  patchCircle(circleId, (c) => ({
    ...c,
    members: c.members.map((m) => {
      if (m.id !== me || !m.boughtAt) return m;
      if (!shipped) return { ...m, shippedAt: undefined, courier: undefined, trackingId: undefined, proofAt: undefined };
      return { ...m, shippedAt: m.shippedAt ?? now(), courier: details?.courier, trackingId: details?.trackingId };
    }),
  }));
  if (!shipped) dropProof(circleId, me);
}

function dropProof(circleId: CircleId, giverId: UserId) {
  set((s) => {
    const proofs = { ...s.proofs };
    delete proofs[k(circleId, giverId)];
    return { proofs };
  });
}

export async function saveProof(circleId: string, photo: Photo | null) {
  if (LIVE) return live.saveProof(circleId, photo);
  const me = state.meId!;
  const mine = state.circles.find((c) => c.id === circleId)?.members.find((m) => m.id === me);
  if (!mine?.shippedAt) throw new Error('not_shipped');
  patchCircle(circleId, (c) => ({
    ...c,
    members: c.members.map((m) => (m.id === me ? { ...m, proofAt: photo ? now() : undefined } : m)),
  }));
  if (!photo) return dropProof(circleId, me);
  set((s) => ({ proofs: { ...s.proofs, [k(circleId, me)]: `data:${photo.type};base64,${photo.image}` } }));
}

export async function loadProof(circleId: string, giverId: string): Promise<string> {
  if (LIVE) return live.loadProof(circleId, giverId);
  const found = state.proofs[k(circleId, giverId)];
  if (!found) throw new Error('not_shipped');
  return found;
}

export async function loadShipments(circleId: string): Promise<ShipmentView[]> {
  if (LIVE) return live.loadShipments(circleId);
  const c = state.circles.find((x) => x.id === circleId);
  if (!c) return [];
  const me = state.meId!;
  const open = isRevealOpen(c);
  const toWhom = (giver: UserId) => state.sealed[circleId]?.[giver]?.recipientId;
  return activeMembers(c)
    .filter((m) => m.shippedAt)
    .filter((m) => m.id === me || (open && (c.organizerId === me || toWhom(m.id) === me)))
    .map((m) => ({
      giverId: m.id,
      recipientId: open ? toWhom(m.id) : undefined,
      shippedAt: m.shippedAt!,
      courier: m.courier,
      trackingId: m.trackingId,
      proofAt: m.proofAt,
    }));
}

export async function remindShippers(circleId: string): Promise<number> {
  if (LIVE) return live.remindShippers(circleId);
  const c = state.circles.find((x) => x.id === circleId)!;
  const waiting = activeMembers(c).filter((m) => !m.shippedAt);
  set((s) => ({
    notices: [
      ...waiting.map((m) =>
        notice(m.id, circleId, 'ship-reminder', `${c.name}: your gift isn’t marked as posted yet. Send it soon so it arrives before reveal night.`),
      ),
      ...s.notices,
    ],
  }));
  return waiting.length;
}

/** I have my gift. This is about the gift I received, so it never says who sent it. */
export async function markReceived(circleId: string, received: boolean) {
  if (LIVE) return live.markReceived(circleId, received);
  const me = state.meId!;
  patchCircle(circleId, (c) => ({
    ...c,
    members: c.members.map((m) => (m.id === me ? { ...m, receivedAt: received ? now() : undefined } : m)),
  }));
}

// ---------- dropout and Ripple Heal ----------

export async function leaveCircle(circleId: string) {
  if (LIVE) return live.leaveCircle(circleId);
  const me = state.meId!;
  const c = state.circles.find((x) => x.id === circleId)!;
  const name = c.members.find((m) => m.id === me)?.name ?? 'Someone';
  if (c.status !== 'drawn') {
    patchCircle(circleId, (x) => ({ ...x, members: x.members.filter((m) => m.id !== me) }));
    return;
  }
  if (isLeaving(state, circleId, me)) return;
  // One repair at a time: a second dropout waits in line instead of replacing the first.
  if (state.pending[circleId]) {
    set((s) => ({
      queue: { ...s.queue, [circleId]: [...(s.queue[circleId] ?? []), { userId: me, at: now() }] },
      notices: [
        notice(c.organizerId, circleId, 'dropout', `${firstName(name)} can't make it either. You'll repair this one next.`),
        ...s.notices,
      ],
    }));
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

/** True while this person has asked to drop out and the repair hasn't happened yet. */
export function isLeaving(s: State, circleId: string, userId: string): boolean {
  return s.pending[circleId]?.userId === userId || (s.queue[circleId] ?? []).some((q) => q.userId === userId);
}

/** The real API has no undo for leaving yet, so only the demo offers it. */
export const canUndoLeave = !LIVE;

/** Take back "I can't make it" before the organizer repairs the draw. */
export function cancelLeave(circleId: string) {
  const me = state.meId!;
  const c = state.circles.find((x) => x.id === circleId);
  if (!c || !isLeaving(state, circleId, me)) return;
  const name = c.members.find((m) => m.id === me)?.name ?? 'Someone';
  set((s) => {
    const rest = (s.queue[circleId] ?? []).filter((q) => q.userId !== me);
    const wasCurrent = s.pending[circleId]?.userId === me;
    return {
      pending: { ...s.pending, [circleId]: wasCurrent ? rest[0] : s.pending[circleId] },
      queue: { ...s.queue, [circleId]: wasCurrent ? rest.slice(1) : rest },
      notices: [notice(c.organizerId, circleId, 'joined', `${firstName(name)} can make it after all. No repair needed.`), ...s.notices],
    };
  });
}

export async function previewHeal(circleId: string, mode: HealMode): Promise<HealPlan | null> {
  if (LIVE) return live.previewHeal(circleId, mode);
  const c = state.circles.find((x) => x.id === circleId);
  const p = state.pending[circleId];
  const sealed = state.sealed[circleId];
  if (!c || !p || !sealed) return null;
  const assign = Object.fromEntries(
    activeMembers(c).filter((m) => sealed[m.id]).map((m) => [m.id, sealed[m.id].recipientId]),
  );
  const bought = new Set(c.members.filter((m) => m.boughtAt).map((m) => m.id));
  // People waiting to drop out next shouldn't be used as decoys.
  const waiting = new Set((state.queue[circleId] ?? []).map((q) => q.userId));
  return planHeal(assign, p.userId, mode, allowedFor(c, state.vetoes), c.noSwaps, bought, waiting);
}

export async function confirmHeal(circleId: string, plan: HealPlan) {
  if (LIVE) return live.confirmHeal(circleId, plan);
  const c = state.circles.find((x) => x.id === circleId)!;
  const p = state.pending[circleId]!;
  const prevSealed = state.sealed[circleId];
  const version = (state.receipts[circleId]?.length ?? 0) + 1;
  const sealed: Record<UserId, SealedRow> = {};
  for (const [g, r] of Object.entries(plan.next)) {
    sealed[g] = plan.changed.includes(g) ? { recipientId: r, salt: saltHex(), version } : prevSealed[g];
  }
  const lostRecipient = Object.keys(prevSealed).find((g) => prevSealed[g].recipientId === p.userId);
  const left = {
    ...c,
    members: c.members.map((m) =>
      m.id === p.userId
        ? { ...m, leftAt: now() }
        : plan.changed.includes(m.id)
          ? { ...m, boughtAt: undefined, shippedAt: undefined, courier: undefined, trackingId: undefined, proofAt: undefined }
          : m,
    ),
  };
  const prev = state.receipts[circleId]?.[state.receipts[circleId].length - 1];
  const receipt = await buildReceipt(c.id, pairingsOf(left, sealed), version, prev);

  patchCircle(circleId, () => ({ ...left, healMode: plan.requested }));
  set((s) => ({
    sealed: { ...s.sealed, [circleId]: sealed },
    receipts: { ...s.receipts, [circleId]: [...(s.receipts[circleId] ?? []), { ...receipt, createdAt: now() }] },
    // The next person in line (if any) becomes the repair to do.
    pending: { ...s.pending, [circleId]: (s.queue[circleId] ?? [])[0] },
    queue: { ...s.queue, [circleId]: (s.queue[circleId] ?? []).slice(1) },
    opened: Object.fromEntries(
      Object.entries(s.opened).filter(([key]) => !plan.changed.some((g) => key === k(circleId, g))),
    ),
    notices: [
      ...plan.changed.map((g) =>
        notice(
          g,
          circleId,
          'recipient-changed',
          g === lostRecipient && c.members.find((m) => m.id === g)?.boughtAt
            ? `Your recipient in ${c.name} dropped out after you’d bought their gift. Keep it, or pass it on. Your new person is in your envelope.`
            : `Your recipient in ${c.name} has changed. Open your envelope again.`,
        ),
      ),
      ...s.notices,
    ],
  }));
}

// ---------- reveal ----------

export function isRevealOpen(c: Circle, s: State = state): boolean {
  if (LIVE) return !!s.revealOpen[c.id];
  return c.status === 'drawn' && (todayIso() >= c.revealDate || !!s.forceReveal[c.id]);
}

export interface RevealData {
  pairings: Pairing[];
  result: VerifyOutput;
}

export async function revealCircle(circleId: string): Promise<RevealData | null> {
  if (LIVE) return live.revealCircle(circleId);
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
  if (LIVE) void live.markNoticesRead(ids);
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
