/**
 * Minimal iCalendar (RFC 5545) writer for all-day reminder events.
 * Pure functions, so the format is unit-tested without a database.
 */

export type CalendarEvent = {
  uid: string;
  /** All-day date, YYYY-MM-DD */
  date: string;
  summary: string;
  description?: string;
  url?: string;
  /** Alert this many days before, at 09:00 local time. Null: no alert. */
  alertDaysBefore?: number | null;
  updatedAt: Date;
};

export type CalendarMeta = {
  name: string;
  /** Language of the texts, e.g. "de" */
  language: string;
  productId: string;
};

/** Escapes TEXT values (backslash, semicolon, comma, newline). */
export function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds a content line at 75 octets, never inside a UTF-8 character. */
export function foldLine(line: string): string {
  const bytes = (s: string) => Buffer.byteLength(s, "utf8");
  if (bytes(line) <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let limit = 75;
  for (const ch of line) {
    if (bytes(current + ch) > limit) {
      parts.push(current);
      current = "";
      limit = 74; // continuation lines start with a space
    }
    current += ch;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (iso: string) => iso.slice(0, 10).replace(/-/g, "");

function nextDay(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/**
 * Trigger relative to the start of an all-day event (midnight): `days` before at 09:00.
 * 3 days → -P2DT15H; 0 days → PT9H (9:00 on the day itself).
 */
export function alertTrigger(days: number): string {
  if (days <= 0) return "PT9H";
  return days === 1 ? "-PT15H" : `-P${days - 1}DT15H`;
}

export function buildCalendar(meta: CalendarMeta, events: CalendarEvent[], now = new Date()): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${meta.productId}`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(meta.name)}`,
    "X-WR-TIMEZONE:Europe/Zurich",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${utcStamp(now)}`,
      `LAST-MODIFIED:${utcStamp(e.updatedAt)}`,
      `DTSTART;VALUE=DATE:${compactDate(e.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(e.date))}`,
      `SUMMARY;LANGUAGE=${meta.language}:${escapeText(e.summary)}`,
      "TRANSP:TRANSPARENT",
    );
    if (e.description) lines.push(`DESCRIPTION;LANGUAGE=${meta.language}:${escapeText(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    if (e.alertDaysBefore !== null && e.alertDaysBefore !== undefined) {
      lines.push(
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeText(e.summary)}`,
        `TRIGGER:${alertTrigger(e.alertDaysBefore)}`,
        "END:VALARM",
      );
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
