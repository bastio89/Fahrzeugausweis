import { cache } from "react";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { redirect } from "@/i18n/navigation";
import { auth } from "@/lib/auth";
import { db, schema } from "@/lib/db";

export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

export type AppUser = typeof schema.user.$inferSelect;

/** Loads the full user row (incl. app settings) for the current session, or redirects to login. */
export const requireUser = cache(async (locale: string): Promise<AppUser> => {
  const session = await getSession();
  if (!session) {
    redirect({ href: "/login", locale });
    throw new Error("unreachable");
  }
  const [row] = await db.select().from(schema.user).where(eq(schema.user.id, session.user.id)).limit(1);
  if (!row) {
    redirect({ href: "/login", locale });
    throw new Error("unreachable");
  }
  return row;
});

/** Admin by role, or by ADMIN_EMAILS once the address is confirmed. */
export function isAdmin(user: Pick<AppUser, "email" | "role" | "emailVerified">): boolean {
  if (user.role === "admin") return true;
  if (!user.emailVerified) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(user.email.toLowerCase());
}
