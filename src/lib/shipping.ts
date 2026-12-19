import { LONGEST_TRACKING, type CourierId, type ProofType } from '../../shared/api';

export interface Shipment {
  courier?: string;
  trackingId?: string;
}

export interface Photo {
  type: ProofType;
  image: string;
}

export interface ShipmentView extends Shipment {
  giverId: string;
  recipientId?: string;
  shippedAt: string;
  proofAt?: string;
}

/** How a gift got to its person. "shop" covers ordering online straight to their address. */
export const COURIERS: { id: CourierId; label: string; tracked: boolean; site?: string }[] = [
  { id: 'shop', label: 'Sent by the shop, straight to them', tracked: true },
  { id: 'india-post', label: 'India Post', tracked: true, site: 'https://www.indiapost.gov.in' },
  { id: 'delhivery', label: 'Delhivery', tracked: true, site: 'https://www.delhivery.com' },
  { id: 'bluedart', label: 'Blue Dart', tracked: true, site: 'https://www.bluedart.com/tracking' },
  { id: 'dtdc', label: 'DTDC', tracked: true, site: 'https://www.dtdc.in' },
  { id: 'other', label: 'Another courier', tracked: true },
  { id: 'hand', label: 'Handed over in person', tracked: false },
];

export const courierLabel = (id?: string) => COURIERS.find((c) => c.id === id)?.label;

export const trackingSite = (id?: string) => COURIERS.find((c) => c.id === id)?.site;

export const TRACKING_MAX = LONGEST_TRACKING;

/** Trim and cap a pasted tracking ID. Empty means none. */
export function cleanTracking(raw: string): string | undefined {
  const t = raw
    .replace(/[^A-Za-z0-9 ./#-]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, TRACKING_MAX)
    .trim();
  return t || undefined;
}

export interface ShipCount {
  total: number;
  shipped: number;
  received: number;
}

export function shipCount(members: { shippedAt?: string; receivedAt?: string }[]): ShipCount {
  return {
    total: members.length,
    shipped: members.filter((m) => m.shippedAt).length,
    received: members.filter((m) => m.receivedAt).length,
  };
}
