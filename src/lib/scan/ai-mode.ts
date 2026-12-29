import { isLiveDeployment } from "@/lib/deployment";

export type AiMode = "openai" | "mock" | "none";

/**
 * AI_PROVIDER = openai | mock | none. "none": nur Texterkennung im Browser, keine KI.
 * The mock returns sample values, so the live deployment falls back to "none" instead.
 */
export function aiMode(): AiMode {
  const v = process.env.AI_PROVIDER;
  if (v === "openai" || v === "none") return v;
  return isLiveDeployment() ? "none" : "mock";
}
