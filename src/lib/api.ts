// Thin, typed wrapper over the AppSync API. Shapes come from shared/api.ts,
// which the Lambda functions return. Every custom operation answers with JSON
// text; a refusal arrives as a code in errors[0].message.
import { generateClient } from 'aws-amplify/api';
import {
  autoSignIn,
  confirmSignIn,
  confirmSignUp,
  getCurrentUser,
  signIn as amplifySignIn,
  signOut as amplifySignOut,
  signUp,
} from 'aws-amplify/auth';
import type {
  BoughtLock,
  CircleRules,
  CreatedCircle,
  HealMeter,
  JoinedCircle,
  LeftCircle,
  Lobby,
  OpenedEnvelope,
  ProofType,
  ReceivedLock,
  RefusalCode,
  Reveal,
  SantaView,
  SavedProof,
  SavedVetoes,
  SentReminders,
  ShipmentProof,
  Shipments,
  ShippedLock,
  StartedDraw,
  StartedHeal,
  WishlistItem,
} from '../../shared/api';
import type { BlockedPair, HealMode } from '../../shared/types';

export class ApiError extends Error {
  constructor(public code: RefusalCode | 'network') {
    super(code);
    this.name = 'ApiError';
  }
}

// The schema's generated types aren't needed here (every call is a plain GraphQL
// document with our own types), and they overflow the type checker's depth limit.
interface Gql {
  graphql(options: { query: string; variables?: Record<string, unknown> }): Promise<unknown>;
}
let client: Gql | null = null;
const api = () => (client ??= generateClient() as unknown as Gql);

interface GqlResult {
  data?: Record<string, unknown> | null;
  errors?: { message?: string }[];
}

async function gql(query: string, variables: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
  let res: GqlResult;
  try {
    res = (await api().graphql({ query, variables })) as GqlResult;
  } catch (e) {
    // Amplify throws the whole result when the response carries errors.
    const errs = (e as GqlResult)?.errors;
    if (errs?.length) throw new ApiError(toCode(errs[0].message));
    throw new ApiError('network');
  }
  if (res.errors?.length) throw new ApiError(toCode(res.errors[0].message));
  return res.data ?? {};
}

const KNOWN = new Set<string>([
  'already_drawn', 'circle_closed', 'circle_full', 'circle_not_found', 'draw_in_progress',
  'envelope_changed', 'invalid_budget', 'invalid_city', 'invalid_currency', 'invalid_heal_mode',
  'invalid_name', 'invalid_reveal_date', 'invalid_rules', 'invalid_time_zone', 'invalid_vetoes',
  'invalid_courier', 'invalid_proof', 'invalid_tracking',
  'invite_invalid', 'needs_full_redraw', 'no_valid_heal', 'not_bought', 'not_drawn_yet', 'not_leaving',
  'not_shipped', 'not_signed_in', 'not_taking_part', 'organizer_only', 'repair_in_progress',
  'something_went_wrong', 'stale_run', 'too_early', 'too_few_members', 'unknown_operation',
]);

function toCode(message: string | undefined): RefusalCode {
  const m = (message ?? '').trim();
  return (KNOWN.has(m) ? m : 'something_went_wrong') as RefusalCode;
}

/** AWSJSON comes back as text, sometimes encoded twice. */
function parse<T>(value: unknown): T {
  let v = value;
  for (let i = 0; i < 2 && typeof v === 'string'; i++) v = JSON.parse(v);
  return v as T;
}

async function op<T>(field: string, query: string, variables: Record<string, unknown>): Promise<T> {
  const data = await gql(query, variables);
  return parse<T>(data[field]);
}

// ---------- custom operations ----------

export const createCircle = (v: {
  name: string;
  budgetMin: number | null;
  budgetMax: number | null;
  currency: string;
  revealDate: string;
  revealTz: string;
}) =>
  op<CreatedCircle>(
    'createCircle',
    `mutation ($name: String!, $budgetMin: Int, $budgetMax: Int, $currency: String!, $revealDate: AWSDate!, $revealTz: String!) {
      createCircle(name: $name, budgetMin: $budgetMin, budgetMax: $budgetMax, currency: $currency, revealDate: $revealDate, revealTz: $revealTz)
    }`,
    v,
  );

export const joinCircle = (v: { circleId: string; token: string; name: string; city: string }) =>
  op<JoinedCircle>(
    'joinCircle',
    `mutation ($circleId: ID!, $token: String!, $name: String!, $city: String!) {
      joinCircle(circleId: $circleId, token: $token, name: $name, city: $city)
    }`,
    v,
  );

export const leaveCircle = (circleId: string) =>
  op<LeftCircle>('leaveCircle', `mutation ($circleId: ID!) { leaveCircle(circleId: $circleId) }`, { circleId });

export const setBought = (circleId: string, bought: boolean, version: number | null) =>
  op<BoughtLock>(
    'setBought',
    `mutation ($circleId: ID!, $bought: Boolean!, $version: Int) { setBought(circleId: $circleId, bought: $bought, version: $version) }`,
    { circleId, bought, version },
  );

export const setRules = (circleId: string, rules: Partial<{ pairs: BlockedPair[]; noSwaps: boolean; healMode: HealMode }>) =>
  op<CircleRules>(
    'setRules',
    `mutation ($circleId: ID!, $rules: AWSJSON!) { setRules(circleId: $circleId, rules: $rules) }`,
    { circleId, rules: JSON.stringify(rules) },
  );

export const lobby = (circleId: string) =>
  op<Lobby>('lobby', `query ($circleId: ID!) { lobby(circleId: $circleId) }`, { circleId });

/** Leave out vetoedIds to read your own. */
export const setVetoes = (circleId: string, vetoedIds?: string[]) =>
  op<SavedVetoes>(
    'setVetoes',
    `mutation ($circleId: ID!, $vetoedIds: [String]) { setVetoes(circleId: $circleId, vetoedIds: $vetoedIds) }`,
    { circleId, vetoedIds: vetoedIds ?? null },
  );

export const startDraw = (circleId: string) =>
  op<StartedDraw>('startDraw', `mutation ($circleId: ID!) { startDraw(circleId: $circleId) }`, { circleId });

export const openEnvelope = (circleId: string) =>
  op<OpenedEnvelope>('openEnvelope', `query ($circleId: ID!) { openEnvelope(circleId: $circleId) }`, { circleId });

export const santaView = (circleId: string) =>
  op<SantaView>('santaView', `query ($circleId: ID!) { santaView(circleId: $circleId) }`, { circleId });

export const previewHeal = (circleId: string, leavingId: string, mode?: HealMode) =>
  op<HealMeter>(
    'previewHeal',
    `query ($circleId: ID!, $leavingId: String!, $mode: String) { previewHeal(circleId: $circleId, leavingId: $leavingId, mode: $mode) }`,
    { circleId, leavingId, mode: mode ?? null },
  );

export const confirmHeal = (circleId: string, leavingId: string, mode?: HealMode) =>
  op<StartedHeal>(
    'confirmHeal',
    `mutation ($circleId: ID!, $leavingId: String!, $mode: String) { confirmHeal(circleId: $circleId, leavingId: $leavingId, mode: $mode) }`,
    { circleId, leavingId, mode: mode ?? null },
  );

export const revealPairings = (circleId: string) =>
  op<Reveal>('revealPairings', `query ($circleId: ID!) { revealPairings(circleId: $circleId) }`, { circleId });

export const setShipped = (
  circleId: string,
  shipped: boolean,
  details: { courier?: string; trackingId?: string },
  version: number | null,
) =>
  op<ShippedLock>(
    'setShipped',
    `mutation ($circleId: ID!, $shipped: Boolean!, $courier: String, $trackingId: String, $version: Int) {
      setShipped(circleId: $circleId, shipped: $shipped, courier: $courier, trackingId: $trackingId, version: $version)
    }`,
    { circleId, shipped, courier: details.courier ?? null, trackingId: details.trackingId ?? null, version },
  );

export const saveProof = (circleId: string, photo: { image: string; type: ProofType } | null, version: number | null) =>
  op<SavedProof>(
    'saveProof',
    `mutation ($circleId: ID!, $image: String, $type: String, $version: Int) {
      saveProof(circleId: $circleId, image: $image, type: $type, version: $version)
    }`,
    { circleId, image: photo?.image ?? null, type: photo?.type ?? null, version },
  );

export const setReceived = (circleId: string, received: boolean) =>
  op<ReceivedLock>(
    'setReceived',
    `mutation ($circleId: ID!, $received: Boolean!) { setReceived(circleId: $circleId, received: $received) }`,
    { circleId, received },
  );

export const remindShippers = (circleId: string) =>
  op<SentReminders>('remindShippers', `mutation ($circleId: ID!) { remindShippers(circleId: $circleId) }`, { circleId });

export const shipments = (circleId: string) =>
  op<Shipments>('shipments', `query ($circleId: ID!) { shipments(circleId: $circleId) }`, { circleId });

export const shipmentProof = (circleId: string, giverId: string) =>
  op<ShipmentProof>(
    'shipmentProof',
    `query ($circleId: ID!, $giverId: String!) { shipmentProof(circleId: $circleId, giverId: $giverId) }`,
    { circleId, giverId },
  );

// ---------- models read and written directly ----------

/** Ids of every circle the signed-in person is a member of. */
export async function myCircleIds(): Promise<string[]> {
  const ids: string[] = [];
  let nextToken: string | null = null;
  do {
    const data = await gql(
      `query ($nextToken: String) { listCircles(limit: 100, nextToken: $nextToken) { items { id } nextToken } }`,
      { nextToken },
    );
    const page = data.listCircles as { items: { id: string }[]; nextToken: string | null };
    ids.push(...page.items.map((i) => i.id));
    nextToken = page.nextToken;
  } while (nextToken);
  return ids;
}

export interface WishlistRecord {
  items: WishlistItem[];
  neverBuy: string[];
}

export async function getWishlist(circleId: string, owner: string): Promise<WishlistRecord | null> {
  const data = await gql(
    `query ($circleId: ID!, $owner: String!) { getWishlist(circleId: $circleId, owner: $owner) { items neverBuy } }`,
    { circleId, owner },
  );
  const row = data.getWishlist as { items: unknown; neverBuy: (string | null)[] | null } | null;
  if (!row) return null;
  return {
    items: parse<WishlistItem[] | null>(row.items) ?? [],
    neverBuy: (row.neverBuy ?? []).filter((x): x is string => !!x),
  };
}

export async function putWishlist(
  circleId: string,
  owner: string,
  w: WishlistRecord,
  expiresAt: number,
  exists: boolean,
) {
  const input = { circleId, owner, items: JSON.stringify(w.items), neverBuy: w.neverBuy, expiresAt };
  const name = exists ? 'updateWishlist' : 'createWishlist';
  const type = exists ? 'UpdateWishlistInput' : 'CreateWishlistInput';
  await gql(`mutation ($input: ${type}!) { ${name}(input: $input) { circleId } }`, { input });
}

export interface NoticeRecord {
  id: string;
  circleId: string;
  kind: string;
  body: string;
  read: boolean | null;
  createdAt: string;
}

/** A page can come back empty while more remain, so follow nextToken to the end. */
export async function myNotices(): Promise<NoticeRecord[]> {
  const all: NoticeRecord[] = [];
  let nextToken: string | null = null;
  do {
    const data = await gql(
      `query ($nextToken: String) { listNotices(limit: 100, nextToken: $nextToken) { items { id circleId kind body read createdAt } nextToken } }`,
      { nextToken },
    );
    const page = data.listNotices as { items: NoticeRecord[]; nextToken: string | null };
    all.push(...page.items);
    nextToken = page.nextToken;
  } while (nextToken);
  return all;
}

export async function markNoticeRead(id: string) {
  await gql(`mutation ($input: UpdateNoticeInput!) { updateNotice(input: $input) { id } }`, { input: { id, read: true } });
}

// ---------- auth: email one-time code ----------

export type SignInStep = 'sign-in' | 'sign-up' | 'done';

/** Sends a code. New emails get an account first, so one screen covers both. */
export async function startSignIn(email: string): Promise<SignInStep> {
  try {
    const r = await amplifySignIn({
      username: email,
      options: { authFlowType: 'USER_AUTH', preferredChallenge: 'EMAIL_OTP' },
    });
    return r.isSignedIn ? 'done' : 'sign-in';
  } catch (e) {
    const name = (e as Error).name;
    if (name === 'UserAlreadyAuthenticatedException') return 'done';
    if (name !== 'UserNotFoundException') throw e;
    await signUp({
      username: email,
      options: { userAttributes: { email }, autoSignIn: { authFlowType: 'USER_AUTH' } },
    });
    return 'sign-up';
  }
}

export async function finishSignIn(step: SignInStep, email: string, code: string) {
  if (step === 'sign-up') {
    await confirmSignUp({ username: email, confirmationCode: code });
    await autoSignIn();
  } else if (step === 'sign-in') {
    const r = await confirmSignIn({ challengeResponse: code });
    if (!r.isSignedIn) throw new Error('CodeMismatchException');
  }
}

export async function currentUser(): Promise<{ id: string; email: string } | null> {
  try {
    const u = await getCurrentUser();
    return { id: u.userId, email: u.signInDetails?.loginId ?? u.username };
  } catch {
    return null;
  }
}

export const signOut = () => amplifySignOut();

// ---------- words for people ----------

const COPY: Partial<Record<ApiError['code'], string>> = {
  network: 'Couldn’t reach the server. Check your connection and try again.',
  already_drawn: 'Names were already drawn for this circle.',
  circle_closed: 'This circle is locked now, so that can’t change.',
  circle_full: 'This circle is full. Circles hold up to 40 people.',
  circle_not_found: 'We can’t find that circle, or you’re not in it.',
  draw_in_progress: 'The draw is running right now. Try again in a moment.',
  envelope_changed: 'Your envelope was resealed with a new person. Open it again first.',
  invalid_budget: 'Check the budget amounts.',
  invalid_city: 'Add your city.',
  invalid_currency: 'Pick a currency.',
  invalid_name: 'Add a name.',
  invalid_reveal_date: 'Pick a reveal date between tomorrow and a year from now.',
  invalid_rules: 'One of those people has left. Refresh and try again.',
  invalid_vetoes: 'You can veto up to two people in the circle.',
  invalid_courier: 'Choose how the gift is travelling.',
  invalid_proof: 'That photo didn’t work. Try a JPG or PNG under 250 KB.',
  invalid_tracking: 'Check the tracking number. Use letters, numbers and dashes only.',
  not_bought: 'Tick “I’ve bought it” first.',
  not_shipped: 'Tick “I’ve shipped it” first.',
  invite_invalid: 'This invite link isn’t right. Ask the organizer to share it again.',
  no_valid_heal: 'No repair works with the current rules.',
  needs_full_redraw: 'Only a full redraw works now. Check the options again.',
  not_drawn_yet: 'Names haven’t been drawn yet.',
  not_taking_part: 'You’re not taking part in this draw.',
  organizer_only: 'Only the organizer can do that.',
  repair_in_progress: 'A repair is running. Give it a moment.',
  too_early: 'Reveal night hasn’t started yet.',
  too_few_members: 'A draw needs at least 3 people.',
};

export function explain(e: unknown): string {
  if (e instanceof ApiError) return COPY[e.code] ?? 'Something went wrong on our side. Try again.';
  const name = (e as Error)?.name;
  if (name === 'CodeMismatchException' || name === 'NotAuthorizedException')
    return 'That code isn’t right, or it has expired. Try again or send a new one.';
  if (name === 'LimitExceededException' || name === 'TooManyRequestsException')
    return 'Too many tries. Wait a minute, then try again.';
  return 'Something went wrong. Try again.';
}
