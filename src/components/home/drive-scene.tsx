"use client";

import Image from "next/image";
import { useRef } from "react";
import { useScrollProgress } from "./use-scroll-progress";

/*
 * The car layer drives along the lakeside road while the page scrolls.
 * Road geometry measured on lake.webp (2400×1029): the near lane's wheel line runs
 * from about (300, 980) to (2100, 778), so it rises ~6.4° and narrows to the right.
 */
const PLATE = { w: 2400, h: 1029 };
const CAR_ASPECT = 1200 / 469;
const START = 0.13; // car centre, fraction of plate width
const END = 0.78;
const wheelY = (cx: number) => 980 + (cx * PLATE.w - 300) * (-202 / 1800);

export function DriveScene({ children }: { children: React.ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const car = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);

  const section = useScrollProgress<HTMLElement>((p, reduced) => {
    const st = stage.current;
    const c = car.current;
    if (!st || !c) return;
    const t = reduced ? 0.45 : p;
    // ease in and out so the car pulls away and rolls to a stop
    const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const cx = START + (END - START) * e;
    const scale = 1 - 0.38 * e;
    const widthPct = 17 * scale;
    c.style.left = `${cx * 100}%`;
    c.style.top = `${(wheelY(cx) / PLATE.h) * 100}%`;
    c.style.width = `${widthPct}%`;
    // keep the car in frame on narrow screens: pan the plate under a fixed camera
    const vw = st.parentElement?.clientWidth ?? window.innerWidth;
    const sw = st.offsetWidth;
    const pan = Math.min(0, Math.max(vw - sw, vw * 0.5 - cx * sw));
    st.style.transform = `translate3d(${pan}px, 0, 0)`;
    if (copy.current && !reduced) {
      copy.current.style.opacity = String(1 - Math.min(1, Math.max(0, (p - 0.72) / 0.22)));
      copy.current.style.transform = `translate3d(0, ${-24 * p}px, 0)`;
    }
  });

  return (
    <section ref={section} className="relative h-[230svh] bg-[#cfe0ea]">
      <div className="sticky top-0 h-svh overflow-hidden">
        <div
          ref={stage}
          className="absolute bottom-0 left-0 will-change-transform"
          style={{ width: `max(100vw, ${(100 * PLATE.w) / PLATE.h}svh)`, aspectRatio: `${PLATE.w} / ${PLATE.h}` }}
        >
          <Image src="/media/lake.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 240vw" className="object-cover" />
          <div
            ref={car}
            className="absolute will-change-[left,top,width]"
            style={{ left: `${START * 100}%`, top: `${(wheelY(START) / PLATE.h) * 100}%`, width: "17%", aspectRatio: `${CAR_ASPECT}`, transform: "translate(-50%, -97%) rotate(-5deg)", transformOrigin: "50% 100%" }}
          >
            <span className="absolute inset-x-[8%] bottom-[-3%] h-[10%] rounded-[50%] bg-black/45 blur-[6px]" />
            <Image src="/media/car-side.webp" alt="" fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-contain" />
          </div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[62%] bg-[linear-gradient(180deg,rgb(245_246_248/0.96)_0%,rgb(245_246_248/0.82)_35%,rgb(245_246_248/0)_100%)]" />
        <div ref={copy} className="relative will-change-transform">
          {children}
        </div>
      </div>
    </section>
  );
}
