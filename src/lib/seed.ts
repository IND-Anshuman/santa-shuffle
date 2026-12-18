// Demo data. Every name, city and wishlist here is synthetic.
import type { Circle, Member, Notice, SealedRow, User, Wishlist } from './types';

const t = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();

const m = (id: string, name: string, city: string, daysAgo: number): Member => ({
  id,
  name,
  city,
  joinedAt: t(daysAgo),
});

// A gift already posted (and maybe arrived), for the demo circle.
const sent = (x: Member, shippedDaysAgo: number, receivedDaysAgo?: number): Member => ({
  ...x,
  boughtAt: t(shippedDaysAgo + 2),
  shippedAt: t(shippedDaysAgo),
  courier: 'india-post',
  receivedAt: receivedDaysAgo === undefined ? undefined : t(receivedDaysAgo),
});

export const ME = 'u-aarav';

export const seedUsers: User[] = [
  'aarav', 'meera', 'kabir', 'ishita', 'rohan', 'zoya', 'dev',
  'tanvi', 'arjun', 'naina', 'vihaan', 'priya', 'kunal', 'sara', 'om',
].map((n) => ({ id: `u-${n}`, email: `${n}@example.com` }));

const hostel: Circle = {
  id: 'c-hostel',
  name: "C-Block Batch '24",
  budgetMin: 500,
  budgetMax: 1000,
  currency: 'INR',
  revealDate: '2026-12-24',
  shipByDays: 5,
  status: 'open',
  noSwaps: true,
  healMode: 'ripple',
  organizerId: ME,
  members: [
    m(ME, 'Aarav Mehta', 'Jabalpur', 3),
    m('u-meera', 'Meera Iyer', 'Pune', 3),
    m('u-kabir', 'Kabir Singh', 'Bengaluru', 2),
    m('u-ishita', 'Ishita Rao', 'Delhi', 2),
    m('u-rohan', 'Rohan Das', 'Kolkata', 1),
    m('u-zoya', 'Zoya Khan', 'Mumbai', 1),
  ],
  rules: [{ id: 'r-1', a: 'u-kabir', b: 'u-ishita', label: 'couple' }],
  inviteToken: 'k7Qe2vXw9TzL4mPa',
  createdAt: t(3),
};

const cousins: Circle = {
  id: 'c-cousins',
  name: 'Sharma Cousins',
  budgetMin: 300,
  budgetMax: 700,
  currency: 'INR',
  revealDate: '2026-12-25',
  shipByDays: 4,
  status: 'drawn',
  noSwaps: true,
  healMode: 'ripple',
  organizerId: 'u-tanvi',
  members: [
    m('u-tanvi', 'Tanvi Sharma', 'Indore', 6),
    m(ME, 'Aarav Mehta', 'Jabalpur', 6),
    sent(m('u-arjun', 'Arjun Sharma', 'Bhopal', 5), 3, 1),
    m('u-naina', 'Naina Sharma', 'Lucknow', 5),
    sent(m('u-vihaan', 'Vihaan Gupta', 'Jaipur', 5), 2),
    sent(m('u-priya', 'Priya Verma', 'Nagpur', 4), 4, 2),
    sent(m('u-kunal', 'Kunal Joshi', 'Surat', 4), 1),
    m('u-sara', 'Sara Thomas', 'Kochi', 4),
    m('u-om', 'Om Patil', 'Nashik', 4),
  ],
  rules: [{ id: 'r-2', a: 'u-arjun', b: 'u-naina', label: 'family' }],
  inviteToken: 'Zr8LmQ2pXc5Vn1Ka',
  createdAt: t(6),
};

// A fixed valid draw for the cousins circle (no self, no swaps, rule held).
const cousinsDraw: [string, string][] = [
  ['u-tanvi', 'u-arjun'],
  ['u-arjun', 'u-vihaan'],
  ['u-vihaan', 'u-naina'],
  ['u-naina', ME],
  [ME, 'u-sara'],
  ['u-sara', 'u-priya'],
  ['u-priya', 'u-om'],
  ['u-om', 'u-kunal'],
  ['u-kunal', 'u-tanvi'],
];

export const seedSealed: Record<string, Record<string, SealedRow>> = {
  'c-cousins': Object.fromEntries(
    cousinsDraw.map(([g, r], i) => [g, { recipientId: r, salt: `seed-salt-${i}-${g}`, version: 1 }]),
  ),
};

export const seedCircles: Circle[] = [hostel, cousins];

const w = (items: [string, string?, string?][], neverBuy: string[] = []): Wishlist => ({
  items: items.map(([title, note, link], i) => ({ id: `w${i}`, title, note, link })),
  neverBuy,
});

export const seedWishlists: Record<string, Wishlist> = {
  'c-hostel:u-aarav': w([['A pocket notebook with dotted pages'], ['Filter coffee, South Indian blend', 'Medium roast']], ['Perfume']),
  'c-hostel:u-meera': w([['Pilot G-2 pens', '0.7, black'], ['A plant that is hard to kill'], ['Anything Studio Ghibli']], ['Chocolates (allergy)']),
  'c-hostel:u-kabir': w([['Running socks', 'Size 9'], ['A good paperback thriller']]),
  'c-hostel:u-ishita': w([['Block-printed tote bag'], ['Masala chai sampler']], ['Mugs, I have twelve']),
  'c-hostel:u-rohan': w([['Desk cable organiser'], ['Mishti from anywhere but Kolkata', 'For comparison']]),
  'c-hostel:u-zoya': w([['Polaroid film', 'Instax mini'], ['Hair clips']]),
  'c-cousins:u-sara': w([['Banana chips are fine, honestly', 'Kerala-style'], ['A cookbook for one-pot meals'], ['Warm socks', 'Bengaluru winters are real']], ['Scented candles']),
  'c-cousins:u-aarav': w([['Board game for two players'], ['Bookmark that is not a receipt']]),
  'c-cousins:u-tanvi': w([['Indore namkeen is banned, I live here'], ['Fountain pen ink, blue-black']]),
};

export const seedVetoes: Record<string, string[]> = {
  'c-cousins:u-aarav': ['u-kunal'],
};

export const seedNotices = (now = new Date().toISOString()): Notice[] => [
  {
    id: 'n-1',
    userId: ME,
    circleId: 'c-cousins',
    kind: 'envelope-ready',
    text: 'Your envelope is sealed and waiting in Sharma Cousins.',
    createdAt: now,
    read: false,
  },
  {
    id: 'n-2',
    userId: ME,
    circleId: 'c-hostel',
    kind: 'joined',
    text: 'Zoya joined C-Block Batch ’24.',
    createdAt: t(1),
    read: true,
  },
];
