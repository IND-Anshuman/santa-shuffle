export interface Shipment {
  courier?: string;
  trackingId?: string;
}

/** How a gift got to its person. "shop" covers ordering online straight to their address. */
export const COURIERS: { id: string; label: string; tracked: boolean }[] = [
  { id: 'shop', label: 'Sent by the shop, straight to them', tracked: true },
  { id: 'india-post', label: 'India Post', tracked: true },
  { id: 'delhivery', label: 'Delhivery', tracked: true },
  { id: 'bluedart', label: 'Blue Dart', tracked: true },
  { id: 'dtdc', label: 'DTDC', tracked: true },
  { id: 'other', label: 'Another courier', tracked: true },
  { id: 'hand', label: 'Handed over in person', tracked: false },
];

export const courierLabel = (id?: string) => COURIERS.find((c) => c.id === id)?.label;

export const TRACKING_MAX = 40;

/** Trim and cap a pasted tracking ID. Empty means none. */
export function cleanTracking(raw: string): string | undefined {
  const t = raw.replace(/\s+/g, ' ').trim().slice(0, TRACKING_MAX);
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
