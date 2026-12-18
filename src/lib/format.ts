export function money(amount: number, currency: string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function budget(min: number, max: number, currency: string): string {
  return `${money(min, currency)} – ${money(max, currency)}`;
}

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const longFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'long' });
const medFmt = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shortDate(iso: string): string {
  return dateFmt.format(parseDay(iso));
}

export function longDate(iso: string): string {
  return longFmt.format(parseDay(iso));
}

export function postmarkDate(iso: string): string {
  const d = parseDay(iso);
  const mon = d.toLocaleString('en-GB', { month: 'short' }).toUpperCase();
  return `${String(d.getDate()).padStart(2, '0')} ${mon} ${String(d.getFullYear()).slice(2)}`;
}

export function shipByDate(revealIso: string, days: number): string {
  const d = parseDay(revealIso);
  d.setDate(d.getDate() - days);
  return medFmt.format(d);
}

/** Nights left until Christmas Day, or null once it has passed this year. */
export function sleepsTillChristmas(now = new Date()): number | null {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const xmas = new Date(now.getFullYear(), 11, 25);
  const days = Math.round((xmas.getTime() - today.getTime()) / 86400000);
  return days >= 0 ? days : null;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

export function shortHash(hex: string): string {
  return `${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

export function mediumDate(iso: string): string {
  return medFmt.format(parseDay(iso));
}

/** Days between today and a yyyy-mm-dd date (negative if past). */
export function daysUntil(iso: string): number {
  const d = parseDay(iso);
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate());
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

/**
 * How many days before reveal night gifts should ship. Normally 5, but a
 * reveal that's close gets a shorter window so the date is never already past.
 */
export function shipDaysFor(revealIso: string): number {
  return Math.max(0, Math.min(5, daysUntil(revealIso) - 2));
}

/** A clean web link, or null if it isn't one. Adds https:// when missing. */
export function cleanLink(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const withScheme = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const u = new URL(withScheme);
    if (!u.hostname.includes('.') || /\s/.test(raw)) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** The site name to show for a link, never throwing on old or odd data. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'link';
  }
}
