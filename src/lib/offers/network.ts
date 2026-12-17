import type { Locale } from "@/i18n/routing";
import type { Partner } from "./partners";

/**
 * Builds the partner URL: the configured tracking link plus our click id as sub-id and,
 * only with the user's choice, the allowed prefill parameters. Parameters already in the
 * configured link are kept; ours cannot overwrite the sub-id.
 */
export function buildPartnerUrl(partner: Partner, opts: { clickId: string; locale: Locale; params?: Record<string, string> }): string {
  const url = new URL(partner.urls[opts.locale] ?? partner.urls.de);
  for (const [k, v] of Object.entries(opts.params ?? {})) {
    if (k !== partner.subIdParam) url.searchParams.set(k, v);
  }
  url.searchParams.set(partner.subIdParam, opts.clickId);
  return url.toString();
}
