"use client";

import { useEffect, useRef } from "react";

export type ScrollMode =
  /** 0 while the element's top is at the viewport top, 1 when its bottom reaches the viewport bottom (for sticky scenes). */
  | "sticky"
  /** 0 when the element's top is at the viewport top, 1 when the element has scrolled out above it (for heroes). */
  | "exit";

/**
 * Reports scroll progress (0–1) of an element on every animation frame that follows a scroll.
 * The callback writes styles directly, so React does not re-render per frame.
 * With prefers-reduced-motion the callback gets `reduced = true` once and should show a static state.
 */
export function useScrollProgress<T extends HTMLElement>(onProgress: (p: number, reduced: boolean) => void, mode: ScrollMode = "sticky") {
  const ref = useRef<T>(null);
  const cb = useRef(onProgress);
  useEffect(() => {
    cb.current = onProgress;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const measure = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const span = mode === "sticky" ? r.height - vh : r.height;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      cb.current(p, media.matches);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    media.addEventListener("change", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      media.removeEventListener("change", schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [mode]);

  return ref;
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** Maps p from [a, b] to [0, 1]. */
export const range = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
