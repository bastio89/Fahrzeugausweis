import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * HMAC signatures for offer links: the choice on the hand-off page and the unsubscribe
 * link in e-mails. OFFERS_SIGNING_SECRET is used if set, otherwise a key derived from
 * BETTER_AUTH_SECRET, so a missing variable never leaves the links unsigned.
 */
function key(): string {
  const secret = process.env.OFFERS_SIGNING_SECRET || process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("OFFERS_SIGNING_SECRET or BETTER_AUTH_SECRET must be set");
  return secret;
}

export function sign(purpose: string, value: string): string {
  return createHmac("sha256", key()).update(`offers:${purpose}:${value}`).digest("base64url");
}

export function verify(purpose: string, value: string, signature: string | null | undefined): boolean {
  if (!signature) return false;
  const expected = Buffer.from(sign(purpose, value));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
