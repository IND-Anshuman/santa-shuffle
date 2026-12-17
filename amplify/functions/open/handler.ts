import type { OpenedEnvelope, SantaView, WishlistItem } from "../../../shared/api";
import { daysBefore } from "../../../shared/calendar";
import type { MemberId } from "../../../shared/types";
import {
  circleFor,
  openPairing,
  participants,
  refuse,
  resolver,
  rowsOf,
  type CircleRow,
  type MemberRow,
} from "../_common";

const MOST_ITEMS = 50;
const LONGEST_TEXT = 500;
const LONGEST_LINK = 2048;

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim() !== "";

const isWebLink = (value: unknown): value is string =>
  isText(value) && value.length <= LONGEST_LINK && /^https?:\/\//i.test(value);

function itemsIn(given: unknown): WishlistItem[] {
  let items = given;
  if (typeof items === "string") {
    try {
      items = JSON.parse(items);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => isText(item?.title))
    .slice(0, MOST_ITEMS)
    .map(({ title, link, note }) => ({
      title: title.slice(0, LONGEST_TEXT),
      ...(isWebLink(link) ? { link } : {}),
      ...(isText(note) ? { note: note.slice(0, LONGEST_TEXT) } : {}),
    }));
}

const neverBuyIn = (given: unknown): string[] =>
  Array.isArray(given)
    ? given
        .filter(isText)
        .slice(0, MOST_ITEMS)
        .map((entry) => entry.slice(0, LONGEST_TEXT))
    : [];

async function unseal(
  circleId: string,
  caller: MemberId,
): Promise<{ circle: CircleRow; me: MemberRow; recipient: MemberRow; version: number }> {
  const circle = await circleFor(circleId, caller);
  if (circle.status !== "drawn" && circle.status !== "revealed") return refuse("not_drawn_yet");
  const [members, sealed] = await Promise.all([participants(circleId), rowsOf("Sealed", circleId)]);
  const me = members.find(({ userId }) => userId === caller);
  const mine = sealed.find(({ giverId }) => giverId === caller);
  if (!me || !mine) return refuse("not_taking_part");
  const { recipientId } = await openPairing(circleId, caller, mine.sealed);
  const recipient = members.find(({ userId }) => userId === recipientId);
  if (!recipient) return refuse("repair_in_progress");
  return { circle, me, recipient, version: mine.version };
}

const envelopeFor = ({ userId, name, city }: MemberRow): OpenedEnvelope => ({
  recipient: { id: userId, name, city },
});

async function openEnvelope({ circleId }: { circleId: string }, caller: string) {
  const { recipient } = await unseal(circleId, caller);
  return envelopeFor(recipient);
}

async function santaView({ circleId }: { circleId: string }, caller: string): Promise<SantaView> {
  const { circle, me, recipient, version } = await unseal(circleId, caller);
  const wishlist = (await rowsOf("Wishlist", circleId)).find(
    ({ owner }) => owner === recipient.userId,
  );
  return {
    ...envelopeFor(recipient),
    wishlist: { items: itemsIn(wishlist?.items), neverBuy: neverBuyIn(wishlist?.neverBuy) },
    budget: {
      min: circle.budgetMin ?? null,
      max: circle.budgetMax ?? null,
      currency: circle.currency,
    },
    revealDate: circle.revealDate,
    shipBy: daysBefore(circle.revealDate, circle.shipByDays),
    bought: Boolean(me.boughtAt),
    version,
  };
}

export const handler = resolver({ openEnvelope, santaView });
