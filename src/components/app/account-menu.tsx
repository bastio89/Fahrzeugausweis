"use client";

import { ChevronsUpDown, Mail, Settings } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PopoverPanel, usePopover } from "@/components/ui/popover";
import { LanguageOptions } from "@/components/site/language-options";
import { cn } from "@/lib/utils";
import { LogoutButton } from "./user-menu";

function Avatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(160deg,#173a40,#0a1d21)] text-xs font-semibold text-white",
        className,
      )}
    >
      {initials}
    </span>
  );
}

/**
 * Account menu of the app: settings, the language (for app, emails and reminders) and logout.
 * In the sidebar it opens from the name; on phones from the avatar, as a sheet.
 */
export function AccountMenu({ name, email, initials, variant }: { name: string; email: string; initials: string; variant: "sidebar" | "avatar" }) {
  const t = useTranslations("nav");
  const c = useTranslations("common");
  const { triggerProps, panelProps, close } = usePopover(variant === "sidebar" ? { side: "top", align: "start" } : { side: "bottom", align: "end" });

  const row = "pressable flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[0.9375rem] font-medium text-ink-800 outline-none hover:bg-ink-900/[0.05] focus-visible:bg-ink-900/[0.05] focus-visible:ring-2 focus-visible:ring-brand-500/60";

  return (
    <>
      {variant === "sidebar" ? (
        <button
          {...triggerProps}
          className="pressable flex w-full items-center gap-3 rounded-2xl px-1.5 py-1.5 text-left hover:bg-ink-900/[0.04] aria-expanded:bg-white aria-expanded:shadow-soft"
        >
          <Avatar initials={initials} />
          <span className="min-w-0 flex-1">
            <span className="sr-only">{t("account")}: </span>
            <span className="block truncate text-sm font-semibold text-ink-900">{name}</span>
            <span className="block truncate text-xs text-ink-500">{email}</span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
        </button>
      ) : (
        <button
          {...triggerProps}
          aria-label={t("account")}
          title={t("account")}
          className="pressable inline-flex h-10 w-10 items-center justify-center rounded-full aria-expanded:ring-[3px] aria-expanded:ring-brand-500/35"
        >
          <Avatar initials={initials} className="h-8 w-8 text-[0.6875rem]" />
        </button>
      )}

      <PopoverPanel {...panelProps} aria-label={t("account")} className="sm:w-64">
        {/* The sidebar trigger already shows who is signed in */}
        <div className={cn("flex items-center gap-3 px-3 pt-1 pb-3", variant === "sidebar" && "sm:hidden")}>
          <Avatar initials={initials} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink-900">{name}</p>
            <p className="truncate text-xs text-ink-500">{email}</p>
          </div>
        </div>
        <Link href="/app/settings" onClick={close} className={row}>
          <Settings className="h-[1.125rem] w-[1.125rem] text-ink-500" aria-hidden="true" />
          {t("settings")}
        </Link>
        <div className="my-1.5 h-px bg-ink-900/[0.07]" />
        <nav aria-label={c("language")}>
          <p className="px-3 pt-1 pb-1.5 text-xs font-semibold tracking-[0.08em] text-ink-500 uppercase">{c("language")}</p>
          <LanguageOptions />
          <p className="flex items-start gap-2 px-3 pt-2 pb-1 text-xs leading-snug text-ink-500">
            <Mail className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {c("languageAlsoEmails")}
          </p>
        </nav>
        <div className="my-1.5 h-px bg-ink-900/[0.07]" />
        <LogoutButton className={cn(row, "h-auto justify-start rounded-xl text-red-700 hover:bg-red-50 hover:text-red-800 focus-visible:bg-red-50")} />
      </PopoverPanel>
    </>
  );
}
