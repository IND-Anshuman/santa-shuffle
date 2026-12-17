import { describe, expect, it } from "vitest";
import * as fc from "fast-check";
import {
  dateIn,
  daysBefore,
  expiryOf,
  isCalendarDate,
  isTimeZone,
  revealIsOpen,
} from "../shared/calendar";

describe("calendar dates", () => {
  it("accepts real dates only, in plain year-month-day form", () => {
    for (const good of ["2026-12-24", "2028-02-29", "2026-01-01"]) {
      expect(isCalendarDate(good)).toBe(true);
    }
    for (const bad of [
      "2026-02-29",
      "2026-13-01",
      "2026-00-10",
      "2026-1-1",
      "2026-12-24Z",
      "2026-12-24+05:30",
      "24-12-2026",
      "",
      " 2026-12-24",
    ]) {
      expect(isCalendarDate(bad)).toBe(false);
    }
  });

  it("recognises iana zones", () => {
    expect(isTimeZone("Asia/Kolkata")).toBe(true);
    expect(isTimeZone("America/New_York")).toBe(true);
    for (const bad of ["Mars/Olympus", "", "Asia/Kolkata; drop"])
      expect(isTimeZone(bad)).toBe(false);
  });

  it("reads the date on a wall in that zone", () => {
    const instant = new Date("2026-12-23T18:30:00.000Z");
    expect(dateIn("UTC", instant)).toBe("2026-12-23");
    expect(dateIn("Asia/Kolkata", instant)).toBe("2026-12-24");
    expect(dateIn("Pacific/Kiritimati", instant)).toBe("2026-12-24");
    expect(dateIn("Pacific/Pago_Pago", instant)).toBe("2026-12-23");
  });

  it("steps back across months and leap days", () => {
    expect(daysBefore("2026-12-24", 7)).toBe("2026-12-17");
    expect(daysBefore("2026-03-01", 1)).toBe("2026-02-28");
    expect(daysBefore("2028-03-01", 1)).toBe("2028-02-29");
    expect(daysBefore("2026-01-01", 1)).toBe("2025-12-31");
    expect(daysBefore("2026-12-24", 0)).toBe("2026-12-24");
  });

  it("expires thirty days after the reveal, in epoch seconds", () => {
    expect(expiryOf("2026-12-24")).toBe(Date.UTC(2027, 0, 23) / 1000);
  });
});

describe("the reveal gate", () => {
  it("opens at midnight in the organizer's zone and not a second before", () => {
    const opens = (iso: string) => revealIsOpen("2026-12-24", "Asia/Kolkata", new Date(iso));
    expect(opens("2026-12-23T18:29:59.999Z")).toBe(false);
    expect(opens("2026-12-23T18:30:00.000Z")).toBe(true);
    expect(opens("2027-01-02T00:00:00.000Z")).toBe(true);
  });

  it("follows daylight saving time", () => {
    const opens = (iso: string) => revealIsOpen("2026-07-04", "America/New_York", new Date(iso));
    expect(opens("2026-07-04T03:59:59.000Z")).toBe(false);
    expect(opens("2026-07-04T04:00:00.000Z")).toBe(true);
  });

  it("never closes again once it has opened", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(
          "Asia/Kolkata",
          "America/New_York",
          "Pacific/Kiritimati",
          "Pacific/Pago_Pago",
          "UTC",
        ),
        fc.integer({ min: 0, max: 400 * 86_400 }),
        fc.integer({ min: 0, max: 400 * 86_400 }),
        (zone, start, wait) => {
          const from = Date.UTC(2026, 0, 1) + start * 1000;
          const before = revealIsOpen("2026-12-24", zone, new Date(from));
          const after = revealIsOpen("2026-12-24", zone, new Date(from + wait * 1000));
          expect(before && !after).toBe(false);
        },
      ),
    );
  });
});
