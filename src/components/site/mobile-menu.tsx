"use client";

import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { LocaleSwitcher } from "./locale-switcher";

/** Full-height sheet that drops from the header (same path in and out). */
export function MobileMenu({
  links,
  label,
  loginLabel,
  registerLabel,
}: {
  links: { href: string; label: string }[];
  label: string;
  loginLabel: string;
  registerLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close when the route changes
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="pressable relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-current/8"
      >
        <span aria-hidden="true" className="relative block h-3.5 w-[1.125rem]">
          <span
            className={cn(
              "absolute left-0 top-[3px] h-[1.5px] w-full rounded-full bg-current transition-transform duration-300 ease-[var(--ease-out-soft)]",
              open && "translate-y-[3.75px] rotate-45",
            )}
          />
          <span
            className={cn(
              "absolute bottom-[3px] left-0 h-[1.5px] w-full rounded-full bg-current transition-transform duration-300 ease-[var(--ease-out-soft)]",
              open && "-translate-y-[3.75px] -rotate-45",
            )}
          />
        </span>
      </button>
      <div
        id="mobile-menu"
        hidden={!open}
        className="glass-chrome fixed inset-x-0 top-16 bottom-0 z-40 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] text-ink-900 motion-safe:animate-[sheet-in_320ms_var(--ease-out-soft)]"
      >
        <nav aria-label={label} className="flex flex-col pt-4">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="group flex items-center justify-between border-b border-ink-200/70 py-4 text-[1.375rem] font-semibold tracking-[-0.02em] text-ink-900"
            >
              {l.label}
              <ChevronRight className="h-5 w-5 text-ink-400 transition-transform group-active:translate-x-0.5" aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <div className="mt-8 grid grid-cols-2 gap-3">
          <Link
            href="/login"
            onClick={() => setOpen(false)}
            className="pressable inline-flex h-12 items-center justify-center rounded-full border border-ink-200 bg-white font-semibold text-ink-900"
          >
            {loginLabel}
          </Link>
          <Link
            href="/register"
            onClick={() => setOpen(false)}
            className="pressable inline-flex h-12 items-center justify-center rounded-full bg-brand-700 font-semibold text-white"
          >
            {registerLabel}
          </Link>
        </div>
        <LocaleSwitcher className="mt-8 justify-center" />
      </div>
    </div>
  );
}
