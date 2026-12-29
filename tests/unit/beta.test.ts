import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { brand } from "@/config/brand";
import { faqItems } from "@/content/faq";
import { privacyDoc, termsDoc, type LegalDoc } from "@/content/legal";
import { billingMode, withBetaPlan } from "@/lib/billing/mode";
import { emailReady, sendEmail } from "@/lib/email";
import { aiMode } from "@/lib/scan/ai-mode";

const insert = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: { insert }, schema: { emailOutbox: {} } }));

const LOCALES = ["de", "fr", "it", "en"] as const;

function texts(doc: LegalDoc): string[] {
  return doc.sections.flatMap((s) => [...s.paragraphs, ...(s.list ?? [])]).flatMap((l) => LOCALES.map((k) => l[k]));
}

beforeEach(() => {
  for (const k of ["APP_ENV", "VERCEL_ENV", "BILLING_MODE", "AI_PROVIDER", "EMAIL_DRIVER", "SMTP_HOST"]) vi.stubEnv(k, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  insert.mockReset();
});

describe("billing mode", () => {
  it("is the test mode locally and in previews", () => {
    expect(billingMode()).toBe("mock");
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(billingMode()).toBe("mock");
  });

  it("never gives away plans in test mode on the live deployment", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(billingMode()).toBe("beta");
    vi.stubEnv("BILLING_MODE", "mock");
    expect(billingMode()).toBe("beta");
    vi.stubEnv("BILLING_MODE", "stripe");
    expect(billingMode()).toBe("stripe");
  });

  it("gives everyone Plus during the beta and keeps a higher plan", () => {
    expect(withBetaPlan("free")).toBe("free");
    vi.stubEnv("BILLING_MODE", "beta");
    expect(withBetaPlan("free")).toBe("plus");
    expect(withBetaPlan("plus")).toBe("plus");
    expect(withBetaPlan("pro")).toBe("pro");
  });
});

describe("stand-ins on the live deployment", () => {
  it("uses no sample AI values", () => {
    expect(aiMode()).toBe("mock");
    vi.stubEnv("APP_ENV", "production");
    expect(aiMode()).toBe("none");
    vi.stubEnv("AI_PROVIDER", "openai");
    expect(aiMode()).toBe("openai");
  });

  it("does not pretend to send emails without SMTP", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    expect(emailReady()).toBe(false);
    await expect(sendEmail({ to: "a@example.ch", subject: "s", html: "h", text: "t" })).rejects.toThrow(/EMAIL_DRIVER=smtp/);
    expect(insert).not.toHaveBeenCalled();
    vi.stubEnv("EMAIL_DRIVER", "smtp");
    expect(emailReady()).toBe(false);
    vi.stubEnv("SMTP_HOST", "smtp.example.ch");
    expect(emailReady()).toBe(true);
  });
});

describe("legal texts", () => {
  it.each(["beta", "stripe"])("have no placeholders left (%s)", (mode) => {
    vi.stubEnv("BILLING_MODE", mode);
    for (const provider of ["none", "openai"]) {
      vi.stubEnv("AI_PROVIDER", provider);
      expect([...texts(privacyDoc()), ...texts(termsDoc())].filter((t) => /[[\]]/.test(t))).toEqual([]);
    }
  });

  it("name the services that are really in use", () => {
    vi.stubEnv("BILLING_MODE", "beta");
    vi.stubEnv("AI_PROVIDER", "none");
    const beta = texts(privacyDoc()).join("\n");
    expect(beta).toContain(brand.processors.email.name);
    expect(beta).toContain("KI-Texterkennung: zurzeit nicht im Einsatz.");
    expect(beta).not.toContain("Zahlungen: Stripe");

    vi.stubEnv("BILLING_MODE", "stripe");
    vi.stubEnv("AI_PROVIDER", "openai");
    const live = texts(privacyDoc()).join("\n");
    expect(live).toContain("Zahlungen: Stripe");
    expect(live).not.toContain("zurzeit nicht im Einsatz");
  });

  it("explain the beta only during the beta", () => {
    vi.stubEnv("BILLING_MODE", "beta");
    expect(texts(termsDoc()).some((t) => t.startsWith("Während der Beta"))).toBe(true);
    expect(faqItems().map((f) => f.id)).toContain("beta");
    expect(faqItems().map((f) => f.id)).not.toContain("cancel");
    vi.stubEnv("BILLING_MODE", "stripe");
    expect(texts(termsDoc()).some((t) => t.startsWith("Während der Beta"))).toBe(false);
    expect(faqItems().map((f) => f.id)).toContain("cancel");
    expect(faqItems().map((f) => f.id)).not.toContain("beta");
  });
});
