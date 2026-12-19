import type {
  BlockedPair,
  CircleId,
  CircleStatus,
  HealMode,
  HealPreview,
  MemberId,
  Receipt,
  RevealedPair,
} from "./types";

export const FEWEST_TO_DRAW = 3;
export const MOST_MEMBERS = 40;
export const MOST_VETOES = 2;

export const COURIER_IDS = [
  "shop",
  "india-post",
  "delhivery",
  "bluedart",
  "dtdc",
  "other",
  "hand",
] as const;
export type CourierId = (typeof COURIER_IDS)[number];
export const LONGEST_TRACKING = 40;
export const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ProofType = (typeof PROOF_TYPES)[number];
export const MOST_PROOF_BYTES = 250_000;

export type RefusalCode =
  | "already_drawn"
  | "circle_closed"
  | "circle_full"
  | "circle_not_found"
  | "draw_in_progress"
  | "envelope_changed"
  | "invalid_budget"
  | "invalid_courier"
  | "invalid_city"
  | "invalid_currency"
  | "invalid_heal_mode"
  | "invalid_name"
  | "invalid_proof"
  | "invalid_reveal_date"
  | "invalid_rules"
  | "invalid_time_zone"
  | "invalid_tracking"
  | "invalid_vetoes"
  | "invite_invalid"
  | "needs_full_redraw"
  | "no_valid_heal"
  | "not_bought"
  | "not_drawn_yet"
  | "not_leaving"
  | "not_shipped"
  | "not_signed_in"
  | "not_taking_part"
  | "organizer_only"
  | "repair_in_progress"
  | "something_went_wrong"
  | "stale_run"
  | "too_early"
  | "too_few_members"
  | "unknown_operation";

export type NoticeKind =
  | "envelope_ready"
  | "recipient_changed"
  | "draw_failed"
  | "draw_interrupted"
  | "veto_prompt"
  | "member_leaving"
  | "heal_interrupted"
  | "ship_reminder";

export interface CreatedCircle {
  circleId: CircleId;
  inviteToken: string;
}

export interface JoinedCircle {
  circleId: CircleId;
  joined: true;
}

export interface LeftCircle {
  left: boolean;
  leaving: boolean;
}

export interface CircleRules {
  pairs: BlockedPair[];
  noSwaps: boolean;
  healMode: HealMode;
}

export interface LobbyMember {
  id: MemberId;
  name: string;
  city: string;
  leaving?: boolean;
  shipped?: boolean;
  proof?: boolean;
  received?: boolean;
}

export interface Lobby {
  circle: {
    id: CircleId;
    name: string;
    status: CircleStatus;
    budgetMin: number | null;
    budgetMax: number | null;
    currency: string;
    revealDate: string;
    revealTz: string;
    shipBy: string;
    noSwaps: boolean;
    healMode: HealMode;
    organizerId: MemberId;
  };
  members: LobbyMember[];
  counts: { members: number; fewest: number; most: number };
  rules: BlockedPair[];
  me: {
    isOrganizer: boolean;
    takingPart: boolean;
    leaving: boolean;
    bought: boolean;
    shipped: boolean;
    received: boolean;
  };
  revealOpen: boolean;
  repairing: MemberId | null;
  stalled: boolean;
  trouble: string | null;
}

export interface SavedVetoes {
  vetoedIds: MemberId[];
}

export interface BoughtLock {
  bought: boolean;
}

export interface ShippedLock {
  shipped: boolean;
}

export interface SavedProof {
  proof: boolean;
}

export interface ReceivedLock {
  received: boolean;
}

export interface Shipment {
  giverId: MemberId;
  recipientId: MemberId | null;
  shippedAt: string;
  courier: CourierId | null;
  trackingId: string | null;
  proofAt: string | null;
}

export interface Shipments {
  shipments: Shipment[];
}

export interface ShipmentProof {
  giverId: MemberId;
  type: ProofType;
  image: string;
}

export interface SentReminders {
  reminded: number;
}

export interface StartedDraw {
  status: "drawing";
  version: number;
}

export interface OpenedEnvelope {
  recipient: { id: MemberId; name: string; city: string };
}

export interface WishlistItem {
  title: string;
  link?: string;
  note?: string;
}

export interface SantaView extends OpenedEnvelope {
  wishlist: { items: WishlistItem[]; neverBuy: string[] };
  budget: { min: number | null; max: number | null; currency: string };
  revealDate: string;
  shipBy: string;
  bought: boolean;
  version: number;
}

export interface HealMeter extends HealPreview {
  remaining: number;
}

export interface StartedHeal {
  status: "healing";
  version: number;
}

export interface Reveal {
  circleId: CircleId;
  pairs: RevealedPair[];
  receipts: Receipt[];
  publicRules: BlockedPair[];
  ownVetoes: BlockedPair[];
  members: { id: MemberId; name: string }[];
}
