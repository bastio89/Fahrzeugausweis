import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { getSession, isAdmin } from "@/lib/session";
import { toCsv } from "@/lib/csv";
import { todayIso } from "@/lib/utils";
import { conversionsForExport } from "@/lib/offers/stats";

export const dynamic = "force-dynamic";

/** CSV of all partner conversions for the accounting (admins only, no personal data). */
export async function GET() {
  const session = await getSession();
  const [user] = session ? await db.select().from(schema.user).where(eq(schema.user.id, session.user.id)).limit(1) : [];
  if (!user || !isAdmin(user)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const rows = await conversionsForExport();
  const csv = toCsv(rows as unknown as Record<string, unknown>[], [
    "occurred_at",
    "partner_id",
    "external_id",
    "type",
    "status",
    "commission_chf",
    "currency",
    "amount_original",
    "placement",
    "click_date",
    "updated_at",
  ]);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="provisionen-${todayIso()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
