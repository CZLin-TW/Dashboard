"use client";

import { Droplets, Thermometer, UserRound, Wind, type LucideIcon } from "lucide-react";
import { SensorChart } from "@/components/devices/lazy-charts";
import { OccupancyBand } from "@/components/devices/occupancy-band";
import { PanelTitle } from "@/components/ui/panel";
import { C, type Hue } from "@/components/ui/tile";
import type { AreaNow, DevicesPage, History } from "@/lib/api";
import { acSegments, areaHistory, dehumidifierSegmentsAt, occupancySpans } from "@/lib/devices";
import { computeSensorDomains, hhmm } from "@/lib/sensor";

export type Reading = "temperature" | "humidity" | "co2" | "occupied";
export const READINGS: Record<Reading, { name: string; icon: LucideIcon; hue: Hue }> = {
  temperature: { name: "溫度", icon: Thermometer, hue: "orange" },
  humidity: { name: "濕度", icon: Droplets, hue: "teal" },
  co2: { name: "CO₂", icon: Wind, hue: "gray" },
  occupied: { name: "有沒有人", icon: UserRound, hue: "green" },
};

type Now = number | boolean | null;

/** 區域一項狀態現在的值；沒有感測器或讀不到就是 null。 */
export function readingNow(area: AreaNow | undefined, reading: Reading, fresh: boolean): Now {
  if (!area) return null;
  return reading === "occupied" ? (fresh ? area.occupied ?? null : null) : area[reading];
}

function readingText(reading: Reading, now: number | boolean): string {
  if (typeof now === "boolean") return now ? "有人" : "沒人";
  return reading === "temperature" ? `${now.toFixed(1)}°` : reading === "humidity" ? `${Math.round(now)}%` : String(Math.round(now));
}

/** 房間標題右邊的一項狀態。 */
export function ReadingFace({ area, reading, fresh }: { area?: AreaNow; reading: Reading; fresh: boolean }) {
  const now = readingNow(area, reading, fresh);
  if (now === null) return null;
  const { icon: Icon, hue } = READINGS[reading];
  return (
    <span className="num flex items-center gap-1 whitespace-nowrap px-1.5 text-[14px] font-medium text-soft">
      <Icon className="h-4 w-4" style={{ color: C[now === false ? "gray" : hue] }} strokeWidth={2.2} />
      {readingText(reading, now)}{reading === "co2" && <span className="text-[11px] text-mute">ppm</span>}
    </span>
  );
}

/** 區域一項狀態：現在的值，下面是 24 小時。各區域共用 Y 範圍，換著看時高低才比得出來。 */
export function AreaPanel({ title, room, reading, now, page, history, historyAt }: {
  title: string; room: string; reading: Reading; now: Now; page: DevicesPage | null; history: History | null; historyAt: number | null;
}) {
  let chart = null;
  let sub: string | undefined;
  if (reading === "occupied") {
    const spans = historyAt === null ? [] : occupancySpans(history, room, historyAt);
    const last = spans.at(-1);
    if (spans.length > 1 && last && last.occupied === now) sub = `${hhmm(last.from)} 起`;
    if (last) chart = <OccupancyBand spans={spans} />;
  } else {
    const points = areaHistory(history, room);
    const { tempDomain, humDomain, co2Domain } = computeSensorDomains((page?.areas ?? []).map((a) => areaHistory(history, a.name)));
    const domain = { temperature: tempDomain, humidity: humDomain, co2: co2Domain }[reading];
    const key = ({ temperature: "temp", humidity: "humidity", co2: "co2" } as const)[reading];
    const values = points.map((p) => p[key]).filter((v): v is number => v != null);
    if (values.length > 0 && domain) {
      sub = `最低 ${readingText(reading, Math.min(...values))} · 最高 ${readingText(reading, Math.max(...values))}`;
      chart = <SensorChart metric={reading} history={points} domain={domain}
        acSegments={acSegments(history, page, room)} dehumSegments={dehumidifierSegmentsAt(history, page, room)} />;
    }
  }
  return (
    <>
      <PanelTitle title={title} />
      {/* 手機上數字和圖放在一起、置中；圖不撐滿整個畫面。 */}
      <div className="my-auto flex min-h-0 w-full flex-col items-center">
        <div className="mb-6 mt-2 flex shrink-0 flex-col items-center">
          <p className="num text-[76px] font-semibold leading-none tracking-tight">
            {now === null ? "—" : readingText(reading, now)}{reading === "co2" && now !== null && <span className="ml-1.5 text-[24px] text-white/75">ppm</span>}
          </p>
          <p className="num mt-3 min-h-[26px] text-[17px] text-white/75">{sub}</p>
        </div>
        {chart ?? <p className="py-10 text-[15px] text-white/75">還沒有 24 小時的資料</p>}
      </div>
    </>
  );
}
