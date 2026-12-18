import { NextResponse, type NextRequest } from "next/server";
import { calendarForToken } from "@/lib/calendar/feed";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

export const dynamic = "force-dynamic";

/** Calendar subscription (ICS) for the secret link from the reminders page. No session needed. */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/calendar/[token]">) {
  const { token: raw } = await ctx.params;
  const token = raw.replace(/\.ics$/, "");
  const ip = await clientIp();
  // Guessing a 256-bit token is hopeless; the limit only keeps a broken client from hammering the database.
  if (!(await rateLimit(`calendar:${ip}`, 120, 3600))) {
    return new NextResponse("Too many requests", { status: 429, headers: { "Retry-After": "3600" } });
  }
  const body = await calendarForToken(token);
  if (!body) return new NextResponse("Not found", { status: 404, headers: { "X-Robots-Tag": "noindex" } });
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="reminders.ics"',
      "Cache-Control": "private, max-age=900",
      "X-Robots-Tag": "noindex",
    },
  });
}
