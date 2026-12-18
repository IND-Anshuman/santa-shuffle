// The real backend behind the store's actions. Each call goes to the API, then
// writes what the server said into the store, which screens already read.
//
// The phone only ever learns its own recipient (from santaView); everyone
// else's pairing stays sealed until revealPairings on reveal night.
import * as api from './api';
import { ApiError } from './api';
import { getState, patchState as set, type JoinError, type NewCircleInput, type RevealData } from './store';
import { expiryOf } from '../../shared/calendar';
import { isCommitted, verifyReveal } from '../../shared/receipt';
import type { Lobby, SantaView, WishlistItem } from '../../shared/api';
import type { HealPlan } from './draw';
import type { CheckResult } from './receipt';
import { uid } from './rng';
import type { Shipment } from './shipping';
import type { Circle, HealMode, Member, Notice, NoticeKind, PairRule, RuleLabel, Wishlist } from './types';

const k = (circleId: string, userId: string) => `${circleId}:${userId}`;
const ruleIdOf = (a: string, b: string) => [a, b].sort().join('|');
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DAY_MS = 86_400_000;
const POLL_MS = 1500;
const GIVE_UP_MS = 120_000;

const me = () => getState().meId!;
const circleOf = (id: string) => getState().circles.find((c) => c.id === id);

// ---------- session ----------

export async function boot() {
  const u = await api.currentUser();
  set({ ready: true, meId: u?.id ?? null, users: u ? [{ id: u.id, email: u.email }] : [] });
  if (u) void refreshAll();
}

export async function signOut() {
  await api.signOut().catch(() => {});
  set({
    meId: null, users: [], circles: [], notices: [], sealed: {}, wishlists: {}, vetoes: {}, receipts: {},
    pending: {}, queue: {}, synced: {}, mineLoaded: {}, wishlistSaved: {}, revealOpen: {}, trouble: {}, stalled: {},
    listed: false,
  });
}

// ---------- reading ----------

let everything: Promise<void> | null = null;

/** Every circle I'm in, plus my notices. */
export function refreshAll(): Promise<void> {
  everything ??= (async () => {
    try {
      const s = getState();
      const listed = await api.myCircleIds().catch(() => [] as string[]);
      const ids = new Set([...listed, ...Object.keys(s.invites), ...s.circles.map((c) => c.id)]);
      await Promise.all([...ids].map((id) => refreshCircle(id).catch(() => {})));
      await refreshNotices().catch(() => {});
    } finally {
      set({ listed: true });
      everything = null;
    }
  })();
  return everything;
}

/** Re-read one circle. Deep also reads my wishlist, vetoes and envelope. */
export async function refreshCircle(id: string, deep = false) {
  if (!getState().synced[id]) set((s) => ({ synced: { ...s.synced, [id]: 'loading' } }));
  let lobby: Lobby;
  try {
    lobby = await api.lobby(id);
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'circle_not_found' || e.code === 'not_taking_part')) {
      set((s) => ({ synced: { ...s.synced, [id]: 'missing' }, circles: s.circles.filter((c) => c.id !== id) }));
      return;
    }
    if (getState().synced[id] === 'loading') set((s) => ({ synced: { ...s.synced, [id]: 'missing' } }));
    throw e;
  }
  applyLobby(lobby);
  if (deep) await deepen(id);
}

function daysBetween(from: string, to: string) {
  return Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS));
}

function localShip(circleId: string, bought: boolean): Pick<Member, 'shippedAt' | 'courier' | 'trackingId' | 'receivedAt'> {
  const mine = shipMap()[`${circleId}:${getState().meId}`] ?? {};
  return bought
    ? { shippedAt: mine.shippedAt, courier: mine.courier, trackingId: mine.trackingId, receivedAt: mine.receivedAt }
    : { receivedAt: mine.receivedAt };
}

export function applyLobby(l: Lobby) {
  const id = l.circle.id;
  const s = getState();
  const prev = s.circles.find((c) => c.id === id);
  const members: Member[] = l.members.map((m) => {
    const old = prev?.members.find((x) => x.id === m.id);
    const bought = m.id === s.meId && l.me.bought;
    return {
      id: m.id,
      name: m.name,
      city: m.city,
      joinedAt: old?.joinedAt ?? '',
      boughtAt: bought ? (old?.boughtAt ?? new Date().toISOString()) : undefined,
      ...(m.id === s.meId ? localShip(id, bought) : {}),
    };
  });
  const rules: PairRule[] = l.rules.map(({ a, b }) => {
    const rid = ruleIdOf(a, b);
    return { id: rid, a, b, label: s.ruleLabels[`${id}:${rid}`] };
  });
  const circle: Circle = {
    id,
    name: l.circle.name,
    budgetMin: l.circle.budgetMin ?? 0,
    budgetMax: l.circle.budgetMax ?? 0,
    currency: l.circle.currency,
    revealDate: l.circle.revealDate,
    shipByDays: daysBetween(l.circle.shipBy, l.circle.revealDate),
    status: l.circle.status === 'revealed' ? 'drawn' : l.circle.status,
    noSwaps: l.circle.noSwaps,
    healMode: l.circle.healMode,
    organizerId: l.circle.organizerId,
    members,
    rules,
    inviteToken: s.invites[id] ?? '',
    createdAt: prev?.createdAt ?? new Date().toISOString(),
  };

  // Dropouts waiting for a repair: the one being repaired first, the rest in line.
  // Organizers see everyone's flag; others only their own.
  const leavers = l.members.filter((m) => m.leaving).map((m) => m.id);
  const order = l.repairing ? [l.repairing, ...leavers.filter((x) => x !== l.repairing)] : leavers;
  const [first, ...rest] = order.map((userId) => ({ userId, at: '' }));

  set((st) => ({
    circles: prev ? st.circles.map((c) => (c.id === id ? circle : c)) : [circle, ...st.circles],
    pending: { ...st.pending, [id]: first },
    queue: { ...st.queue, [id]: rest },
    revealOpen: { ...st.revealOpen, [id]: l.revealOpen },
    trouble: { ...st.trouble, [id]: l.trouble },
    stalled: { ...st.stalled, [id]: l.stalled },
    synced: { ...st.synced, [id]: l.me.takingPart ? 'ok' : 'missing' },
  }));
}

async function deepen(id: string) {
  const s = getState();
  const c = circleOf(id);
  if (!c || !c.members.some((m) => m.id === s.meId)) return;
  const jobs: Promise<unknown>[] = [];
  if (!s.mineLoaded[id]) jobs.push(loadMine(id));
  if (c.status === 'drawn') jobs.push(loadSanta(id));
  await Promise.all(jobs.map((j) => j.catch(() => {})));
}

const toItems = (items: WishlistItem[]): Wishlist['items'] =>
  items.map((it) => ({ id: uid('w'), title: it.title, link: it.link, note: it.note }));

async function loadMine(id: string) {
  const owner = me();
  const [w, v] = await Promise.all([
    api.getWishlist(id, owner),
    api.setVetoes(id).catch(() => ({ vetoedIds: [] as string[] })),
  ]);
  set((s) => ({
    wishlists: w ? { ...s.wishlists, [k(id, owner)]: { items: toItems(w.items), neverBuy: w.neverBuy } } : s.wishlists,
    vetoes: { ...s.vetoes, [k(id, owner)]: v.vetoedIds },
    wishlistSaved: { ...s.wishlistSaved, [id]: !!w },
    mineLoaded: { ...s.mineLoaded, [id]: true },
  }));
}

/** My recipient, their wishlist, and whether my envelope was resealed since I opened it. */
async function loadSanta(id: string): Promise<SantaView> {
  const v = await api.santaView(id);
  const mine = me();
  const key = k(id, mine);
  set((s) => {
    const resealed = s.opened[key] && (s.seen[key] ?? v.version) < v.version;
    return {
      sealed: { ...s.sealed, [id]: { [mine]: { recipientId: v.recipient.id, salt: '', version: v.version } } },
      wishlists: {
        ...s.wishlists,
        [k(id, v.recipient.id)]: { items: toItems(v.wishlist.items), neverBuy: v.wishlist.neverBuy },
      },
      opened: resealed ? { ...s.opened, [key]: false } : s.opened,
      circles: s.circles.map((c) =>
        c.id !== id
          ? c
          : {
              ...c,
              members: c.members.map((m) =>
                m.id === mine ? { ...m, boughtAt: v.bought ? (m.boughtAt ?? new Date().toISOString()) : undefined } : m,
              ),
            },
      ),
    };
  });
  return v;
}

const KINDS: Record<string, NoticeKind> = {
  envelope_ready: 'envelope-ready',
  recipient_changed: 'recipient-changed',
  draw_failed: 'draw-failed',
  draw_interrupted: 'draw-failed',
  veto_prompt: 'veto-relax',
  member_leaving: 'dropout',
  heal_interrupted: 'dropout',
};

export async function refreshNotices() {
  const list = await api.myNotices();
  const s = getState();
  const known = new Set(s.notices.map((n) => n.id));
  const mine = me();
  const notices: Notice[] = list
    .map((n) => {
      const name = s.circles.find((c) => c.id === n.circleId)?.name;
      return {
        id: n.id,
        userId: mine,
        circleId: n.circleId,
        kind: KINDS[n.kind] ?? 'envelope-ready',
        text: name ? `${name}: ${n.body}` : n.body,
        createdAt: n.createdAt,
        read: !!n.read,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  set({ notices });
  // A repair resealed my envelope: fetch the new name so the cache isn't stale.
  const resealed = new Set(
    notices.filter((n) => !known.has(n.id) && n.kind === 'recipient-changed').map((n) => n.circleId),
  );
  if (known.size) for (const id of resealed) void loadSanta(id).catch(() => {});
}

export async function markNoticesRead(ids: string[]) {
  await Promise.all(ids.map((id) => api.markNoticeRead(id).catch(() => {})));
}

// ---------- circles ----------

export async function createCircle(input: NewCircleInput): Promise<Circle> {
  const revealTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const { circleId, inviteToken } = await api.createCircle({
    name: input.name.trim(),
    budgetMin: input.budgetMin,
    budgetMax: input.budgetMax,
    currency: input.currency,
    revealDate: input.revealDate,
    revealTz,
  });
  set((s) => ({ invites: { ...s.invites, [circleId]: inviteToken } }));
  // Creating doesn't make you a member; the organizer joins like anyone else.
  await api.joinCircle({ circleId, token: inviteToken, name: input.myName.trim(), city: input.myCity.trim() });
  if (!input.noSwaps) await api.setRules(circleId, { noSwaps: false });
  await refreshCircle(circleId, true);
  return circleOf(circleId)!;
}

const JOIN_ERRORS: Partial<Record<ApiError['code'], JoinError>> = {
  invite_invalid: 'bad-link',
  circle_not_found: 'not-found',
  circle_closed: 'closed',
  circle_full: 'full',
};

export async function joinCircle(id: string, token: string, name: string, city: string): Promise<JoinError | null> {
  try {
    await api.joinCircle({ circleId: id, token, name: name.trim(), city: city.trim() });
  } catch (e) {
    const mapped = e instanceof ApiError ? JOIN_ERRORS[e.code] : undefined;
    if (mapped) return mapped;
    throw e;
  }
  await refreshCircle(id, true);
  return null;
}

export async function saveWishlist(id: string, w: Wishlist) {
  const owner = me();
  const c = circleOf(id);
  if (!c) return;
  const record = {
    items: w.items.map(({ title, link, note }) => ({ title, ...(link ? { link } : {}), ...(note ? { note } : {}) })),
    neverBuy: w.neverBuy,
  };
  const exists = !!getState().wishlistSaved[id];
  try {
    await api.putWishlist(id, owner, record, expiryOf(c.revealDate), exists);
  } catch {
    // Saved from another phone since we last looked, or deleted: try the other way once.
    await api.putWishlist(id, owner, record, expiryOf(c.revealDate), !exists);
  }
  set((s) => ({
    wishlists: { ...s.wishlists, [k(id, owner)]: w },
    wishlistSaved: { ...s.wishlistSaved, [id]: true },
  }));
}

export async function setVetoes(id: string, ids: string[]) {
  const saved = await api.setVetoes(id, ids);
  set((s) => ({ vetoes: { ...s.vetoes, [k(id, me())]: saved.vetoedIds } }));
}

export async function addRule(id: string, a: string, b: string, label: RuleLabel) {
  const c = circleOf(id);
  if (!c) return;
  set((s) => ({ ruleLabels: { ...s.ruleLabels, [`${id}:${ruleIdOf(a, b)}`]: label } }));
  await api.setRules(id, { pairs: [...c.rules.map(({ a, b }) => ({ a, b })), { a, b }] });
  await refreshCircle(id);
}

export async function removeRule(id: string, ruleId: string) {
  const c = circleOf(id);
  if (!c) return;
  await api.setRules(id, { pairs: c.rules.filter((r) => r.id !== ruleId).map(({ a, b }) => ({ a, b })) });
  await refreshCircle(id);
}

export async function setNoSwaps(id: string, noSwaps: boolean) {
  await api.setRules(id, { noSwaps });
  await refreshCircle(id);
}

// ---------- the draw ----------

export async function startDraw(id: string) {
  const step = (n: number) => set((s) => ({ drawStep: { ...s.drawStep, [id]: n } }));
  set((s) => ({ circles: s.circles.map((c) => (c.id === id ? { ...c, status: 'drawing' } : c)) }));
  step(0);
  try {
    await api.startDraw(id);
  } catch (e) {
    await refreshCircle(id).catch(() => {});
    throw e;
  }
  const started = Date.now();
  for (let n = 1; Date.now() - started < GIVE_UP_MS; n++) {
    await sleep(POLL_MS);
    step(Math.min(n, 3)); // the steps are a picture of the work, not a progress report
    const l = await api.lobby(id).catch(() => null);
    if (!l) continue;
    if (l.circle.status !== 'drawing') {
      applyLobby(l);
      break;
    }
    if (l.stalled) await api.startDraw(id).catch(() => {});
  }
  await deepen(id);
  void refreshNotices().catch(() => {});
}

export async function openEnvelope(id: string) {
  const key = k(id, me());
  const known = getState().sealed[id]?.[me()];
  const version = known ? known.version : (await loadSanta(id)).version;
  set((s) => ({ opened: { ...s.opened, [key]: true }, seen: { ...s.seen, [key]: version } }));
}

export async function markBought(id: string, bought: boolean) {
  const version = getState().sealed[id]?.[me()]?.version ?? null;
  try {
    await api.setBought(id, bought, version);
  } catch (e) {
    // My envelope was resealed: reload it, which shows it sealed again.
    if (e instanceof ApiError && e.code === 'envelope_changed') await loadSanta(id).catch(() => {});
    throw e;
  }
  const mine = me();
  set((s) => ({
    circles: s.circles.map((c) =>
      c.id !== id
        ? c
        : {
            ...c,
            members: c.members.map((m) =>
              m.id === mine
                ? {
                    ...m,
                    boughtAt: bought ? new Date().toISOString() : undefined,
                    ...(bought ? {} : { shippedAt: undefined, courier: undefined, trackingId: undefined }),
                  }
                : m,
            ),
          },
    ),
  }));
  if (!bought) writeShip(id, { receivedAt: readShip(id).receivedAt });
}

// The server has no shipped/received fields yet, so they live on this device only.
const SHIP_KEY = 'santa-shuffle-shipping';
interface LocalShip extends Shipment {
  shippedAt?: string;
  receivedAt?: string;
}
function shipMap(): Record<string, LocalShip> {
  try {
    return JSON.parse(localStorage.getItem(SHIP_KEY) ?? '{}') as Record<string, LocalShip>;
  } catch {
    return {};
  }
}
function readShip(circleId: string): LocalShip {
  return shipMap()[`${circleId}:${me()}`] ?? {};
}
function writeShip(circleId: string, next: LocalShip) {
  const map = shipMap();
  const key = `${circleId}:${me()}`;
  if (Object.values(next).some(Boolean)) map[key] = next;
  else delete map[key];
  try {
    localStorage.setItem(SHIP_KEY, JSON.stringify(map));
  } catch {
    /* private mode: it just won't survive a reload */
  }
}

export async function markShipped(id: string, shipped: boolean, details?: Shipment) {
  const mine = me();
  const prev = readShip(id);
  const next: LocalShip = shipped
    ? { ...prev, shippedAt: prev.shippedAt ?? new Date().toISOString(), courier: details?.courier, trackingId: details?.trackingId }
    : { receivedAt: prev.receivedAt };
  writeShip(id, next);
  set((s) => ({
    circles: s.circles.map((c) =>
      c.id !== id
        ? c
        : {
            ...c,
            members: c.members.map((m) =>
              m.id === mine && m.boughtAt
                ? { ...m, shippedAt: next.shippedAt, courier: next.courier, trackingId: next.trackingId }
                : m,
            ),
          },
    ),
  }));
}

export async function markReceived(id: string, received: boolean) {
  const mine = me();
  const next: LocalShip = { ...readShip(id), receivedAt: received ? new Date().toISOString() : undefined };
  writeShip(id, next);
  set((s) => ({
    circles: s.circles.map((c) =>
      c.id !== id ? c : { ...c, members: c.members.map((m) => (m.id === mine ? { ...m, receivedAt: next.receivedAt } : m)) },
    ),
  }));
}

export async function leaveCircle(id: string) {
  const r = await api.leaveCircle(id);
  if (r.left) {
    set((s) => ({ circles: s.circles.filter((c) => c.id !== id), synced: { ...s.synced, [id]: 'missing' } }));
    return;
  }
  await refreshCircle(id);
}

// ---------- repair ----------

export async function previewHeal(id: string, mode: HealMode): Promise<HealPlan | null> {
  const p = getState().pending[id];
  const c = circleOf(id);
  if (!p || !c) return null;
  const base = { requested: mode, next: {}, changed: [], remaining: c.members.length - 1 };
  try {
    const m = await api.previewHeal(id, p.userId, mode);
    const odds = Number(/(\d+)\s*$/.exec(m.cover)?.[1] ?? 1);
    return { ...base, mode: m.mode, possible: true, notified: m.notified, remaining: m.remaining, coverOneIn: odds, weak: m.weak };
  } catch (e) {
    if (e instanceof ApiError && e.code === 'no_valid_heal') {
      return { ...base, mode, possible: false, notified: 0, coverOneIn: 1, weak: true };
    }
    if (e instanceof ApiError && e.code === 'not_leaving') {
      await refreshCircle(id).catch(() => {});
      return null;
    }
    throw e;
  }
}

export async function confirmHeal(id: string, plan: HealPlan) {
  const p = getState().pending[id];
  if (!p) return;
  // The preview already said when only a full redraw works, so that's what was agreed to.
  const mode: HealMode = plan.mode === 'full' ? 'full' : plan.requested;
  await api.confirmHeal(id, p.userId, mode);
  const started = Date.now();
  let retries = 0;
  while (Date.now() - started < GIVE_UP_MS) {
    await sleep(POLL_MS);
    const l = await api.lobby(id).catch(() => null);
    if (!l) continue;
    if (l.repairing === null) {
      // Still listed means the repair was dropped before resealing: confirm again.
      if (l.members.some((m) => m.id === p.userId) && retries++ < 2) {
        await api.confirmHeal(id, p.userId, mode).catch(() => {});
        continue;
      }
      applyLobby(l);
      break;
    }
    if (l.stalled) await api.confirmHeal(id, p.userId, mode).catch(() => {});
  }
  await deepen(id);
  void refreshNotices().catch(() => {});
}

// ---------- reveal ----------

export async function revealCircle(id: string): Promise<RevealData | null> {
  const r = await api.revealPairings(id);
  const receipts = [...r.receipts].sort((a, b) => a.version - b.version);
  const latest = receipts.at(-1);
  const verdict = await verifyReveal(r);
  const linkOk: Record<string, boolean> = {};
  for (const p of r.pairs) linkOk[p.giver] = !!latest && !!p.recipient && (await isCommitted(id, p, latest));

  const c = verdict.checks;
  const bad = Object.values(linkOk).filter((ok) => !ok).length;
  const givers = r.pairs.length;
  const checks: CheckResult[] = [
    {
      id: 'once',
      label: 'Everyone gives once and receives once',
      ok: c.everyoneGivesOnce && c.everyoneReceivesOnce,
      detail: `${givers} givers, ${new Set(r.pairs.map((p) => p.recipient)).size} recipients`,
    },
    { id: 'self', label: 'Nobody drew themselves', ok: c.noSelfDraw, detail: c.noSelfDraw ? 'No self-pairs' : 'A self-pair was found' },
    {
      id: 'rules',
      label: 'Pair rules held',
      ok: c.publicRulesHeld,
      detail: `${r.publicRules.length} ${r.publicRules.length === 1 ? 'rule' : 'rules'} you can see, checked`,
    },
    {
      id: 'unchanged',
      label: 'Nothing changed after the draw',
      ok: c.rootMatches && bad === 0,
      detail: c.rootMatches && bad === 0 ? 'Every pairing matches its sealed commitment' : `${bad} pairing${bad === 1 ? '' : 's'} do not match the receipt`,
    },
  ];
  if (receipts.length > 1 || !c.chainLinksToPrev) {
    checks.push({
      id: 'chain',
      label: 'Repairs are on the record',
      ok: c.chainLinksToPrev,
      detail: c.chainLinksToPrev
        ? `${receipts.length - 1} repair${receipts.length > 2 ? 's' : ''} linked to the original draw`
        : 'The receipt chain is broken',
    });
  }
  checks.push({
    id: 'vetoes',
    label: 'Your private vetoes were respected',
    ok: c.ownVetoesRespected,
    detail: r.ownVetoes.length ? 'Checked on this phone only' : 'You set no vetoes',
  });

  set((s) => ({
    receipts: {
      ...s.receipts,
      [id]: receipts.map((x) => ({ ...x, prevRoot: x.prevRoot ?? undefined })),
    },
  }));
  return {
    pairings: r.pairs.map((p) => ({ giverId: p.giver, recipientId: p.recipient, salt: p.salt })),
    result: { checks, linkOk, ok: verdict.ok && bad === 0 },
  };
}
