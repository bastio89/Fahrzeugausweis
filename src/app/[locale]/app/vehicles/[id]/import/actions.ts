"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { routing } from "@/i18n/routing";
import { IMPORT_FIELDS, MAX_IMPORT_BYTES, buildRows, entryKey, parseCsv, type ImportKind, type ImportMapping } from "@/lib/import/csv";
import { getAccessibleVehicle } from "@/lib/vehicles/access";

export type ImportResult =
  | { ok: true; fuel: number; cost: number; duplicates: number; invalid: number }
  | { ok: false; error: "notFound" | "tooLarge" | "empty" | "rateLimited" };

const KINDS: ImportKind[] = ["auto", "fuel", "cost"];

/** Imports the CSV again on the server with the mapping chosen in the preview; skips rows already stored. */
export async function importEntriesAction(input: { vehicleId: string; locale: string; csv: string; mapping: ImportMapping; kind: ImportKind }): Promise<ImportResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "notFound" };
  const vehicle = await getAccessibleVehicle(session.user.id, String(input.vehicleId));
  if (!vehicle) return { ok: false, error: "notFound" };
  if (typeof input.csv !== "string" || input.csv.length > MAX_IMPORT_BYTES) return { ok: false, error: "tooLarge" };
  if (!(await rateLimit(`import:${session.user.id}`, 20, 3600))) return { ok: false, error: "rateLimited" };

  const table = parseCsv(input.csv);
  if (table.length < 2) return { ok: false, error: "empty" };
  const width = table[0].length;
  const mapping = Object.fromEntries(
    IMPORT_FIELDS.map((f) => {
      const v = input.mapping?.[f];
      return [f, Number.isInteger(v) && (v as number) >= 0 && (v as number) < width ? v : null];
    }),
  ) as ImportMapping;
  const kind = KINDS.includes(input.kind) ? input.kind : "auto";
  const rows = buildRows(table, mapping, kind);

  const [costs, fuel] = await Promise.all([
    db.select({ date: schema.costEntry.date, amount: schema.costEntry.amountChf, km: schema.costEntry.odometerKm }).from(schema.costEntry).where(eq(schema.costEntry.vehicleId, vehicle.id)),
    db.select({ date: schema.fuelEntry.date, amount: schema.fuelEntry.totalChf, km: schema.fuelEntry.odometerKm }).from(schema.fuelEntry).where(eq(schema.fuelEntry.vehicleId, vehicle.id)),
  ]);
  const seen = new Set([...costs.map((c) => entryKey({ kind: "cost", ...c })), ...fuel.map((f) => entryKey({ kind: "fuel", ...f }))]);

  const newCosts: (typeof schema.costEntry.$inferInsert)[] = [];
  const newFuel: (typeof schema.fuelEntry.$inferInsert)[] = [];
  let duplicates = 0;
  let invalid = 0;
  for (const r of rows) {
    if (!r.ok) {
      invalid++;
      continue;
    }
    const key =
      r.kind === "fuel"
        ? entryKey({ kind: "fuel", date: r.data.date, amount: r.data.totalChf, km: r.data.odometerKm })
        : entryKey({ kind: "cost", date: r.data.date, amount: r.data.amountChf, km: r.data.odometerKm });
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    if (r.kind === "fuel") newFuel.push({ ...r.data, userId: vehicle.userId, vehicleId: vehicle.id });
    else newCosts.push({ ...r.data, userId: vehicle.userId, vehicleId: vehicle.id });
  }

  await db.transaction(async (tx) => {
    for (let i = 0; i < newCosts.length; i += 500) await tx.insert(schema.costEntry).values(newCosts.slice(i, i + 500));
    for (let i = 0; i < newFuel.length; i += 500) await tx.insert(schema.fuelEntry).values(newFuel.slice(i, i + 500));
  });
  revalidatePath(`/${routing.locales.includes(input.locale as never) ? input.locale : "de"}/app`, "layout");
  return { ok: true, fuel: newFuel.length, cost: newCosts.length, duplicates, invalid };
}
