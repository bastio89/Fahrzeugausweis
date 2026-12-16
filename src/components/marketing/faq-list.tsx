import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/content/faq";
import { localized } from "@/lib/registration/fields";

export function FaqList({ items, locale }: { items: FaqItem[]; locale: string }) {
  return (
    <div className="divide-y divide-ink-200 rounded-2xl border border-ink-200 bg-white">
      {items.map((item) => (
        <details key={item.id} id={item.id} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink-900">
            {localized(item.q, locale)}
            <ChevronDown className="h-5 w-5 shrink-0 text-ink-400 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="mt-3 text-ink-600">{localized(item.a, locale)}</p>
        </details>
      ))}
    </div>
  );
}
