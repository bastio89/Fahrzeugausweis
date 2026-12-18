import { createHmac, randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import postgres from "postgres";
import { expect, type Page } from "@playwright/test";

loadEnvConfig(process.cwd());

// Shared by all spec files of a worker – never call sql.end() in a spec. The idle
// timeout closes the connections so workers can exit.
export const sql = postgres(process.env.DATABASE_URL!, { max: 2, prepare: false, idle_timeout: 2, onnotice: () => {} });

export function uniqueEmail(prefix = "e2e") {
  return `${prefix}-${randomUUID().slice(0, 8)}@example.ch`;
}

/** Latest email (console driver) sent to an address, polled until it arrives. */
export async function latestEmail(to: string, subjectIncludes?: string, timeoutMs = 10_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const rows = await sql<{ subject: string; text: string; html: string }[]>`
      select subject, text, html from email_outbox where "to" = ${to} order by created_at desc limit 5`;
    const hit = rows.find((r) => !subjectIncludes || r.subject.includes(subjectIncludes));
    if (hit) return hit;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email for ${to}`);
}

export function firstLink(text: string): string {
  const m = text.match(/https?:\/\/\S+/);
  if (!m) throw new Error("No link in email");
  return m[0];
}

function base32Decode(input: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of input.replace(/=+$/, "").toUpperCase()) bits += alphabet.indexOf(c).toString(2).padStart(5, "0");
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret: string, now = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(now / 1000 / 30)));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = h[h.length - 1] & 0xf;
  const code = (h.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}

/** Registers and verifies a user, ending logged in on the dashboard. */
export async function registerAndVerify(
  page: Page,
  opts: { name?: string; email?: string; password?: string; locale?: string; offersEmail?: boolean } = {},
) {
  const email = opts.email ?? uniqueEmail();
  const password = opts.password ?? "sicheres-Passwort-123";
  const locale = opts.locale ?? "de";
  await page.goto(`/${locale}/register`);
  await page.locator("#reg-name").fill(opts.name ?? "Erika Muster");
  await page.locator("#reg-email").fill(email);
  await page.locator("#reg-password").fill(password);
  await page.locator("#reg-confirm").fill(password);
  await page.locator('input[name="terms"]').check();
  if (opts.offersEmail) await page.locator('input[name="offersEmail"]').check();
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/verify-email`));
  const mail = await latestEmail(email);
  await page.goto(firstLink(mail.text));
  await expect(page).toHaveURL(new RegExp(`/${locale}/app`));
  return { email, password };
}

/** Logs out through the account menu (sidebar on laptops, avatar on phones). */
export async function logout(page: Page) {
  await page.getByRole("button", { name: /^(Konto|Compte|Account)(:|$)/ }).filter({ visible: true }).click();
  await page.getByRole("button", { name: /Abmelden|Se déconnecter|Esci/ }).click();
  await expect(page).toHaveURL(/\/(de|fr|it|en)$/);
}
