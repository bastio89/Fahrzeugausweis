"use client";

import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { useScrollProgress } from "./use-scroll-progress";

/**
 * Full-bleed hero with a looping, muted background film.
 * On scroll the film recedes into a rounded card and the copy lifts away.
 */
export function HeroFilm({ children, pauseLabel, playLabel }: { children: React.ReactNode; pauseLabel: string; playLabel: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  // Read the state from the video itself: browsers may refuse autoplay (e.g. iOS in Low Power Mode),
  // and autoplay can start before hydration, so a guess in React state would show the wrong icon.
  const subscribe = useCallback((onChange: () => void) => {
    const v = video.current;
    if (!v) return () => {};
    const events = ["play", "playing", "pause", "ended"] as const;
    events.forEach((e) => v.addEventListener(e, onChange));
    return () => events.forEach((e) => v.removeEventListener(e, onChange));
  }, []);
  const playing = useSyncExternalStore(subscribe, () => (video.current ? !video.current.paused : true), () => true);

  const section = useScrollProgress<HTMLElement>((p, reduced) => {
    const f = frame.current;
    const c = copy.current;
    if (!f || !c) return;
    if (reduced) {
      f.style.transform = "";
      f.style.borderRadius = "";
      c.style.opacity = "";
      c.style.transform = "";
      return;
    }
    const e = p * (2 - p); // ease-out
    f.style.transform = `scale(${1 - 0.07 * e})`;
    f.style.borderRadius = `${Math.round(36 * e)}px`;
    c.style.opacity = String(Math.max(0, 1 - p * 1.8));
    c.style.transform = `translate3d(0, ${-60 * e}px, 0)`;
  }, "exit");

  // Respect reduced motion: do not start the film on its own
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) v.pause();
  }, []);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <section
      ref={section}
      data-header-theme="dark"
      data-header-start="dark"
      className="relative -mt-16 h-[100svh] min-h-[36rem] overflow-hidden bg-ink-50 lg:min-h-[44rem]"
    >
      <div ref={frame} className="absolute inset-0 origin-top overflow-hidden bg-night-950 will-change-transform">
        <video
          ref={video}
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/media/hero-poster.webp"
          aria-hidden="true"
          tabIndex={-1}
        >
          <source src="/media/hero-portrait.mp4" type="video/mp4" media="(max-width: 767px) and (orientation: portrait)" />
          <source src="/media/hero.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(6_18_21/0.55)_0%,rgb(6_18_21/0.08)_26%,rgb(6_18_21/0.22)_50%,rgb(6_18_21/0.86)_100%)]" />
        <div className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgb(6_18_21/0.5)_0%,rgb(6_18_21/0)_60%)] md:block" />
        <div ref={copy} className="absolute inset-x-0 bottom-0 will-change-transform">
          {children}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? pauseLabel : playLabel}
          className="pressable glass-dark absolute right-4 bottom-[max(env(safe-area-inset-bottom),1rem)] inline-flex h-10 w-10 items-center justify-center rounded-full text-white sm:right-6 sm:bottom-6"
        >
          {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />}
        </button>
      </div>
    </section>
  );
}
