"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { PAID_PLANS, type PaidPlan } from "@/lib/billing";
import { mockCancel, portalUrl, startCheckout } from "@/lib/billing/checkout";

function locale(formData: FormData) {
  const l = String(formData.get("locale") ?? "de");
  return ["de", "fr", "it", "en"].includes(l) ? l : "de";
}

export async function checkoutAction(formData: FormData) {
  const session = await getSession();
  const loc = locale(formData);
  if (!session) redirect(`/${loc}/login`);
  const plan = String(formData.get("plan")) as PaidPlan;
  const interval = formData.get("interval") === "month" ? "month" : "year";
  if (!PAID_PLANS.includes(plan)) redirect(`/${loc}/app/settings#billing`);
  let url: string;
  try {
    if (!(await rateLimit(`checkout:${session.user.id}`, 20, 3600))) throw new Error("rate limited");
    url = await startCheckout({ id: session.user.id, email: session.user.email, name: session.user.name }, plan, interval, loc);
  } catch (err) {
    console.error("checkout failed", err);
    url = `/${loc}/app/settings?checkout=error#billing`;
  }
  revalidatePath(`/${loc}/app`, "layout");
  redirect(url);
}

export async function portalAction(formData: FormData) {
  const session = await getSession();
  const loc = locale(formData);
  if (!session) redirect(`/${loc}/login`);
  let url: string | null = null;
  try {
    url = await portalUrl(session.user.id, loc);
  } catch (err) {
    console.error("portal failed", err);
  }
  redirect(url ?? `/${loc}/app/settings?checkout=error#billing`);
}

export async function mockCancelAction(formData: FormData) {
  const session = await getSession();
  const loc = locale(formData);
  if (!session) redirect(`/${loc}/login`);
  await mockCancel(session.user.id);
  revalidatePath(`/${loc}/app`, "layout");
  redirect(`/${loc}/app/settings?checkout=ended#billing`);
}
