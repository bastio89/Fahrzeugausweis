import { describe, expect, it } from "vitest";
import { alertTrigger, buildCalendar, escapeText, foldLine } from "@/lib/calendar/ics";

const meta = { name: "Veholio – Erinnerungen", language: "de", productId: "-//Veholio//Reminders//DE" };
const now = new Date("2026-12-18T10:00:00Z");

describe("ics", () => {
  it("escapes text values", () => {
    expect(escapeText("MFK; Auto, neu\\alt\nZeile")).toBe("MFK\\; Auto\\, neu\\\\alt\\nZeile");
  });

  it("folds long lines at 75 octets without splitting characters", () => {
    const line = `SUMMARY:${"ä".repeat(60)}`;
    const folded = foldLine(line);
    const parts = folded.split("\r\n");
    expect(parts.length).toBeGreaterThan(1);
    for (const p of parts) expect(Buffer.byteLength(p, "utf8")).toBeLessThanOrEqual(75);
    expect(parts.slice(1).every((p) => p.startsWith(" "))).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe(line);
  });

  it("alerts at 09:00 the given number of days before", () => {
    expect(alertTrigger(0)).toBe("PT9H");
    expect(alertTrigger(1)).toBe("-PT15H");
    expect(alertTrigger(14)).toBe("-P13DT15H");
  });

  it("writes all-day events with CRLF line endings", () => {
    const ics = buildCalendar(
      meta,
      [{ uid: "reminder-1@veholio.ch", date: "2027-01-31", summary: "Vignette 2027 kaufen · Familienauto", alertDaysBefore: 14, updatedAt: now, url: "https://veholio.ch/de/app/reminders" }],
      now,
    );
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270131");
    expect(ics).toContain("DTEND;VALUE=DATE:20270201");
    expect(ics).toContain("DTSTAMP:20261218T100000Z");
    expect(ics).toContain("SUMMARY;LANGUAGE=de:Vignette 2027 kaufen · Familienauto");
    expect(ics).toContain("TRIGGER:-P13DT15H");
    expect(ics).toContain("X-WR-CALNAME:Veholio – Erinnerungen");
  });

  it("skips the alarm without lead time and rolls over month ends", () => {
    const ics = buildCalendar(meta, [{ uid: "x", date: "2028-02-29", summary: "S", alertDaysBefore: null, updatedAt: now }], now);
    expect(ics).toContain("DTEND;VALUE=DATE:20280301");
    expect(ics).not.toContain("BEGIN:VALARM");
  });
});
