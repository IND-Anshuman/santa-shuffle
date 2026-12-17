const DAY_MS = 86_400_000;
const KEPT_AFTER_REVEAL_DAYS = 30;

const midnightUtc = (date: string) => Date.parse(`${date}T00:00:00.000Z`);

export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = midnightUtc(value);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

export function isTimeZone(value: string): boolean {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function dateIn(timeZone: string, instant: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const read = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${read("year").padStart(4, "0")}-${read("month")}-${read("day")}`;
}

export function revealIsOpen(revealDate: string, revealTz: string, now: Date): boolean {
  return dateIn(revealTz, now) >= revealDate;
}

export function daysBefore(date: string, days: number): string {
  return new Date(midnightUtc(date) - days * DAY_MS).toISOString().slice(0, 10);
}

export function expiryOf(revealDate: string): number {
  return (midnightUtc(revealDate) + KEPT_AFTER_REVEAL_DAYS * DAY_MS) / 1000;
}
