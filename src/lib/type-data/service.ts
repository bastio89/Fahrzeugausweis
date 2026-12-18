import { cache } from "react";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { parseTypeData, pickRaw, tasGroups, tasNumber, tasUrl, type TypeData } from "./astra";
import mockSample from "./mock-sample.json";

/** Found entries are refreshed after 30 days (ASTRA updates monthly), missing numbers after 7. */
const FRESH_DAYS = 30;
const MISSING_DAYS = 7;
const TIMEOUT_MS = 6000;

export type TypeDataResult =
  | { status: "none" } // no type approval number (or IVI / older generation)
  | { status: "missing"; number: string } // ASTRA has no file for the number
  | { status: "error"; number: string } // ASTRA not reachable right now
  | { status: "ok"; number: string; data: TypeData; fetchedAt: Date };

type Entries = Array<Record<string, unknown>>;

/** TYPE_DATA_SOURCE = astra (default) | mock (tests, no external call) | off. */
function source(): "astra" | "mock" | "off" {
  const v = process.env.TYPE_DATA_SOURCE;
  return v === "mock" || v === "off" ? v : "astra";
}

/** Test data: any number except 1ZZ999 returns the sample type with that number. */
function mockEntries(nr: string): Entries | null {
  if (nr === "1ZZ999") return null;
  return (mockSample as Entries).map((e) => ({ ...e, chTypeApprovalNumber: nr }));
}

/** Entries from ASTRA, null if there is no file, undefined if ASTRA could not be reached. */
async function fetchEntries(nr: string): Promise<Entries | null | undefined> {
  if (source() === "mock") return mockEntries(nr);
  for (const group of tasGroups(nr)) {
    try {
      const res = await fetch(tasUrl(group, nr), {
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 404) continue;
      if (!res.ok) return undefined;
      const text = await res.text();
      return pickRaw(JSON.parse(text.replace(/^\uFEFF/, "")));
    } catch (err) {
      console.warn("[type-data] ASTRA request failed", nr, err instanceof Error ? err.message : err);
      return undefined;
    }
  }
  return null;
}

function isFresh(entries: Entries | null, fetchedAt: Date, now: Date): boolean {
  const days = entries ? FRESH_DAYS : MISSING_DAYS;
  return now.getTime() - fetchedAt.getTime() < days * 86_400_000;
}

/** Type data from the cache only, without asking ASTRA (null if not cached or not found). */
export async function cachedTypeData(typeApproval: string | null, locale: string): Promise<TypeData | null> {
  const nr = tasNumber(typeApproval);
  if (!nr || source() === "off") return null;
  const [row] = await db.select().from(schema.typeDataCache).where(eq(schema.typeDataCache.number, nr)).limit(1);
  return row?.entries ? parseTypeData(row.entries, locale) : null;
}

/** Type data for a vehicle's type approval (field 24), from the cache or ASTRA. */
export async function loadTypeData(typeApproval: string | null, locale: string, now = new Date()): Promise<TypeDataResult> {
  const nr = tasNumber(typeApproval);
  if (!nr || source() === "off") return { status: "none" };

  const [row] = await db.select().from(schema.typeDataCache).where(eq(schema.typeDataCache.number, nr)).limit(1);
  let entries: Entries | null | undefined = row && isFresh(row.entries, row.fetchedAt, now) ? row.entries : undefined;
  let fetchedAt = row?.fetchedAt ?? now;

  if (entries === undefined) {
    const fetched = await fetchEntries(nr);
    if (fetched === undefined) {
      // ASTRA unreachable: an outdated copy is better than nothing.
      if (row?.entries) entries = row.entries;
      else return { status: "error", number: nr };
    } else {
      entries = fetched;
      fetchedAt = now;
      await db
        .insert(schema.typeDataCache)
        .values({ number: nr, entries, fetchedAt: now })
        .onConflictDoUpdate({ target: schema.typeDataCache.number, set: { entries: sql`excluded.entries`, fetchedAt: now } });
    }
  }

  const data = parseTypeData(entries, locale);
  return data ? { status: "ok", number: nr, data, fetchedAt } : { status: "missing", number: nr };
}

/** Per request: the overview's type data card and tax card share one lookup. */
export const loadTypeDataOnce = cache((typeApproval: string | null, locale: string) => loadTypeData(typeApproval, locale));

/** WLTP CO2 value of the type if it is unambiguous (one value for all variants). */
export function typeCo2(data: TypeData | null): number | null {
  const c = data?.consumption;
  if (!c || c.cycle !== "wltp" || !c.co2 || c.co2.min !== c.co2.max) return null;
  return c.co2.min;
}
