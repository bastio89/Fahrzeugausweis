import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("keeps a custom type-scale size next to a text colour", () => {
    expect(cn("text-headline", "text-ink-950")).toBe("text-headline text-ink-950");
    expect(cn("text-display text-white", "text-eyebrow")).toBe("text-white text-eyebrow");
  });

  it("still lets a later size override an earlier one", () => {
    expect(cn("text-headline", "text-sm")).toBe("text-sm");
    expect(cn("text-sm", "text-title")).toBe("text-title");
  });
});
