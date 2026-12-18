import { describe, expect, it } from "vitest";
import { hashInviteToken, INVITE_DAYS, normalizeEmail } from "@/lib/vehicles/access";
import { PLANS } from "@/lib/plans";

describe("household sharing", () => {
  it("compares invited addresses without case and spaces", () => {
    expect(normalizeEmail("  Max.Muster@Example.CH ")).toBe("max.muster@example.ch");
  });

  it("stores only a hash of the invitation token", () => {
    const token = "A".repeat(43);
    expect(hashInviteToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashInviteToken(token)).toBe(hashInviteToken(token));
    expect(hashInviteToken(token)).not.toBe(hashInviteToken("B".repeat(43)));
    expect(hashInviteToken(token)).not.toContain(token);
  });

  it("is a Plus and Pro feature with a few places per vehicle", () => {
    expect(PLANS.free.limits.householdMembers).toBe(0);
    expect(PLANS.plus.limits.householdMembers).toBe(3);
    expect(PLANS.pro.limits.householdMembers).toBe(5);
    expect(INVITE_DAYS).toBe(14);
  });
});
