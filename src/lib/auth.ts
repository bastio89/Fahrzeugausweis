import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink, twoFactor } from "better-auth/plugins";
import { db, schema } from "@/lib/db";
import { brand } from "@/config/brand";
import { routing } from "@/i18n/routing";
import { sendEmail } from "@/lib/email";
import { magicLinkEmail, resetPasswordEmail, verificationEmail } from "@/lib/email/templates";
import { appUrl } from "@/lib/utils";
import { audit } from "@/lib/audit";
import { offersEnabled } from "@/lib/offers/config";

/** Derives the UI locale from a callback URL like "/fr/app" inside an auth link. */
function localeFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const cb = u.searchParams.get("callbackURL") ?? u.pathname;
    const seg = decodeURIComponent(cb).split("/")[1];
    return (routing.locales as readonly string[]).includes(seg) ? seg : routing.defaultLocale;
  } catch {
    return routing.defaultLocale;
  }
}

const rateLimitDisabled = process.env.AUTH_RATE_LIMIT === "off";

export const auth = betterAuth({
  appName: brand.name,
  baseURL: appUrl(),
  // The deployment's own Vercel URLs (e.g. fahrzeugausweis-abc123-team.vercel.app),
  // so signing in there works too, not only on APP_URL.
  trustedOrigins: [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
    .filter((host): host is string => Boolean(host))
    .map((host) => `https://${host}`),
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      twoFactor: schema.twoFactor,
      rateLimit: schema.rateLimit,
    },
  }),
  user: {
    additionalFields: {
      locale: { type: "string", required: false, defaultValue: "de", input: true },
      role: { type: "string", required: false, defaultValue: "user", input: false },
      keepScanImages: { type: "boolean", required: false, defaultValue: false, input: false },
      storeHolderData: { type: "boolean", required: false, defaultValue: false, input: false },
      emailReminders: { type: "boolean", required: false, defaultValue: true, input: false },
      pushReminders: { type: "boolean", required: false, defaultValue: true, input: false },
      // Partner offers (docs/AFFILIATE.md 4.6/4.7). Only offersEmail can be sent, and only
      // at sign-up: the update hook below refuses it, changes go through the settings action.
      offersEmail: { type: "boolean", required: false, defaultValue: false, input: true },
      offersEmailConsentAt: { type: "date", required: false, input: false },
      offersEmailAskedAt: { type: "date", required: false, input: false },
      offersInApp: { type: "boolean", required: false, defaultValue: true, input: false },
      offersDataSharing: { type: "string", required: false, defaultValue: "ask", input: false },
    },
  },
  databaseHooks: {
    user: {
      create: {
        // The consent checkbox is optional and unticked: record the choice with a timestamp.
        before: async (user) => {
          const enabled = offersEnabled();
          const consent = enabled && user.offersEmail === true;
          const now = new Date();
          return {
            data: {
              ...user,
              offersEmail: consent,
              offersEmailConsentAt: consent ? now : null,
              offersEmailAskedAt: enabled ? now : null,
            },
          };
        },
        after: async (user) => {
          if (user.offersEmailAskedAt) {
            await audit({ userId: user.id, action: "offers.consent", meta: { source: "register", value: user.offersEmail === true } });
          }
        },
      },
      update: {
        // Better Auth merges a returned object into the update, so a key cannot be removed:
        // a generic update (POST /update-user) that tries to set the consent is rejected.
        before: async (data) => (data.offersEmail === undefined ? undefined : false),
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: async ({ user, url }) => {
      const u = user as typeof user & { locale?: string };
      const mail = await resetPasswordEmail({ name: user.name, url, locale: u.locale ?? localeFromUrl(url) });
      await sendEmail({ to: user.email, ...mail });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 60 * 60 * 24,
    sendVerificationEmail: async ({ user, url }) => {
      const u = user as typeof user & { locale?: string; offersEmail?: boolean };
      const mail = await verificationEmail({
        name: user.name,
        url,
        locale: u.locale ?? localeFromUrl(url),
        offersEmail: u.offersEmail === true,
      });
      await sendEmail({ to: user.email, ...mail });
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: !rateLimitDisabled && process.env.NODE_ENV === "production",
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 3600, max: 10 },
      "/sign-in/magic-link": { window: 300, max: 3 },
      "/request-password-reset": { window: 300, max: 3 },
      "/send-verification-email": { window: 300, max: 3 },
      "/two-factor/*": { window: 60, max: 10 },
    },
  },
  advanced: {
    ipAddress: { ipAddressHeaders: ["x-forwarded-for", "x-real-ip"] },
  },
  plugins: [
    twoFactor({ issuer: brand.name }),
    magicLink({
      expiresIn: 600,
      disableSignUp: true,
      sendMagicLink: async ({ email, url }) => {
        const mail = await magicLinkEmail({ url, locale: localeFromUrl(url) });
        await sendEmail({ to: email, ...mail });
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
