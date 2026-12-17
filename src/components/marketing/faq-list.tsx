import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/content/faq";
import { localized } from "@/lib/registration/fields";

export function FaqList({ items, locale }: { items: FaqItem[]; locale: string }) {
  return (
    <div className="divide-y divide-ink-200/70 overflow-hidden rounded-[1.5rem] border border-ink-200/60 bg-white shadow-soft">
      {items.map((item) => (
        <details key={item.id} id={item.id} className="group px-5 py-1 open:bg-ink-50/50 sm:px-6 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium text-ink-900">
            {localized(item.q, locale)}
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink-100 text-ink-500 transition-transform duration-300 group-open:rotate-180">
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </span>
          </summary>
          <p className="pb-5 leading-relaxed text-ink-600">{localized(item.a, locale)}</p>
        </details>
      ))}
    </div>
  );
}
