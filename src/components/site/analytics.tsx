import Script from "next/script";

/**
 * Optional cookie-free analytics (e.g. a self-hosted or Swiss-hosted Plausible-
 * compatible script). Only rendered when NEXT_PUBLIC_ANALYTICS_SCRIPT is set.
 * Remember to add its origin to the CSP in next.config.ts.
 */
export function AnalyticsScript() {
  const src = process.env.NEXT_PUBLIC_ANALYTICS_SCRIPT;
  const domain = process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN;
  if (!src) return null;
  return <Script src={src} data-domain={domain} strategy="afterInteractive" />;
}
