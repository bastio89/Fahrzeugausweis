import { afterEach, describe, expect, it, vi } from "vitest";
import { parseConversion, postbackSecret, verifyPostbackSecret } from "@/lib/offers/conversions";
import { parseReportBody, syncConversions } from "@/lib/offers/sync";

afterEach(() => vi.unstubAllEnvs());

const NOW = new Date("2026-12-17T10:00:00Z");
const CLICK = "0b9f6a52-3c1d-4a8e-9a37-2f1b6c7d8e90";

describe("postback parsing", () => {
  it("reads a sale in CHF with our click id", () => {
    const r = parseConversion(new URLSearchParams({ subid: CLICK, txid: "T-1", type: "sale", status: "approved", commission: "40.50" }), NOW);
    expect(r).toEqual({
      ok: true,
      value: {
        clickId: CLICK,
        externalId: "T-1",
        type: "sale",
        status: "approved",
        commissionChf: 40.5,
        currency: "CHF",
        amountOriginal: null,
        occurredAt: NOW,
        raw: { subid: CLICK, txid: "T-1", type: "sale", status: "approved", commission: "40.50" },
      },
    });
  });

  it("defaults to a pending sale and maps status names of networks", () => {
    const r = parseConversion({ txid: "T-2", status: "Confirmed" }, NOW);
    expect(r.ok && r.value).toMatchObject({ type: "sale", status: "approved", commissionChf: null, clickId: null });
    expect(parseConversion({ txid: "T-3", status: "declined" }, NOW)).toMatchObject({ value: { status: "rejected" } });
    expect(parseConversion({ txid: "T-4" }, NOW)).toMatchObject({ value: { status: "pending" } });
  });

  it("keeps foreign currencies apart from CHF", () => {
    const r = parseConversion({ txid: "T-5", commission: "12,30", currency: "eur" }, NOW);
    expect(r.ok && r.value).toMatchObject({ commissionChf: null, currency: "EUR", amountOriginal: 12.3 });
  });

  it("drops an invalid click id but keeps the conversion", () => {
    const r = parseConversion({ txid: "T-6", subid: "not-a-uuid" }, NOW);
    expect(r.ok && r.value.clickId).toBeNull();
  });

  it("rejects nonsense", () => {
    expect(parseConversion({}, NOW)).toEqual({ ok: false, error: "txid" });
    expect(parseConversion({ txid: "a b" }, NOW)).toEqual({ ok: false, error: "txid" });
    expect(parseConversion({ txid: "T", type: "click" }, NOW)).toEqual({ ok: false, error: "type" });
    expect(parseConversion({ txid: "T", status: "maybe" }, NOW)).toEqual({ ok: false, error: "status" });
    expect(parseConversion({ txid: "T", commission: "-1" }, NOW)).toEqual({ ok: false, error: "commission" });
    expect(parseConversion({ txid: "T", currency: "SWISS" }, NOW)).toEqual({ ok: false, error: "currency" });
    expect(parseConversion({ txid: "T", occurred_at: "2030-01-01" }, NOW)).toEqual({ ok: false, error: "occurred_at" });
  });

  it("keeps no other parameters (no personal data in raw)", () => {
    const r = parseConversion({ txid: "T-7", email: "kim@example.ch", name: "Kim", secret: "s3cret", ip: "1.2.3.4" }, NOW);
    expect(r.ok && r.value.raw).toEqual({ txid: "T-7" });
  });
});

describe("postback secret", () => {
  it("uses the configured secret, the mock partner a derived one", () => {
    vi.stubEnv("OFFERS_SIGNING_SECRET", "test-secret");
    vi.stubEnv("OFFER_PORTAL_POSTBACK_SECRET", "portal-secret");
    expect(postbackSecret({ id: "portal", network: "generic" })).toBe("portal-secret");
    expect(postbackSecret({ id: "other", network: "generic" })).toBeNull();
    expect(postbackSecret({ id: "mock", network: "mock" })).toMatch(/^[\w-]{40,}$/);
    expect(verifyPostbackSecret({ id: "portal", network: "generic" }, "portal-secret")).toBe(true);
    expect(verifyPostbackSecret({ id: "portal", network: "generic" }, "portal-secreT")).toBe(false);
    expect(verifyPostbackSecret({ id: "portal", network: "generic" }, null)).toBe(false);
    expect(verifyPostbackSecret({ id: "other", network: "generic" }, "")).toBe(false);
  });
});

describe("daily reconciliation", () => {
  it("reads report bodies as a list or { conversions }", () => {
    expect(parseReportBody([{ txid: "A", commission: 12 }, "x", null])).toEqual([{ txid: "A", commission: "12" }]);
    expect(parseReportBody({ conversions: [{ txid: "B", nested: { a: 1 } }] })).toEqual([{ txid: "B" }]);
    expect(parseReportBody({ error: "nope" })).toEqual([]);
  });

  it("skips without a partner or without a report interface", async () => {
    expect(await syncConversions(NOW, {} as never)).toEqual({ partner: null, skipped: "no_partner" });
    expect(await syncConversions(NOW, { OFFERS_CAR_INSURANCE_PARTNER: "mock" } as never)).toEqual({ partner: "mock", skipped: "no_report_api" });
    const env = { OFFERS_CAR_INSURANCE_PARTNER: "portal", OFFER_PORTAL_URL_DE: "https://track.example.net/" } as never;
    expect(await syncConversions(NOW, env, async () => null)).toEqual({ partner: "portal", skipped: "no_report_api" });
  });

  it("counts invalid report rows", async () => {
    const env = { OFFERS_CAR_INSURANCE_PARTNER: "portal", OFFER_PORTAL_URL_DE: "https://track.example.net/" } as never;
    const fetcher = vi.fn(async () => [{ txid: "" }, { txid: "T", status: "??" }]);
    expect(await syncConversions(NOW, env, fetcher)).toEqual({ partner: "portal", fetched: 2, created: 0, updated: 0, invalid: 2 });
    expect(fetcher).toHaveBeenCalledWith(expect.objectContaining({ id: "portal" }), new Date("2026-08-19T10:00:00Z"), env);
  });
});
