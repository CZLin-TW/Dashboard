"use client";

import { useState, type PointerEvent } from "react";
import { C } from "@/components/ui/tile";
import type { OccupancySpan } from "@/lib/devices";
import { dayTicks, hhmm } from "@/lib/sensor";

const AWAY = "repeating-linear-gradient(45deg, #C9CCC5 0 3px, #E9EAE5 3px 6px)";
const label = (occupied: boolean | null) => (occupied === null ? "感測器斷線" : occupied ? "有人" : "沒人");
const fill = (occupied: boolean | null) => (occupied === null ? AWAY : occupied ? C.green : undefined);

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
    <div>
      <div className="mb-3 flex min-h-5 flex-wrap items-center gap-x-3 text-[12px] text-mute" aria-live="polite">
        {picked ? <span className="num font-medium text-foreground">{hhmm(picked.from)}–{hhmm(picked.to)} {label(picked.occupied)}</span>
          : kinds.map((kind) => (
            <span key={label(kind)} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-3.5 rounded-[2px] border border-line" style={{ background: fill(kind) }} />{label(kind)}
            </span>
          ))}
      </div>
      <div className="relative h-16 touch-pan-y overflow-hidden rounded-[10px] border border-line" data-occupancy
        onPointerDown={point} onPointerMove={point} onPointerLeave={(e) => { if (e.pointerType === "mouse") setAt(null); }}>
        {spans.map((s) => (
          <span key={s.from} className="absolute inset-y-0" style={{ left: `${percent(s.from)}%`, width: `${percent(s.to) - percent(s.from)}%`, background: fill(s.occupied) }} />
        ))}
        {at !== null && <span className="absolute inset-y-0 w-px bg-foreground" style={{ left: `${percent(at)}%` }} />}
      </div>
      <div className="num relative mt-1.5 h-4 text-[10px] text-mute">
        {dayTicks(end).map((t) => {
          const x = percent(t);
          return <span key={t} className="absolute" style={{ left: `${x}%`, transform: `translateX(-${x < 5 ? 0 : x > 95 ? 100 : 50}%)` }}>{hhmm(t)}</span>;
        })}
      </div>
    </div>
  );
}
