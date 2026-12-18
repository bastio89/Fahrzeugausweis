import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { OfferLink } from "@/lib/offers/service";

/**
 * Button or link to an offer. A remembered choice goes straight to /api/offers/go: a plain
 * <a> (no next/link, so prefetching never records a click), new tab, marked as sponsored.
 */
export function OfferCta({ link, className, children, testId }: { link: OfferLink; className?: string; children: ReactNode; testId?: string }) {
  if (link.direct) {
    return (
      <a href={link.href} target="_blank" rel="sponsored noopener" className={className} data-testid={testId}>
        {children}
      </a>
    );
  }
  return (
    <Link href={link.href} className={className} data-testid={testId}>
      {children}
    </Link>
  );
}
