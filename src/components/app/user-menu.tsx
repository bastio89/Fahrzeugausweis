"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export function LogoutButton({ compact = false, className }: { compact?: boolean; className?: string }) {
  const t = useTranslations("nav");
  const locale = useLocale();
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={compact ? t("logout") : undefined}
      title={compact ? t("logout") : undefined}
      className={cn(
        "pressable inline-flex items-center gap-2 rounded-full text-sm font-medium text-ink-600 hover:bg-ink-900/5 hover:text-ink-900 disabled:opacity-50",
        compact ? "h-10 w-10 justify-center" : "h-10 px-3",
        className,
      )}
      onClick={async () => {
        setPending(true);
        await authClient.signOut();
        // Full reload on purpose: the session cookie changed, all server components must re-render.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/${locale}`);
      }}
    >
      <LogOut className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
      {!compact && <span>{t("logout")}</span>}
    </button>
  );
}
