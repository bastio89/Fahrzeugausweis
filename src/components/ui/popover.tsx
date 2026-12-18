"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Side = "top" | "bottom";
type Align = "start" | "end";

const focusable = "a[href], button:not(:disabled), input:not(:disabled)";

/**
 * A native popover (top layer) tied to a trigger button. The browser brings light dismiss,
 * Escape and focus return; the top layer also lets the glass material blur the page even when
 * the trigger sits inside a bar with backdrop-filter.
 * From 640px the panel hangs at its trigger (`side`, `align`); on phones it is a bottom sheet.
 */
export function usePopover({ side = "bottom", align = "end" }: { side?: Side; align?: Align } = {}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Fixed coordinates from the trigger; no panel measuring needed, so it can run before the panel shows
  const place = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;
    const r = trigger.getBoundingClientRect();
    const { clientWidth: vw, clientHeight: vh } = document.documentElement;
    const gap = 8;
    panel.style.setProperty("--pop-top", side === "bottom" ? `${r.bottom + gap}px` : "auto");
    panel.style.setProperty("--pop-bottom", side === "top" ? `${vh - r.top + gap}px` : "auto");
    panel.style.setProperty("--pop-left", align === "start" ? `${Math.max(gap, r.left)}px` : "auto");
    panel.style.setProperty("--pop-right", align === "end" ? `${Math.max(gap, vw - r.right)}px` : "auto");
  }, [side, align]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const onBeforeToggle = (e: ToggleEvent) => {
      if (e.newState === "open") place();
    };
    const onToggle = (e: ToggleEvent) => {
      const isOpen = e.newState === "open";
      setOpen(isOpen);
      if (isOpen) panel.querySelector<HTMLElement>(`[data-autofocus], ${focusable}`)?.focus({ preventScroll: true });
    };
    panel.addEventListener("beforetoggle", onBeforeToggle);
    panel.addEventListener("toggle", onToggle);
    return () => {
      panel.removeEventListener("beforetoggle", onBeforeToggle);
      panel.removeEventListener("toggle", onToggle);
    };
  }, [place]);

  // Follow the trigger while open (the footer scrolls, windows resize)
  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const onMove = () => {
      if (!frame) frame = requestAnimationFrame(() => ((frame = 0), place()));
    };
    window.addEventListener("scroll", onMove, { passive: true, capture: true });
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("resize", onMove);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [open, place]);

  const close = useCallback(() => {
    const panel = panelRef.current;
    if (panel?.matches(":popover-open")) panel.hidePopover();
  }, []);

  // Arrow keys move between the entries, as in a menu
  const onKeyDown = useCallback((e: React.KeyboardEvent<HTMLElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>(focusable)];
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  }, []);

  return {
    open,
    close,
    triggerProps: {
      ref: triggerRef,
      type: "button" as const,
      popoverTarget: id,
      "aria-expanded": open,
      "aria-controls": id,
    },
    panelProps: { ref: panelRef, id, onKeyDown },
  };
}

/** The panel's look: glass card at the trigger, bottom sheet with a dimmed page on phones. */
export function PopoverPanel({
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & ReturnType<typeof usePopover>["panelProps"]) {
  return (
    <div
      {...props}
      popover="auto"
      className={cn(
        // reset the browser's popover box (glass-menu replaces its background and border)
        "m-0 overflow-visible p-0 text-ink-900",
        "glass-menu shadow-lift",
        "transition-[opacity,scale,translate,display,overlay] transition-discrete duration-200 ease-(--ease-out-soft) motion-reduce:transition-none",
        "opacity-0 open:opacity-100 starting:open:opacity-0",
        // at the trigger
        "sm:inset-auto sm:top-(--pop-top) sm:right-(--pop-right) sm:bottom-(--pop-bottom) sm:left-(--pop-left) sm:rounded-2xl sm:p-1.5",
        "sm:scale-96 sm:open:scale-100 sm:starting:open:scale-96",
        // phone: sheet from the bottom edge
        "max-sm:inset-x-2 max-sm:top-auto max-sm:bottom-[calc(env(safe-area-inset-bottom)+0.5rem)] max-sm:w-auto max-sm:max-w-none max-sm:rounded-[1.75rem] max-sm:px-2 max-sm:pt-2 max-sm:pb-3",
        "max-sm:translate-y-6 max-sm:open:translate-y-0 max-sm:starting:open:translate-y-6",
        "max-sm:backdrop:bg-ink-950/30",
        className,
      )}
    >
      <div aria-hidden="true" className="mx-auto mt-1 mb-2 h-[5px] w-9 rounded-full bg-ink-300 sm:hidden" />
      {children}
    </div>
  );
}
