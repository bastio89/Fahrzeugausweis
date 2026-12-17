"use client";

import Image from "next/image";
import { Check, CircleAlert, Wifi } from "lucide-react";
import { useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { RegistrationPaper } from "@/components/guide/registration-paper";
import { range, useScrollProgress } from "./use-scroll-progress";

export type StoryText = {
  eyebrow: string;
  title: string;
  steps: { title: string; text: string }[];
  align: string;
  reading: string;
  checkTitle: string;
  uncertain: string;
  save: string;
  garage: string;
  nickname: string;
  nextMfk: string;
  inDays: string;
  watermark: string;
  upcoming: { label: string; when: string; dot: string }[];
};

/** Screen rectangle inside hand-phone.webp, in percent of the picture. */
// Glass area of hand-phone.webp (1100×1467), measured from the image: 388×838 px at (355, 230),
// corner radius ≈ 55 px → 14.2 % of the width / 6.6 % of the height.
const SCREEN = { left: 32.27, top: 15.68, width: 35.27, height: 57.12 };

export function ScanStory({ text, docValues, checkFields }: { text: StoryText; docValues: Record<string, string>; checkFields: { nr: string; label: string; value: string; uncertain?: boolean }[] }) {
  const [step, setStep] = useState(0);
  const stepRef = useRef(0);
  const phone = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);

  const section = useScrollProgress<HTMLElement>((p, reduced) => {
    const next = p < 0.38 ? 0 : p < 0.7 ? 1 : 2;
    if (next !== stepRef.current) {
      stepRef.current = next;
      setStep(next);
    }
    const ph = phone.current;
    const sc = scene.current;
    if (!ph || !sc) return;
    if (reduced) {
      ph.style.transform = "";
      sc.style.transform = "";
      return;
    }
    const enter = 1 - range(p, 0, 0.22);
    const e = enter * enter;
    ph.style.transform = `translate3d(${8 * e}%, ${38 * e}%, 0) rotate(${7 * e}deg)`;
    sc.style.transform = `scale(${1.1 - 0.1 * range(p, 0, 1)})`;
  });

  return (
    <section ref={section} aria-labelledby="story-title" className="relative h-[320svh] bg-ink-50">
      <div className="sticky top-0 h-svh overflow-hidden">
        {/* Scene: full-bleed on phones, a framed picture beside the copy on laptops */}
        <div className="absolute inset-0 overflow-hidden bg-[#c8b49a] lg:inset-auto lg:top-1/2 lg:right-[max(1.5rem,calc(50vw-36rem))] lg:h-[min(78svh,44rem)] lg:w-[min(52vw,42rem)] lg:-translate-y-1/2 lg:rounded-[2.5rem] lg:shadow-lift">
          <div ref={scene} className="absolute inset-0 will-change-transform">
            <Image src="/media/desk.webp" alt="" fill sizes="(min-width: 1024px) 52vw, 100vw" className="object-cover" />
            <RegistrationPaper
              pages="vehicle"
              values={docValues}
              watermark={text.watermark}
              className="absolute top-[36%] left-[-4%] w-[74%] rotate-[-7deg] sm:top-[30%] sm:left-[8%] sm:w-[52%] lg:top-[7%] lg:left-[9%] lg:w-[50%]"
            />
          </div>
          <div
            ref={phone}
            className="absolute right-[-22%] bottom-[-25%] aspect-[1100/1467] h-[86%] will-change-transform sm:right-[-4%] sm:h-[92%] lg:right-[-8%] lg:bottom-[-30%] lg:h-[122%]"
          >
            <Image src="/media/hand-phone.webp" alt="" fill sizes="(min-width: 1024px) 40vw, 90vw" className="object-contain drop-shadow-[0_30px_40px_rgb(0_0_0/0.35)]" />
            <div
              className="@container absolute overflow-hidden rounded-[14.2%/6.6%] bg-black"
              style={{ left: `${SCREEN.left}%`, top: `${SCREEN.top}%`, width: `${SCREEN.width}%`, height: `${SCREEN.height}%` }}
            >
              <PhoneScreen step={step} text={text} docValues={docValues} checkFields={checkFields} />
            </div>
          </div>
        </div>

        {/* Copy: a glass card over the scene on phones, a column on laptops */}
        <div className="absolute inset-x-3 top-[4.5rem] z-10 sm:inset-x-6 lg:inset-x-0 lg:top-0 lg:bottom-0 lg:mx-auto lg:flex lg:max-w-6xl lg:items-center lg:px-6">
          <div className="glass rounded-[1.75rem] p-5 shadow-lift sm:max-w-md lg:w-[36%] lg:max-w-none lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
            <p className="text-eyebrow text-brand-700">{text.eyebrow}</p>
            <h2 id="story-title" className="mt-1.5 text-[1.375rem] leading-tight font-bold tracking-[-0.025em] text-balance text-ink-950 lg:text-[2.625rem] xl:text-[3rem]">
              {text.title}
            </h2>
            {/* Phone: only the active step; laptop: the list with the active one highlighted */}
            <ol className="relative mt-3 grid lg:mt-10 lg:gap-7">
              {text.steps.map((s, i) => (
                <li
                  key={s.title}
                  aria-current={i === step ? "step" : undefined}
                  className={cn(
                    "col-start-1 row-start-1 transition-[opacity,transform] duration-500 ease-[var(--ease-out-soft)] lg:col-auto lg:row-auto",
                    i === step ? "opacity-100" : "pointer-events-none translate-y-2 opacity-0 lg:pointer-events-auto lg:translate-y-0 lg:opacity-35",
                  )}
                >
                  <div className="flex gap-4">
                    <span
                      className={cn(
                        "mt-0.5 hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-500 lg:inline-flex",
                        i === step ? "bg-brand-700 text-white" : "bg-ink-200 text-ink-600",
                      )}
                    >
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="text-[1rem] font-semibold tracking-[-0.015em] text-ink-950 lg:text-xl">
                        <span className="text-brand-700 lg:hidden">{i + 1}. </span>
                        {s.title}
                      </h3>
                      <p className="mt-0.5 text-[0.875rem] leading-relaxed text-ink-600 lg:mt-1 lg:text-base">{s.text}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-3 flex gap-1.5 lg:hidden" aria-hidden="true">
              {text.steps.map((s, i) => (
                <span key={s.title} className={cn("h-1.5 rounded-full transition-all duration-500", i === step ? "w-6 bg-brand-700" : "w-1.5 bg-ink-300")} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Layer({ show, children, className }: { show: boolean; children: React.ReactNode; className?: string }) {
  return (
    <div
      aria-hidden={!show}
      className={cn(
        "absolute inset-0 transition-[opacity,transform] duration-500 ease-[var(--ease-out-soft)]",
        show ? "scale-100 opacity-100" : "pointer-events-none scale-[0.96] opacity-0",
        className,
      )}
    >
      {children}
    </div>
  );
}

function PhoneScreen({
  step,
  text,
  docValues,
  checkFields,
}: {
  step: number;
  text: StoryText;
  docValues: Record<string, string>;
  checkFields: { nr: string; label: string; value: string; uncertain?: boolean }[];
}) {
  return (
    <div className="absolute inset-0 text-[4.6cqw]">
      {/* 1 — camera */}
      <Layer show={step === 0} className="bg-[#0d0f10]">
        <div className="absolute inset-x-0 top-[23%] px-[12cqw]">
          <div className="relative">
            <RegistrationPaper pages="vehicle" values={docValues} watermark={text.watermark} className="w-full" />
            <span className="scan-brackets absolute -inset-[3cqw] rounded-[3cqw] border-[0.8cqw] border-white/90" />
            <span className="story-scanline absolute inset-x-[-3cqw] top-0 h-[1cqw] rounded-full bg-brand-300 shadow-[0_0_6cqw_2cqw_rgb(52_207_174/0.7)]" />
          </div>
        </div>
        <p className="absolute inset-x-0 top-[14%] text-center text-[4.4cqw] font-medium text-white/90">{text.align}</p>
        <p className="absolute inset-x-0 bottom-[22%] text-center text-[3.8cqw] text-brand-300">{text.reading}</p>
        <span className="absolute bottom-[6%] left-1/2 h-[16cqw] w-[16cqw] -translate-x-1/2 rounded-full border-[1cqw] border-white/90 p-[1.2cqw]">
          <span className="block h-full w-full rounded-full bg-white" />
        </span>
      </Layer>

      {/* 2 — check the fields */}
      <Layer show={step === 1} className="bg-[#f2f3f6]">
        <div className="px-[6cqw] pt-[16cqw]">
          <p className="text-[7.5cqw] leading-tight font-bold tracking-[-0.03em] text-ink-950">{text.checkTitle}</p>
          <ul className="mt-[4cqw] overflow-hidden rounded-[4cqw] bg-white">
            {checkFields.map((f, i) => (
              <li
                key={f.nr}
                className={cn(
                  "flex items-center gap-[2.5cqw] border-b border-ink-100 px-[3.5cqw] py-[2.6cqw] transition-[opacity,transform] duration-500 ease-[var(--ease-out-soft)] last:border-0",
                  step === 1 ? "translate-y-0 opacity-100" : "translate-y-[3cqw] opacity-0",
                )}
                style={{ transitionDelay: step === 1 ? `${120 + i * 90}ms` : "0ms" }}
              >
                <span className="shrink-0 rounded-[1.5cqw] bg-brand-50 px-[1.5cqw] py-[0.5cqw] font-mono text-[3cqw] font-semibold text-brand-700">{f.nr}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[3.2cqw] text-ink-500">{f.label}</span>
                  <span className="block truncate font-mono text-[3.9cqw] font-medium text-ink-900">{f.value}</span>
                </span>
                {f.uncertain ? (
                  <span className="inline-flex shrink-0 items-center gap-[1cqw] rounded-full bg-amber-100 px-[2cqw] py-[0.6cqw] text-[2.8cqw] font-semibold text-amber-800">
                    <CircleAlert className="h-[3.2cqw] w-[3.2cqw]" />
                    {text.uncertain}
                  </span>
                ) : (
                  <span className="inline-flex h-[5.5cqw] w-[5.5cqw] shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
                    <Check className="h-[3.4cqw] w-[3.4cqw]" strokeWidth={3} />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
        <span className="absolute inset-x-[6cqw] bottom-[6%] flex h-[12cqw] items-center justify-center rounded-full bg-brand-700 text-[4.2cqw] font-semibold text-white">
          {text.save}
        </span>
      </Layer>

      {/* 3 — in the garage */}
      <Layer show={step === 2} className="bg-[#f2f3f6]">
        <div className="px-[6cqw] pt-[16cqw]">
          <p className="text-[7.5cqw] leading-tight font-bold tracking-[-0.03em] text-ink-950">{text.garage}</p>
          <div
            className={cn(
              "mt-[4cqw] overflow-hidden rounded-[5cqw] bg-white shadow-[0_2cqw_6cqw_-2cqw_rgb(15_18_22/0.18)] transition-[opacity,transform] delay-150 duration-700 ease-[var(--ease-out-soft)]",
              step === 2 ? "translate-y-0 opacity-100" : "translate-y-[8cqw] opacity-0",
            )}
          >
            <div className="relative h-[40cqw] bg-[radial-gradient(80%_70%_at_50%_70%,#e4f4ef,#f7f8fa)]">
              <Image src="/media/vehicle-pw.webp" alt="" fill sizes="200px" className="object-contain p-[3cqw]" />
            </div>
            <div className="px-[4cqw] pt-[1cqw] pb-[4cqw]">
              <p className="text-[4.8cqw] font-semibold tracking-[-0.02em] text-ink-950">{text.nickname}</p>
              <p className="font-mono text-[3.4cqw] text-ink-500">ZH 123456</p>
              <span className="mt-[3cqw] inline-flex items-center gap-[1.5cqw] rounded-full bg-amber-100 px-[3cqw] py-[1.2cqw] text-[3.2cqw] font-semibold text-amber-900">
                <span className="h-[1.8cqw] w-[1.8cqw] rounded-full bg-amber-500" />
                {text.nextMfk} · {text.inDays}
              </span>
            </div>
          </div>
          <ul
            className={cn(
              "mt-[4cqw] overflow-hidden rounded-[4cqw] bg-white transition-[opacity,transform] delay-300 duration-700 ease-[var(--ease-out-soft)]",
              step === 2 ? "translate-y-0 opacity-100" : "translate-y-[8cqw] opacity-0",
            )}
          >
            {text.upcoming.map((u) => (
              <li key={u.label} className="flex items-center justify-between gap-[2cqw] border-b border-ink-100 px-[4cqw] py-[3cqw] last:border-0">
                <span className="flex min-w-0 items-center gap-[2cqw] text-[3.4cqw] font-medium text-ink-800">
                  <span className={cn("h-[2cqw] w-[2cqw] shrink-0 rounded-full", u.dot)} />
                  <span className="truncate">{u.label}</span>
                </span>
                <span className="shrink-0 text-[3cqw] text-ink-500">{u.when}</span>
              </li>
            ))}
          </ul>
        </div>
      </Layer>

      {/* Status bar around the Dynamic Island */}
      <div
        className={cn(
          "absolute inset-x-0 top-[2.6%] flex h-[7.5cqw] items-center justify-between pr-[7.5cqw] pl-[10cqw] transition-colors duration-500",
          step === 0 ? "text-white" : "text-ink-950",
        )}
      >
        <span className="text-[3.9cqw] font-semibold tracking-[-0.01em] tabular-nums">9:41</span>
        <span className="flex items-center gap-[1.3cqw]">
          <span className="flex h-[2.6cqw] items-end gap-[0.45cqw]">
            {[40, 60, 80, 100].map((h) => (
              <span key={h} className="w-[0.75cqw] rounded-[0.3cqw] bg-current" style={{ height: `${h}%` }} />
            ))}
          </span>
          <Wifi className="h-[3.4cqw] w-[3.4cqw]" strokeWidth={2.75} />
          <span className="relative flex h-[2.7cqw] w-[5.6cqw] items-center rounded-[0.9cqw] border-[0.3cqw] border-current/40 p-[0.35cqw]">
            <span className="h-full w-[78%] rounded-[0.45cqw] bg-current" />
            <span className="absolute top-1/2 -right-[0.9cqw] h-[1cqw] w-[0.4cqw] -translate-y-1/2 rounded-r-full bg-current/40" />
          </span>
        </span>
      </div>
      {/* Dynamic Island */}
      <span className="absolute top-[2.6%] left-1/2 h-[7.5cqw] w-[26cqw] -translate-x-1/2 rounded-full bg-black" />
    </div>
  );
}
