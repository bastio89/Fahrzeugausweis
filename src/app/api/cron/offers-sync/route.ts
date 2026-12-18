import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { syncConversions } from "@/lib/offers/sync";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily reconciliation of partner conversions (vercel.json). */
export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const report = await syncConversions();
  console.info("offers-sync", JSON.stringify(report));
  return NextResponse.json(report);
}
