"use client";

import Image from "next/image";
import { useRef } from "react";
import { BadgeCheck, CalendarClock, RectangleHorizontal, ShieldCheck, Snowflake } from "lucide-react";
import { cn } from "@/lib/utils";
import { range, useScrollProgress } from "./use-scroll-progress";

const KINDS = {
  plate: { Icon: RectangleHorizontal, tile: "from-ink-600 to-ink-900" },
  vignette: { Icon: BadgeCheck, tile: "from-sky-400 to-sky-600" },
  mfk: { Icon: CalendarClock, tile: "from-brand-400 to-brand-700" },
  tires: { Icon: Snowflake, tile: "from-cyan-400 to-cyan-600" },
  insurance: { Icon: ShieldCheck, tile: "from-violet-400 to-violet-600" },
} as const;

export type ParkCalloutText = { kind: keyof typeof KINDS; label: string; value: string };

type Placement = {
  kind: keyof typeof KINDS;
  /** Anchor on the photo, in percent of its width and height. */
  x: number;
  y: number;
  /** Direction of the leader line, from the anchor to the card. */
  dir: "up" | "down" | "left";
  /** Line length in percent of the photo's width (cqw), so it scales with the photo. */
  len: number;
  /** For up/down: which way the card runs from the line. */
  align?: "start" | "center" | "end";
};

/*
 * Anchors measured on the two photos (park.webp 2720×1530, park-portrait.webp 1817×2272).
 * Cards are stacked so that no leader line runs through another card, and they stay inside
 * the visible crop from 4:3 tablets to 16:9 laptops in DE, FR and IT.
 */
const LANDSCAPE: Placement[] = [
  { kind: "plate", x: 47.3, y: 75.1, dir: "left", len: 5 },
  { kind: "vignette", x: 63.6, y: 52.5, dir: "up", len: 5.4, align: "start" },
  { kind: "mfk", x: 57.3, y: 67.5, dir: "up", len: 9.8, align: "end" },
  { kind: "tires", x: 64.8, y: 78, dir: "down", len: 4.4, align: "center" },
  { kind: "insurance", x: 76, y: 55, dir: "up", len: 11.8, align: "end" },
];
const PORTRAIT: Placement[] = [
  { kind: "plate", x: 23, y: 77.7, dir: "down", len: 4, align: "start" },
  { kind: "vignette", x: 49.8, y: 60.6, dir: "up", len: 9.5, align: "center" },
  { kind: "mfk", x: 80, y: 61.5, dir: "up", len: 23, align: "end" },
];

/** Scroll progress at which the i-th of n callouts appears. */
const appearAt = (i: number, n: number) => 0.24 + (0.48 * i) / Math.max(1, n - 1);

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

/**
 * The parked car: one photograph, so the car stands still and sits naturally on the ground.
 * While the photo is pinned, the camera eases back and labels attach to the car one by one,
 * like the callouts on a product page. Phones (portrait) and laptops (landscape) get their own crop.
 */
export function ParkScene({ children, callouts }: { children: React.ReactNode; callouts: ParkCalloutText[] }) {
  const cams = useRef<(HTMLDivElement | null)[]>([]);
  const pins = useRef<HTMLElement[]>([]);
  const text = new Map(callouts.map((c) => [c.kind, c]));

  const track = useScrollProgress<HTMLDivElement>((p, reduced) => {
    const zoom = reduced ? 1 : 1.12 - 0.12 * easeOut(range(p, 0, 0.34));
    for (const cam of cams.current) if (cam) cam.style.transform = `scale(${zoom})`;
    for (const pin of pins.current) pin.dataset.on = String(p >= Number(pin.dataset.at));
  });

  const pinRef = (el: HTMLElement | null) => {
    if (el && !pins.current.includes(el)) pins.current.push(el);
  };
  const stage = (placements: Placement[]) =>
    placements.map((pl, k) => {
      const t = text.get(pl.kind);
      return t ? <Callout key={pl.kind} pl={pl} t={t} at={appearAt(k, placements.length)} pinRef={pinRef} /> : null;
    });

  return (
    <section aria-labelledby="park-title" className="relative bg-ink-50">
      {/* The copy: above the photo on phones and tablets, pinned over its sky on wide screens */}
      <div className="relative z-10 wide:absolute wide:inset-0">
        <div className="wide:sticky wide:top-0 wide:h-svh">{children}</div>
      </div>

      <div ref={track} className="relative h-[210svh] wide:h-[240svh]">
        <div className="sticky top-0 h-svh overflow-hidden">
          {/* Landscape: the photo covers the viewport, the car right of centre */}
          <div className="@container absolute top-[60%] left-[70%] aspect-[2720/1530] w-[max(100vw,177.8svh)] -translate-x-[70%] -translate-y-[60%] portrait:hidden">
            <div
              ref={(el) => {
                cams.current[0] = el;
              }}
              className="absolute inset-0 origin-[63%_66%] will-change-transform"
            >
              <Image src="/media/park.webp" alt="" fill sizes="max(100vw, 178vh)" className="object-cover" />
              {stage(LANDSCAPE)}
            </div>
          </div>

          {/* Portrait: full width at the bottom, the sky fades into the page */}
          <div className="@container absolute bottom-0 left-1/2 aspect-[1817/2272] w-[118vw] -translate-x-1/2 landscape:hidden">
            <div
              ref={(el) => {
                cams.current[1] = el;
              }}
              className="absolute inset-0 origin-[50%_72%] will-change-transform"
            >
              <div className="absolute inset-0 [mask-image:linear-gradient(180deg,transparent_0%,#000_30%)]">
                <Image src="/media/park-portrait.webp" alt="" fill sizes="118vw" className="object-cover" />
              </div>
              {stage(PORTRAIT)}
            </div>
          </div>

          {/* Light veil behind the copy on wide screens, only where the copy sits */}
          <div className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(52%_58%_at_16%_22%,rgb(245_246_248/0.92)_0%,rgb(245_246_248/0.78)_42%,rgb(245_246_248/0)_100%)] wide:block" />

          <ul className="sr-only">
            {callouts.map((c) => (
              <li key={c.kind}>
                {c.label}: {c.value}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Callout({ pl, t, at, pinRef }: { pl: Placement; t: ParkCalloutText; at: number; pinRef: (el: HTMLElement | null) => void }) {
  const { Icon, tile } = KINDS[pl.kind];
  const vertical = pl.dir !== "left";
  const align = pl.align ?? "center";
  const len = `${pl.len}cqw`;
  return (
    <div ref={pinRef} data-at={at} data-on="false" aria-hidden="true" className="group/c absolute h-0 w-0" style={{ left: `${pl.x}%`, top: `${pl.y}%` }}>
      {/* Anchor: a dot with a slow ring */}
      <span className="absolute -top-[5px] -left-[5px] h-2.5 w-2.5 scale-0 rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.4)] transition-transform delay-200 duration-300 ease-[var(--ease-out-soft)] group-data-[on=true]/c:scale-100 group-data-[on=true]/c:delay-0">
        <span className="park-ring absolute inset-0 rounded-full bg-white" />
      </span>
      {/* Leader line, drawn from the dot outwards */}
      <span
        className={cn(
          "absolute bg-white shadow-[0_0_3px_rgb(0_0_0/0.35)] transition-transform delay-100 duration-300 ease-[var(--ease-out-soft)] group-data-[on=true]/c:delay-150",
          vertical ? "left-0 w-px -translate-x-1/2 scale-y-0 group-data-[on=true]/c:scale-y-100" : "top-0 right-0 h-px -translate-y-1/2 scale-x-0 group-data-[on=true]/c:scale-x-100",
          pl.dir === "up" && "bottom-0 origin-bottom",
          pl.dir === "down" && "top-0 origin-top",
          pl.dir === "left" && "origin-right",
        )}
        style={vertical ? { height: len } : { width: len }}
      />
      {/* Card at the end of the line; it grows from the line's end */}
      <div
        className={cn(
          "absolute w-max",
          pl.dir === "left" && "top-0 -translate-y-1/2",
          vertical && align === "center" && "left-0 -translate-x-1/2",
          vertical && align === "start" && "-left-3.5",
          vertical && align === "end" && "-right-3.5",
        )}
        style={pl.dir === "up" ? { bottom: len } : pl.dir === "down" ? { top: len } : { right: len }}
      >
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-[1.125rem] border border-white/70 bg-white/80 py-1.5 pr-3.5 pl-1.5 shadow-[0_12px_32px_-12px_rgb(10_29_33/0.5)] backdrop-blur-xl backdrop-saturate-150",
            "scale-90 opacity-0 transition-[opacity,scale] duration-300 ease-[var(--ease-out-soft)] group-data-[on=true]/c:scale-100 group-data-[on=true]/c:opacity-100 group-data-[on=true]/c:delay-300 group-data-[on=true]/c:duration-500 motion-reduce:scale-100",
            "landscape:sm:gap-3 landscape:sm:py-2 landscape:sm:pr-4 landscape:sm:pl-2",
            pl.dir === "left" && "origin-right",
            pl.dir === "up" && { start: "origin-bottom-left", center: "origin-bottom", end: "origin-bottom-right" }[align],
            pl.dir === "down" && { start: "origin-top-left", center: "origin-top", end: "origin-top-right" }[align],
          )}
        >
          <span className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[0.7rem] bg-linear-to-b text-white landscape:sm:h-9 landscape:sm:w-9", tile)}>
            <Icon className="h-[1.05rem] w-[1.05rem]" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-[0.6875rem] font-medium text-ink-600 landscape:sm:text-xs">{t.label}</span>
            {pl.kind === "plate" ? (
              <span className="mt-0.5 inline-block rounded-[0.3rem] border-[1.5px] border-ink-900 bg-white px-1.5 font-mono text-[0.75rem] leading-[1.35] font-semibold tracking-[0.06em] text-ink-950 landscape:sm:text-[0.8125rem]">
                {t.value}
              </span>
            ) : (
              <span className="block text-[0.8125rem] font-semibold tracking-[-0.01em] text-ink-950 landscape:sm:text-[0.9375rem]">{t.value}</span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
