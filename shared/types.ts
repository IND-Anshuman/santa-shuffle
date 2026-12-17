/**
 * shared/types.ts — the contracts every track imports.
 *
 * LOCKED on Thu AM (technical-plan.md "Interface contracts"). Changing a shape here
 * is a breaking change for C1 (schema), C2 (functions) and C3 (frontend) at once:
 * announce before editing.
 *
 * Rule for this whole folder: pure data + pure functions. No AWS SDK, no React,
 * no node-only APIs. Randomness is injected (see Rng).
 */

export type MemberId = string; // a uuid (Cognito sub or a per-circle member id)
export type CircleId = string;

/** Secure int in [0, maxExclusive). crypto.randomInt in Lambda; seeded PRNG in tests. */
export type Rng = (maxExclusive: number) => number;

export type CircleStatus = "open" | "drawing" | "drawn" | "failed" | "revealed";
export type HealMode = "splice" | "ripple" | "full";

/** An unordered blocked pair (public rule or veto). Blocks BOTH directions. */
export interface BlockedPair {
  a: MemberId;
  b: MemberId;
}

// ---------------------------------------------------------------------------
// Solver (shared/solver) — technical-plan.md §6
// ---------------------------------------------------------------------------

export interface SolveInput {
  members: MemberId[];
  blocked: BlockedPair[];
  noSwaps: boolean;
  rng: Rng;
}

/** giver -> recipient, total over all members. */
export type Assignment = Map<MemberId, MemberId>;

export interface SolveOk {
  ok: true;
  assignment: Assignment;
}

/** Returned when no perfect matching exists; feeds the why-not explainer (§7). */
export interface SolveFail {
  ok: false;
  /** Givers whose allowed recipients are too few (the Hall violator set S). */
  blockers: MemberId[];
}

export type SolveResult = SolveOk | SolveFail;

// ---------------------------------------------------------------------------
// Heal (shared/heal) — technical-plan.md §10
// ---------------------------------------------------------------------------

export interface HealInput {
  assignment: Assignment; // current full assignment
  leaving: MemberId; // X, the dropout
  mode: HealMode;
  blocked: BlockedPair[];
  noSwaps: boolean;
  bought: Set<MemberId>; // members who ticked "I've bought it" — never decoys
  rng: Rng;
}

export interface HealResult {
  assignment: Assignment; // new full assignment over remaining members
  changed: MemberId[]; // givers whose recipient changed (= notifiedIds)
  mode: HealMode; // mode actually used (may downgrade ripple -> splice -> full)
  weak: boolean; // true when < 6 active members remain (thin cover)
}

export interface HealPreview {
  notified: number; // k + 1
  cover: string; // e.g. "1 in 3"
  weak: boolean;
}

// ---------------------------------------------------------------------------
// Receipt (shared/receipt) — technical-plan.md §11. Runs in Node AND the browser.
// ---------------------------------------------------------------------------

/** One opened pairing, revealed on reveal night. */
export interface RevealedPair {
  giver: MemberId;
  recipient: MemberId;
  salt: string; // 32 random bytes, hex
}

/** A single published commitment = SHA-256(circleId | giverId | recipientId | salt). */
export type Commitment = string; // hex

export interface Receipt {
  version: number;
  root: Commitment;
  commitments: Commitment[];
  prevRoot: Commitment | null;
  changedCount: number;
  createdAt: string; // ISO
}

export interface VerifyResult {
  ok: boolean;
  checks: {
    rootMatches: boolean;
    everyoneGivesOnce: boolean;
    everyoneReceivesOnce: boolean;
    noSelfDraw: boolean;
    publicRulesHeld: boolean;
    ownVetoesRespected: boolean;
    chainLinksToPrev: boolean;
  };
  failedAt?: keyof VerifyResult["checks"];
}
