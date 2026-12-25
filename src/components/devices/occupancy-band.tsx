"use client";

import { useState, type PointerEvent } from "react";
import { ChartFrame, FRAME } from "@/components/devices/chart-frame";
import { C } from "@/components/ui/tile";
import type { OccupancySpan } from "@/lib/devices";
import { dayTicks, hhmm } from "@/lib/sensor";

const AWAY = "repeating-linear-gradient(45deg, #C9CCC5 0 3px, #E9EAE5 3px 6px)";
const label = (occupied: boolean | null) => (occupied === null ? "感測器斷線" : occupied ? "有人" : "沒人");
const fill = (occupied: boolean | null) => (occupied === null ? AWAY : occupied ? `color-mix(in srgb, ${C.green} 45%, transparent)` : undefined);

/** 24 小時有沒有人：有人塗色、沒人留白、感測器斷線是斜紋。點或滑過去看那一段的時間（手指放開後留著）。 */
export function OccupancyBand({ spans }: { spans: OccupancySpan[] }) {
  const [at, setAt] = useState<number | null>(null);
  const start = spans[0].from, end = spans[spans.length - 1].to;
  const percent = (t: number) => ((t - start) / (end - start)) * 100;
  const picked = at === null ? undefined : spans.find((s) => at >= s.from && at <= s.to);
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(start + Math.min(Math.max((e.clientX - box.left) / box.width, 0), 1) * (end - start));
  };
  const kinds = [true, false, null].filter((kind) => spans.some((s) => s.occupied === kind));
  return (
    <ChartFrame legend={
      picked ? <span className="num text-[12px] font-medium text-foreground">{hhmm(picked.from)}–{hhmm(picked.to)} {label(picked.occupied)}</span>
        : kinds.map((kind) => (
          <span key={label(kind)} className="inline-flex items-center gap-1">
            <span className={`h-2.5 w-3.5 rounded-[2px] ${kind === false ? "border border-line" : ""}`} style={{ background: fill(kind) }} />{label(kind)}
          </span>
        ))
    }>
      <div style={{ height: FRAME.height, padding: `${FRAME.top}px ${FRAME.right}px 0 ${FRAME.left}px` }}>
        <div className="relative touch-pan-y overflow-hidden border-b border-l border-line" style={{ height: FRAME.height - FRAME.top - FRAME.axis }} data-occupancy
          onPointerDown={point} onPointerMove={point} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
          {spans.map((s) => (
            <span key={s.from} className="absolute inset-y-0" style={{ left: `${percent(s.from)}%`, width: `${percent(s.to) - percent(s.from)}%`, background: fill(s.occupied) }} />
          ))}
          {at !== null && <span className="absolute inset-y-0 w-px bg-foreground" style={{ left: `${percent(at)}%` }} />}
        </div>
        <div className="relative mt-[5px] text-[10px] leading-3 text-mute">
          {dayTicks(end).map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: `${percent(t)}%` }}>{hhmm(t)}</span>
          ))}
        </div>
      </div>
    </ChartFrame>
  );
}
