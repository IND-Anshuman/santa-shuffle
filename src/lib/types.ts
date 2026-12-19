export type UserId = string;
export type CircleId = string;

export type CircleStatus = 'open' | 'drawing' | 'drawn' | 'failed';
export type HealMode = 'splice' | 'ripple' | 'full';
export type RuleLabel = 'couple' | 'housemates' | 'family';

export interface User {
  id: UserId;
  email: string;
}

export interface Member {
  id: UserId;
  name: string;
  city: string;
  joinedAt: string;
  leftAt?: string;
  boughtAt?: string;
  /** Posted or handed to a courier. Only ever set after buying. */
  shippedAt?: string;
  /** One of the ids in shipping.ts. Never shown to anyone but the Santa. */
  courier?: string;
  trackingId?: string;
  proofAt?: string;
  /** The person this member is Santa for has their gift. Set by the recipient, about their own gift. */
  receivedAt?: string;
}

export interface WishItem {
  id: string;
  title: string;
  link?: string;
  note?: string;
}

export interface Wishlist {
  items: WishItem[];
  neverBuy: string[];
}

export interface PairRule {
  id: string;
  a: UserId;
  b: UserId;
  /** Kept on the phone that set it; the server stores the pair only. */
  label?: RuleLabel;
}

export interface Circle {
  id: CircleId;
  name: string;
  budgetMin: number;
  budgetMax: number;
  currency: string;
  revealDate: string; // yyyy-mm-dd, organizer's timezone
  shipByDays: number;
  status: CircleStatus;
  noSwaps: boolean;
  healMode: HealMode;
  organizerId: UserId;
  members: Member[];
  rules: PairRule[];
  inviteToken: string;
  createdAt: string;
}

export interface ReceiptVersion {
  version: number;
  root: string;
  commitments: string[];
  prevRoot?: string;
  changedCount: number;
  createdAt: string;
}

/** What the server holds per giver. Only the giver's own row is ever shown. */
export interface SealedRow {
  recipientId: UserId;
  salt: string;
  version: number;
}

export type NoticeKind =
  | 'envelope-ready'
  | 'recipient-changed'
  | 'dropout'
  | 'draw-failed'
  | 'veto-relax'
  | 'joined'
  | 'ship-reminder';

export interface Notice {
  id: string;
  userId: UserId;
  circleId: CircleId;
  kind: NoticeKind;
  text: string;
  createdAt: string;
  read: boolean;
}

export interface PendingDropout {
  userId: UserId;
  at: string;
}
