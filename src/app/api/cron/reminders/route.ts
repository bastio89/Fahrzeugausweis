import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron";
import { runReminderNotifications } from "@/lib/reminders/notify";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const report = await runReminderNotifications();
  return NextResponse.json(report);
}
