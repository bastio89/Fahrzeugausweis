import { afterEach, describe, expect, it, vi } from "vitest";
import { offerState, showSwitchPrompt } from "@/lib/offers/eligibility";
import { buildPrefill, NEVER_SHARED, PREFILL_FIELDS, prefillValue, type PrefillSource } from "@/lib/offers/handoff";
import { buildPartnerUrl } from "@/lib/offers/network";
import { activePartner, partnerById, supportsPrefill } from "@/lib/offers/partners";
import { sign, verify } from "@/lib/offers/signing";

vi.mock("@/lib/db", () => ({ db: {}, schema: {} }));

afterEach(() => vi.unstubAllEnvs());

const policy = { insuranceCompany: "Muster", insuranceRenewalDate: "2027-01-01", insuranceNoticeMonths: 3 };
const on = { enabled: true, offersInApp: true, windowDays: 60 };

describe("offer window", () => {
  it("is off without the switch, a partner or with in-app offers off", () => {
    expect(offerState(policy, { ...on, enabled: false, today: "2026-09-01" })).toEqual({ kind: "none" });
    expect(offerState(policy, { ...on, offersInApp: false, today: "2026-09-01" })).toEqual({ kind: "none" });
  });

  it("asks for the insurance when it is missing", () => {
    const empty = { insuranceCompany: null, insuranceRenewalDate: null, insuranceNoticeMonths: null };
    expect(offerState(empty, { ...on, today: "2026-09-01" })).toEqual({ kind: "missing" });
  });

  it("opens 60 days before the last day to give notice and closes after it", () => {
    // Renewal 1.1.2027, 3 months notice: last day 1.10.2026
    expect(offerState(policy, { ...on, today: "2026-08-01" })).toEqual({ kind: "link", noticeDate: "2026-10-01", dismissed: false });
    expect(offerState(policy, { ...on, today: "2026-08-02" })).toEqual({ kind: "window", noticeDate: "2026-10-01", daysLeft: 60 });
    expect(offerState(policy, { ...on, today: "2026-10-01" })).toEqual({ kind: "window", noticeDate: "2026-10-01", daysLeft: 0 });
    // The day after, the next notice date is a year later
    expect(offerState(policy, { ...on, today: "2026-10-02" })).toEqual({ kind: "link", noticeDate: "2027-10-01", dismissed: false });
  });

  it("works across the turn of the year and with a shorter window", () => {
    const march = { ...policy, insuranceRenewalDate: "2027-03-01" }; // notice 1.12.2026
    expect(offerState(march, { ...on, today: "2026-11-15" })).toEqual({ kind: "window", noticeDate: "2026-12-01", daysLeft: 16 });
    expect(offerState(march, { ...on, windowDays: 10, today: "2026-11-15" })).toMatchObject({ kind: "link" });
  });

  it("only shows a link without a notice period", () => {
    expect(offerState({ ...policy, insuranceNoticeMonths: 0 }, { ...on, today: "2026-09-01" })).toEqual({
      kind: "link",
      noticeDate: null,
      dismissed: false,
    });
    expect(offerState({ ...policy, insuranceRenewalDate: null }, { ...on, today: "2026-09-01" })).toMatchObject({ kind: "link", noticeDate: null });
  });

  it("«Nicht jetzt» lasts until the end of the current window", () => {
    expect(offerState(policy, { ...on, dismissedUntil: "2026-10-01", today: "2026-09-15" })).toEqual({
      kind: "link",
      noticeDate: "2026-10-01",
      dismissed: true,
    });
    expect(offerState(policy, { ...on, dismissedUntil: "2026-10-01", today: "2027-09-15" })).toMatchObject({ kind: "window", daysLeft: 16 });
  });

  it("asks «Gewechselt?» for 30 days after a click, once", () => {
    expect(showSwitchPrompt(null, false, "2026-09-01")).toBe(false);
    expect(showSwitchPrompt("2026-09-01", false, "2026-09-01")).toBe(true);
    expect(showSwitchPrompt("2026-09-01", false, "2026-10-01")).toBe(true);
    expect(showSwitchPrompt("2026-09-01", false, "2026-10-02")).toBe(false);
    expect(showSwitchPrompt("2026-09-01", true, "2026-09-05")).toBe(false);
  });
});

const car: PrefillSource & Record<string, unknown> = {
  makeModel: "VW Golf 1.5 TSI",
  firstRegistration: "2021-03-15",
  typeApproval: "1VB123",
  vehicleType: "pw",
  fuelType: "petrol",
  powerKw: "110.0",
  displacementCcm: 1498,
  insuranceCompany: "Muster Versicherung",
  insuranceCoverage: "partial",
  insuranceRenewalDate: "2027-01-01",
  // never handed over
  plateCanton: "ZH",
  plateNumber: "123456",
  stammnummer: "123.456.789",
  vin: "WVWZZZ1KZAW000001",
  insurancePremiumChf: "1240.00",
  nickname: "Familienauto",
};

describe("hand-off data", () => {
  const all = Object.fromEntries(PREFILL_FIELDS.map((f) => [f, `p_${f}`]));

  it("hands over exactly the mapped, non-empty fields", () => {
    const { params, fields } = buildPrefill(car, { makeModel: "make", firstRegistration: "reg" });
    expect(params).toEqual({ make: "VW Golf 1.5 TSI", reg: "2021-03" });
    expect(fields).toEqual(["makeModel", "firstRegistration"]);
    expect(buildPrefill({ ...car, makeModel: null }, { makeModel: "make" })).toEqual({ params: {}, fields: [] });
  });

  it("never contains plate, Stammnummer, VIN, premium or nickname, whatever the mapping says", () => {
    const evil = { ...all, plateNumber: "plate", stammnummer: "stamm", vin: "vin", insurancePremiumChf: "premium", nickname: "nick" };
    const { params } = buildPrefill(car, evil as never);
    const values = Object.values(params).join("|");
    for (const key of NEVER_SHARED) {
      expect(params).not.toHaveProperty(key);
      const v = car[key];
      if (typeof v === "string") expect(values).not.toContain(v);
    }
    expect(Object.keys(params)).toHaveLength(PREFILL_FIELDS.length);
  });

  it("normalises values", () => {
    expect(prefillValue(car, "powerKw")).toBe("110");
    expect(prefillValue({ ...car, powerKw: "0" }, "powerKw")).toBeNull();
    expect(prefillValue(car, "displacementCcm")).toBe("1498");
    expect(prefillValue({ ...car, makeModel: "  " }, "makeModel")).toBeNull();
  });
});

describe("partners and links", () => {
  it("has no partner unless one is configured", () => {
    expect(activePartner("car_insurance", {} as NodeJS.ProcessEnv)).toBeNull();
    expect(activePartner("car_insurance", { OFFERS_CAR_INSURANCE_PARTNER: "../x" } as never)).toBeNull();
  });

  it("knows the built-in mock partner", () => {
    const p = activePartner("car_insurance", { OFFERS_CAR_INSURANCE_PARTNER: "mock" } as never)!;
    expect(p.network).toBe("mock");
    expect(supportsPrefill(p)).toBe(true);
    expect(partnerById("mock", {} as never)).toBeNull(); // postbacks for the mock only while it is active
  });

  it("reads a live partner from the environment, https only, without prefill", () => {
    const env = {
      OFFERS_CAR_INSURANCE_PARTNER: "portal",
      OFFER_PORTAL_URL_DE: "https://track.example.net/c?id=1&lang=de",
      OFFER_PORTAL_URL_FR: "https://track.example.net/c?id=1&lang=fr",
      OFFER_PORTAL_URL_IT: "http://insecure.example.net/",
      OFFER_PORTAL_NAME: "Portal",
      OFFER_PORTAL_SUBID_PARAM: "sub1",
    } as never;
    const p = activePartner("car_insurance", env)!;
    expect(p).toMatchObject({ id: "portal", name: "Portal", network: "generic", subIdParam: "sub1" });
    expect(p.urls.it).toBe(p.urls.de); // http is rejected, falls back to DE
    expect(supportsPrefill(p)).toBe(false);
    expect(activePartner("car_insurance", { OFFERS_CAR_INSURANCE_PARTNER: "portal", OFFER_PORTAL_URL_DE: "http://x.example" } as never)).toBeNull();
  });

  it("builds the partner URL with the click id as sub-id in the right language", () => {
    const p = activePartner("car_insurance", {
      OFFERS_CAR_INSURANCE_PARTNER: "portal",
      OFFER_PORTAL_URL_DE: "https://track.example.net/c?id=1&lang=de",
      OFFER_PORTAL_URL_FR: "https://track.example.net/c?id=1&lang=fr",
    } as never)!;
    const url = new URL(buildPartnerUrl(p, { clickId: "click-1", locale: "fr", params: { subid: "evil", make: "VW" } }));
    expect(url.host).toBe("track.example.net");
    expect(url.searchParams.get("lang")).toBe("fr");
    expect(url.searchParams.get("id")).toBe("1");
    expect(url.searchParams.get("subid")).toBe("click-1");
    expect(url.searchParams.get("make")).toBe("VW");
  });
});

describe("signed links", () => {
  it("verifies only the same purpose and value", () => {
    vi.stubEnv("OFFERS_SIGNING_SECRET", "test-secret");
    const s = sign("handoff", "u1:v1");
    expect(verify("handoff", "u1:v1", s)).toBe(true);
    expect(verify("handoff", "u1:v2", s)).toBe(false);
    expect(verify("unsubscribe", "u1:v1", s)).toBe(false);
    expect(verify("handoff", "u1:v1", null)).toBe(false);
    expect(verify("handoff", "u1:v1", "x")).toBe(false);
  });

  it("signs the unsubscribe link of the offer e-mails per user", async () => {
    vi.stubEnv("OFFERS_SIGNING_SECRET", "test-secret");
    vi.stubEnv("APP_URL", "https://app.example.ch");
    const { unsubscribeUrl } = await import("@/lib/offers/email");
    const url = new URL(unsubscribeUrl("user-1", "fr"));
    expect(url.origin + url.pathname).toBe("https://app.example.ch/api/offers/unsubscribe");
    expect(url.searchParams.get("u")).toBe("user-1");
    expect(url.searchParams.get("locale")).toBe("fr");
    expect(verify("unsubscribe", "user-1", url.searchParams.get("s"))).toBe(true);
    expect(verify("unsubscribe", "user-2", url.searchParams.get("s"))).toBe(false);
  });
});
