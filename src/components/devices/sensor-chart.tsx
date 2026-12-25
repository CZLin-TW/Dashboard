"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type SensorChartPoint, type SensorHistoryRaw, dayTicks, hhmm, toSensorChartHistory } from "@/lib/sensor";
import type { AcSegment } from "@/lib/ac";
import { modeColor } from "@/lib/ac";
import type { DehumOnSegment } from "@/lib/dehumidifier";

// 除濕機 on 區段用的斜紋 pattern id。空調維持實心色塊、除濕機用斜紋，兩者重疊時靠
// 「實心 vs 斜紋」的材質差異辨識（與顏色無關）。fresh 綠 = 設計系統的除濕機代表色。
const DEHUM_PATTERN_ID = "dehum-hatch";

interface SubChartProps {
  data: SensorChartPoint[];
  ticks: number[];
  yTicks: number[];
  dataKey: "temp" | "humidity" | "co2";
  color: string;
  unit: string;
  domain: [number, number];
  acSegments?: AcSegment[];
  dehumSegments?: DehumOnSegment[];
}

function SubChart({ data, ticks, yTicks, dataKey, color, unit, domain, acSegments, dehumSegments }: SubChartProps) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <LineChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {/* 除濕機 on 區段的斜紋（45°）。底色全透明，只有線條；線條明顯但仍讓溫濕度折線可讀。 */}
          <pattern id={DEHUM_PATTERN_ID} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-fresh)" strokeWidth="1.6" strokeOpacity={0.55} />
          </pattern>
        </defs>
        <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 3" vertical={false} />
        {/* AC on 區段背景色塊（畫在 grid 之後、line 之前，視覺在 line 底下）。
            ifOverflow="hidden"：跨越可視時間邊界的 AC 段裁切到 chart 區內，不
            溢出到 Y 軸標籤區。data 短時（新 sensor 累積中）尤其重要。 */}
        {acSegments?.map((seg, i) => (
          <ReferenceArea
            key={`ac-${i}`}
            x1={seg.startT}
            x2={seg.endT}
            fill={modeColor(seg.mode)}
            fillOpacity={0.18}
            strokeOpacity={0}
            ifOverflow="hidden"
          />
        ))}
        {/* 除濕機 on 區段：斜紋 pattern，可與 AC 實心色塊同時顯示且互相可識別。 */}
        {dehumSegments?.map((seg, i) => (
          <ReferenceArea
            key={`dh-${i}`}
            x1={seg.startT}
            x2={seg.endT}
            fill={`url(#${DEHUM_PATTERN_ID})`}
            strokeOpacity={0}
            ifOverflow="hidden"
          />
        ))}
        <XAxis
          dataKey="t"
          type="number"
          domain={["dataMin", "dataMax"]}
          ticks={ticks}
          tickFormatter={hhmm}
          tick={{ fontSize: 10, fill: "var(--color-mute)" }}
          stroke="var(--color-line)"
        />
        <YAxis
          domain={domain}
          ticks={yTicks}
          interval={0}
          tick={{ fontSize: 10, fill: "var(--color-mute)" }}
          stroke="var(--color-line)"
          width={48}
        />
        <Tooltip
          contentStyle={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-line)",
            borderRadius: 10,
            fontSize: 12,
          }}
          labelFormatter={(t) => hhmm(Number(t))}
          formatter={(v) => [`${v}${unit}`, null]}
          separator=""
        />
        <Line
          type="monotone"
          dataKey={dataKey}
          stroke={color}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** 從 domain 跟 step 算明確 ticks（避免 Recharts auto-tick 對奇數差範圍挑出
 *  非整數倍 tick 造成數值斷層、看起來不規則的問題）。 */
function makeYTicks(domain: [number, number], step: number): number[] {
  const [lo, hi] = domain;
  const start = Math.ceil(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= hi + 1e-9; v += step) {
    ticks.push(v);
  }
  return ticks;
}

export type Metric = "temperature" | "humidity" | "co2";

const METRICS = {
  temperature: { dataKey: "temp", unit: "°C", color: "var(--color-chart-temperature)", step: ([lo, hi]: [number, number]) => (hi - lo <= 8 ? 1 : 2) },
  humidity: { dataKey: "humidity", unit: "%", color: "var(--color-chart-humidity)", step: () => 5 },
  co2: { dataKey: "co2", unit: " ppm", color: "var(--color-chart-co2)", step: () => 200 },
} as const;

interface Props {
  metric: Metric;
  history: SensorHistoryRaw[];
  domain: [number, number];
  /** 這個區域的空調開著的時段，畫在背景（實心色塊）。空 array 不畫。 */
  acSegments?: AcSegment[];
  /** 這個區域的除濕機開著的時段，畫在背景（斜紋）。空 array 不畫。 */
  dehumSegments?: DehumOnSegment[];
}

/** 一個區域一種數值的 24 小時折線圖，背景可疊空調與除濕機開著的時段。 */
export function SensorChart({ metric, history, domain, acSegments, dehumSegments }: Props) {
  const { dataKey, unit, color, step } = METRICS[metric];
  const data = toSensorChartHistory(history);
  if (data.length === 0) {
    return <p className="px-1 text-xs text-mute">等待資料累積...</p>;
  }

  const hasAc = (acSegments?.length ?? 0) > 0;
  const hasDehum = (dehumSegments?.length ?? 0) > 0;

  return (
    <div className="space-y-1">
      {(hasAc || hasDehum) && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[10px] text-mute">
          {hasAc && (
            <span className="inline-flex items-center gap-1">
              <span className="inline-block h-2.5 w-3.5 rounded-[2px]" style={{ background: "var(--color-cool)", opacity: 0.45 }} />
              空調
            </span>
          )}
          {hasDehum && (
            <span className="inline-flex items-center gap-1">
              {/* 自帶 pattern（比 chart 上的更明顯一點），不依賴 chart SVG 的 defs */}
              <svg width="14" height="10" style={{ display: "block" }}>
                <defs>
                  <pattern id={`${DEHUM_PATTERN_ID}-legend`} patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="5" stroke="var(--color-fresh)" strokeWidth="1.6" strokeOpacity={0.8} />
                  </pattern>
                </defs>
                <rect width="14" height="10" rx="2" fill={`url(#${DEHUM_PATTERN_ID}-legend)`} />
              </svg>
              除濕機
            </span>
          )}
        </div>
      )}
      <SubChart data={data} ticks={dayTicks(data[data.length - 1].t)} yTicks={makeYTicks(domain, step(domain))} dataKey={dataKey}
        color={color} unit={unit} domain={domain} acSegments={acSegments} dehumSegments={dehumSegments} />
    </div>
  );
}
