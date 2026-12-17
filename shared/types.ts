export type MemberId = string;
export type CircleId = string;

export type Rng = (maxExclusive: number) => number;

export type CircleStatus = "open" | "drawing" | "drawn" | "failed" | "revealed";
export type HealMode = "splice" | "ripple" | "full";

export interface BlockedPair {
  a: MemberId;
  b: MemberId;
}

export interface SolveInput {
  members: MemberId[];
  blocked: BlockedPair[];
  noSwaps: boolean;
  rng: Rng;
}

export type Assignment = Map<MemberId, MemberId>;

export interface SolveOk {
  ok: true;
  assignment: Assignment;
}

export interface SolveFail {
  ok: false;
  blockers: MemberId[];
}

export type SolveResult = SolveOk | SolveFail;

export interface Veto {
  by: MemberId;
  against: MemberId;
}

export interface DiagnoseInput {
  members: MemberId[];
  rules: BlockedPair[];
  vetoes: Veto[];
  noSwaps: boolean;
}

export interface Diagnosis {
  cause: "rules" | "swaps" | "private";
  givers: number;
  recipients: number;
  fixes: BlockedPair[];
  relax: MemberId[];
}

export interface HealInput {
  assignment: Assignment;
  leaving: MemberId;
  mode: HealMode;
  blocked: BlockedPair[];
  noSwaps: boolean;
  bought: Set<MemberId>;
  rng: Rng;
}

export interface HealResult {
  assignment: Assignment;
  changed: MemberId[];
  mode: HealMode;
  weak: boolean;
}

export interface HealPreview {
  notified: number;
  cover: string;
  weak: boolean;
  mode: HealMode;
}

export interface RevealedPair {
  giver: MemberId;
  recipient: MemberId;
  salt: string;
}

export type Commitment = string;

export interface Receipt {
  version: number;
  root: Commitment;
  commitments: Commitment[];
  prevRoot: Commitment | null;
  changedCount: number;
  createdAt: string;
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
