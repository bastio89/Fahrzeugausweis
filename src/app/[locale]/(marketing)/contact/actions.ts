"use server";

import { z } from "zod";
import { db, schema } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { contactNotificationEmail } from "@/lib/email/templates";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { brand } from "@/config/brand";
import { getLimits } from "@/lib/limits";
import { getSession } from "@/lib/session";

export type ContactState = { status: "idle" | "success" | "error"; message?: "rateLimit" | "invalid" | "error" };

/** Plan names for the (German) support notification. */
const PLAN_NAMES = { free: "Gratis", plus: "Plus", pro: "Pro" } as const;

const schemaInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().max(200),
  message: z.string().trim().min(5).max(5000),
  website: z.string().max(0).optional(), // honeypot
});

export async function submitContact(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = schemaInput.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    message: formData.get("message"),
    website: formData.get("website") ?? "",
  });
  if (!parsed.success) {
    // A filled honeypot is treated as success to not tip off bots.
    if (formData.get("website")) return { status: "success" };
    return { status: "error", message: "invalid" };
  }
  const ip = await clientIp();
  if (!(await rateLimit(`contact:${ip}`, 5, 3600))) return { status: "error", message: "rateLimit" };
  try {
    const { name, email, message } = parsed.data;
    // Logged in: the plan at the time of sending decides the priority (Pro: priority support).
    const session = await getSession();
    const account = session ? { userId: session.user.id, email: session.user.email, ...(await getLimits(session.user.id)) } : null;
    const priority = account?.limits.prioritySupport ?? false;
    const plan = account?.plan ?? null;
    await db.insert(schema.contactMessage).values({ name, email, message, userId: account?.userId ?? null, plan, priority });
    const mail = await contactNotificationEmail({
      name,
      email,
      message,
      priority,
      account: account ? { email: account.email, plan: PLAN_NAMES[account.plan] } : null,
    });
    await sendEmail({ to: brand.supportEmail, replyTo: email, ...mail });
    return { status: "success" };
  } catch (err) {
    console.error("contact form failed", err);
    return { status: "error", message: "error" };
  }
}
