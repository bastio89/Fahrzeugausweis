"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Translucent header that adapts to what scrolls underneath it.
 * Sections marked with data-header-theme="dark" switch the header to light text;
 * once the page has scrolled, the bar gets its glass material.
 */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  // null until measured: CSS then guesses from data-header-start on the page (no flash before hydration)
  const [dark, setDark] = useState<boolean | null>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const header = ref.current;
      if (!header) return;
      const probe = header.getBoundingClientRect().height / 2;
      setScrolled(window.scrollY > 8);
      let overDark = false;
      document.querySelectorAll<HTMLElement>("[data-header-theme='dark']").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top <= probe && r.bottom >= probe) overDark = true;
      });
      setDark(overDark);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header
      ref={ref}
      data-theme={dark === null ? "auto" : dark ? "dark" : "light"}
      data-scrolled={scrolled ? "true" : "false"}
      className={cn(
        "site-header group/header sticky top-0 z-40 no-print transition-[background-color,box-shadow,color] duration-300",
        dark ? "text-white" : "text-ink-900",
        scrolled && !dark && "glass-chrome shadow-[0_1px_0_rgb(15_18_22/0.06)]",
        scrolled && dark && "glass-dark border-x-0 border-t-0",
        !scrolled && "bg-transparent",
      )}
    >
      {children}
    </header>
  );
}
