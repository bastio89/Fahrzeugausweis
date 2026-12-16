import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { runCleanup } from "@/lib/cleanup";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const report = await runCleanup();
  console.info("cleanup", JSON.stringify(report));
  return NextResponse.json(report);
}
