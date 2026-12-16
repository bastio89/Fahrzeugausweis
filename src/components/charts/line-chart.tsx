"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { useLocale } from "next-intl";
import { localeTag } from "@/lib/utils";
import { linear, niceTicks } from "./scale";
import { ChartTooltip } from "./tooltip";
import { useWidth } from "./use-width";

export type LinePoint = { x: string; y: number; xLabel: string; yText: string };

const M = { top: 20, right: 16, bottom: 26, left: 56 };

function time(iso: string) {
  return Date.parse(`${iso}T00:00:00Z`);
}

/**
 * Single-series line over time with a crosshair that snaps to the nearest point,
 * an optional dashed reference line (e.g. the average) and the last value labelled.
 */
export function LineChart({
  points,
  ariaLabel,
  height = 220,
  decimals = 0,
  reference,
}: {
  points: LinePoint[];
  ariaLabel: string;
  height?: number;
  decimals?: number;
  reference?: { y: number; label: string };
}) {
  const locale = useLocale();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const width = measured ?? 0;
  const [active, setActive] = useState<number | null>(null);
  const fmt = new Intl.NumberFormat(localeTag(locale), {
    maximumFractionDigits: decimals,
    minimumFractionDigits: 0,
  });

  const ys = points.map((p) => p.y).concat(reference ? [reference.y] : []);
  const ticks = niceTicks(Math.min(...ys), Math.max(...ys), 4);
  const yScale = linear(
    [ticks[0], ticks[ticks.length - 1]],
    [height - M.bottom, M.top],
  );
  const t0 = time(points[0]?.x ?? "2000-01-01");
  const t1 = time(points[points.length - 1]?.x ?? "2000-01-01");
  const xScale =
    points.length > 1 && t1 > t0
      ? linear([t0, t1], [M.left, width - M.right])
      : () => (M.left + width - M.right) / 2;
  const coords = points.map((p) => ({
    cx: xScale(time(p.x)),
    cy: yScale(p.y),
  }));
  const path = coords
    .map((c, i) => `${i ? "L" : "M"}${c.cx},${c.cy}`)
    .join(" ");

  // X labels: first, middle and last date
  const xLabelIdx =
    points.length > 2
      ? [0, Math.floor((points.length - 1) / 2), points.length - 1]
      : points.map((_, i) => i);

  function nearest(px: number) {
    let best = 0;
    for (let i = 1; i < coords.length; i++)
      if (Math.abs(coords[i].cx - px) < Math.abs(coords[best].cx - px))
        best = i;
    return best;
  }
  function onMove(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (coords.length) setActive(nearest(e.clientX - rect.left));
  }
  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (!coords.length) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const cur = active ?? coords.length - 1;
      setActive(
        Math.max(
          0,
          Math.min(coords.length - 1, cur + (e.key === "ArrowRight" ? 1 : -1)),
        ),
      );
    }
  }

  const last = coords.length - 1;
  return (
    <div ref={ref} className="relative w-full" style={{ height }}>
      {measured !== null && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          tabIndex={0}
          className="block overflow-visible outline-none focus-visible:ring-2 focus-visible:ring-brand-600/30"
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(last)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={yScale(t)}
                y2={yScale(t)}
                className="stroke-ink-200"
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={M.left - 8}
                y={yScale(t)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-500 text-[11px] tabular-nums"
              >
                {fmt.format(t)}
              </text>
            </g>
          ))}
          {xLabelIdx.map((i, n) => (
            <text
              key={i}
              x={coords[i].cx}
              y={height - 8}
              textAnchor={
                xLabelIdx.length > 1
                  ? n === 0
                    ? "start"
                    : n === xLabelIdx.length - 1
                      ? "end"
                      : "middle"
                  : "middle"
              }
              className="fill-ink-500 text-[11px]"
            >
              {points[i].xLabel}
            </text>
          ))}
          {reference && (
            <g>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={yScale(reference.y)}
                y2={yScale(reference.y)}
                className="stroke-ink-500"
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />
              <text
                x={M.left + 4}
                y={yScale(reference.y) - 6}
                className="fill-ink-600 stroke-white text-[11px] tabular-nums [paint-order:stroke]"
                strokeWidth={3}
              >
                {reference.label}
              </text>
            </g>
          )}
          {coords.length > 1 && (
            <path
              d={path}
              fill="none"
              className="stroke-brand-600"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {active !== null && coords[active] && (
            <line
              x1={coords[active].cx}
              x2={coords[active].cx}
              y1={M.top}
              y2={height - M.bottom}
              className="stroke-ink-300"
              strokeWidth={1}
            />
          )}
          {coords.map((c, i) =>
            i === last || i === active || coords.length <= 12 ? (
              <circle
                key={i}
                cx={c.cx}
                cy={c.cy}
                r={i === active ? 5 : 4}
                className="fill-brand-600 stroke-white"
                strokeWidth={2}
              />
            ) : null,
          )}
          {last >= 0 && active === null && (
            <text
              x={coords[last].cx}
              y={coords[last].cy - 10}
              textAnchor="end"
              className="fill-ink-800 stroke-white text-[11px] font-medium tabular-nums [paint-order:stroke]"
                strokeWidth={3}
            >
              {points[last].yText}
            </text>
          )}
        </svg>
      )}
      {active !== null && points[active] && (
        <ChartTooltip
          x={coords[active].cx}
          y={coords[active].cy}
          width={width}
          value={points[active].yText}
          label={points[active].xLabel}
        />
      )}
    </div>
  );
}
