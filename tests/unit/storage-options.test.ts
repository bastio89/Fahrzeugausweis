import { describe, expect, it } from "vitest";
import { pathStyleFor } from "@/lib/storage";

describe("Objektspeicher-URLs", () => {
  const supabase = "https://tvuniwtrgzaokwabkuso.storage.supabase.co/storage/v1/s3";

  it("nutzt bei Supabase immer Pfad-URLs, auch ohne oder mit falschem Schalter", () => {
    expect(pathStyleFor(undefined, supabase)).toBe(true);
    expect(pathStyleFor("false", supabase)).toBe(true);
  });

  it("folgt sonst dem Schalter, auch bei anderer Schreibweise", () => {
    expect(pathStyleFor("TRUE", "http://localhost:9000")).toBe(true);
    expect(pathStyleFor("1", "http://localhost:9000")).toBe(true);
    expect(pathStyleFor(undefined, "http://localhost:9000")).toBe(false);
    expect(pathStyleFor(undefined, undefined)).toBe(false);
    expect(pathStyleFor("true", "kein url")).toBe(true);
  });
});
