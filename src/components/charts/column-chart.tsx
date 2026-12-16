"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { localeTag } from "@/lib/utils";
import { linear, niceTicks } from "./scale";
import { ChartTooltip } from "./tooltip";
import { useWidth } from "./use-width";

export type Column = {
  key: string;
  label: string;
  longLabel: string;
  value: number;
  valueText: string;
};

const M = { top: 22, right: 8, bottom: 26, left: 52 };

/** Single-series column chart (e.g. costs per month) with hover/focus tooltips. */
export function ColumnChart({
  data,
  ariaLabel,
  height = 220,
}: {
  data: Column[];
  ariaLabel: string;
  height?: number;
}) {
  const locale = useLocale();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const width = measured ?? 0;
  const [active, setActive] = useState<number | null>(null);
  const fmt = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: 0,
  });

  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(0, max || 100, 4).filter((t) => t >= 0);
  const top = ticks[ticks.length - 1];
  const y = linear([0, top], [height - M.bottom, M.top]);
  const plotW = Math.max(0, width - M.left - M.right);
  const band = data.length ? plotW / data.length : plotW;
  const barW = Math.min(24, band * 0.6);
  const labelEvery = band >= 34 ? 1 : band >= 18 ? 2 : 3;
  const maxIndex = max > 0 ? data.findIndex((d) => d.value === max) : -1;

  return (
    <div
      ref={ref}
      className="relative w-full"
      style={{ height }}
      onPointerLeave={() => setActive(null)}
    >
      {measured !== null && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          className="block overflow-visible"
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={y(t)}
                y2={y(t)}
                className="stroke-ink-200"
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={M.left - 8}
                y={y(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-500 text-[11px] tabular-nums"
              >
                {fmt.format(t)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = M.left + band * i + band / 2;
            const h = Math.max(0, y(0) - y(d.value));
            const x0 = cx - barW / 2;
            const r = Math.min(4, h, barW / 2);
            const base = y(0);
            const path =
              h > 0
                ? `M${x0},${base} V${base - h + r} Q${x0},${base - h} ${x0 + r},${base - h} H${x0 + barW - r} Q${x0 + barW},${base - h} ${x0 + barW},${base - h + r} V${base} Z`
                : "";
            return (
              <g
                key={d.key}
                tabIndex={0}
                role="img"
                aria-label={`${d.longLabel}: ${d.valueText}`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="outline-none"
              >
                <rect
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={height - M.top - M.bottom}
                  fill="transparent"
                />
                {path && (
                  <path
                    d={path}
                    className={
                      active === null || active === i
                        ? "fill-brand-600"
                        : "fill-brand-600/45"
                    }
                  />
                )}
                {i === maxIndex && (
                  <text
                    x={cx}
                    y={base - h - 6}
                    textAnchor="middle"
                    className="fill-ink-700 text-[11px] font-medium tabular-nums"
                  >
                    {d.valueText}
                  </text>
                )}
                {i % labelEvery === 0 && (
                  <text
                    x={cx}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-ink-500 text-[11px]"
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
          <line
            x1={M.left}
            x2={width - M.right}
            y1={y(0)}
            y2={y(0)}
            className="stroke-ink-300"
            strokeWidth={1}
            shapeRendering="crispEdges"
          />
        </svg>
      )}
      {active !== null && data[active] && (
        <ChartTooltip
          x={M.left + band * active + band / 2}
          y={y(data[active].value)}
          width={width}
          value={data[active].valueText}
          label={data[active].longLabel}
        />
      )}
    </div>
  );
}
