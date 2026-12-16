import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/**
 * Fixed-window rate limiter backed by Postgres (works across serverless instances).
 * Returns true if the action is allowed.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.execute<{ count: number }>(sql`
    insert into app_rate_limit (key, count, window_start)
    values (${key}, 1, now())
    on conflict (key) do update set
      count = case when app_rate_limit.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else app_rate_limit.count + 1 end,
      window_start = case when app_rate_limit.window_start < now() - make_interval(secs => ${windowSeconds})
                   then now() else app_rate_limit.window_start end
    returning count
  `);
  const count = Number(rows[0]?.count ?? 0);
  return count <= limit;
}

/** Removes stale windows (called by the cleanup cron). */
export async function purgeRateLimits(olderThanSeconds = 86_400) {
  await db.execute(sql`delete from app_rate_limit where window_start < now() - make_interval(secs => ${olderThanSeconds})`);
}
