import { afterEach, describe, expect, it, vi } from "vitest";
import { isDataSharingMode, offersEnabled, offerWindowDays } from "@/lib/offers/config";

afterEach(() => vi.unstubAllEnvs());

describe("offers config", () => {
  it("is off unless OFFERS_ENABLED is exactly true", () => {
    vi.stubEnv("OFFERS_ENABLED", "");
    expect(offersEnabled()).toBe(false);
    vi.stubEnv("OFFERS_ENABLED", "1");
    expect(offersEnabled()).toBe(false);
    vi.stubEnv("OFFERS_ENABLED", "true");
    expect(offersEnabled()).toBe(true);
  });

  it("uses a 60-day window by default and rejects nonsense", () => {
    vi.stubEnv("OFFERS_WINDOW_DAYS", "");
    expect(offerWindowDays()).toBe(60);
    vi.stubEnv("OFFERS_WINDOW_DAYS", "45");
    expect(offerWindowDays()).toBe(45);
    for (const bad of ["0", "-3", "1.5", "abc", "400"]) {
      vi.stubEnv("OFFERS_WINDOW_DAYS", bad);
      expect(offerWindowDays()).toBe(60);
    }
  });

  it("knows the data sharing modes", () => {
    expect(isDataSharingMode("ask")).toBe(true);
    expect(isDataSharingMode("always")).toBe(true);
    expect(isDataSharingMode("never")).toBe(true);
    expect(isDataSharingMode("sometimes")).toBe(false);
    expect(isDataSharingMode(null)).toBe(false);
  });
});
