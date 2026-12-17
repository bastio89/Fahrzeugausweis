"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Checkbox } from "@/components/ui/form";
import { buttonClasses } from "@/components/ui/button";

type Choice = { href: string; label: string; testId: string };

/** The two ways on the hand-off page; «Meine Wahl merken» adds remember=1 to the signed link. */
export function HandoffChoices({ withData, without, rememberLabel }: { withData: Choice | null; without: Choice; rememberLabel: string | null }) {
  const [remember, setRemember] = useState(false);
  const href = (c: Choice) => (remember ? `${c.href}&remember=1` : c.href);
  return (
    <div className="space-y-3">
      {withData && (
        <a href={href(withData)} target="_blank" rel="sponsored noopener" className={buttonClasses("primary", "md", "w-full")} data-testid={withData.testId}>
          {withData.label}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      )}
      <a
        href={href(without)}
        target="_blank"
        rel="sponsored noopener"
        className={buttonClasses(withData ? "outline" : "primary", "md", "w-full")}
        data-testid={without.testId}
      >
        {without.label}
        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
      </a>
      {rememberLabel && (
        <label className="flex items-center gap-3 text-sm text-ink-700">
          <Checkbox name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          {rememberLabel}
        </label>
      )}
    </div>
  );
}
