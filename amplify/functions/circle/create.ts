import { randomUUID } from "node:crypto";
import type { CreatedCircle } from "../../../shared/api";
import { dateIn, daysBefore, expiryOf, isCalendarDate, isTimeZone } from "../../../shared/calendar";
import { newInvite, newSalt, put, refuse, transact } from "../_common";

const LONGEST_NAME = 80;
const UNPRINTABLE = /[\s\p{Cc}\u202a-\u202e\u2066-\u2069]+/gu;
const VISIBLE = /[\p{L}\p{N}\p{S}\p{P}]/u;
const LARGEST_BUDGET = 2_147_483_647;
const FURTHEST_REVEAL_DAYS = 366;
const SHIP_BY_DAYS = 7;

export interface CreateCircleArgs {
  name: string;
  budgetMin?: number | null;
  budgetMax?: number | null;
  currency: string;
  revealDate: string;
  revealTz: string;
}

export function textOf(value: unknown, longest: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFC").replace(UNPRINTABLE, " ").trim();
  return VISIBLE.test(text) && [...text].length <= longest ? text : null;
}

function budgetOf(value: number | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined;
  if (Number.isInteger(value) && value >= 0 && value <= LARGEST_BUDGET) return value;
  return refuse("invalid_budget");
}

export async function createCircle(args: CreateCircleArgs, caller: string): Promise<CreatedCircle> {
  const name = textOf(args.name, LONGEST_NAME) ?? refuse("invalid_name");
  const budgetMin = budgetOf(args.budgetMin);
  const budgetMax = budgetOf(args.budgetMax);
  if ((budgetMin ?? 0) > (budgetMax ?? LARGEST_BUDGET)) refuse("invalid_budget");
  const currency = String(args.currency).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) refuse("invalid_currency");
  const { revealDate, revealTz } = args;
  if (!isTimeZone(revealTz)) refuse("invalid_time_zone");
  if (!isCalendarDate(revealDate)) refuse("invalid_reveal_date");
  const now = new Date();
  const today = dateIn(revealTz, now);
  if (revealDate < today || daysBefore(revealDate, FURTHEST_REVEAL_DAYS) > today) {
    refuse("invalid_reveal_date");
  }

  const { token, hash } = newInvite();
  const circle = {
    __typename: "Circle",
    id: randomUUID(),
    name,
    budgetMin,
    budgetMax,
    currency,
    revealDate,
    revealTz,
    shipByDays: SHIP_BY_DAYS,
    status: "open",
    noSwaps: true,
    healMode: "ripple",
    drawVersion: 0,
    organizerId: caller,
    memberIds: [caller],
    inviteTokenHash: hash,
    noticeSeed: newSalt(),
    rulesVersion: 0,
    expiresAt: expiryOf(revealDate),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  await transact([put("Circle", circle, { when: "attribute_not_exists(#id)" })]);
  return { circleId: circle.id, inviteToken: token };
}
