"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

/** Read-only value with a copy button, e.g. a secret link. Selecting the field also works without the clipboard API. */
export function CopyField({ value, label, copyLabel, copiedLabel, className }: { value: string; label: string; copyLabel: string; copiedLabel: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className={cn("flex items-center gap-1.5 rounded-2xl border border-ink-200 bg-ink-50 p-1 pl-3", className)}>
      <input
        readOnly
        value={value}
        aria-label={label}
        onFocus={(e) => e.currentTarget.select()}
        className="min-w-0 flex-1 truncate bg-transparent font-mono text-xs text-ink-700 outline-none"
      />
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {
            // no clipboard permission: the field is selectable instead
          }
        }}
        className="pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold text-ink-900 shadow-soft hover:bg-ink-50"
      >
        {copied ? <Check className="h-4 w-4 text-brand-700" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        <span aria-live="polite">{copied ? copiedLabel : copyLabel}</span>
      </button>
    </div>
  );
}
