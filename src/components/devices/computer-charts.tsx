"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, ChartFrame, FRAME, GRID, TICK, TOOLTIP } from "@/components/devices/chart-frame";
import { PC_COLORS, powerAxisMax, type ComputerChartPoint } from "@/lib/computer";
import { dayTicks, hhmm } from "@/lib/sensor";

interface Series { key: "cpu" | "gpu" | "ram" | "pressure" | "cpuTemp" | "gpuTemp" | "socTemp" | "power"; name: string; color: string }

/** 一張圖一個單位，不用副座標軸。 */
function Chart({ title, unit, series, history, domain, yTicks, digits = 0 }: {
  title: string; unit: string; series: Series[]; history: ComputerChartPoint[]; domain: [number, number]; yTicks: number[]; digits?: number;
}) {
  return (
    <ChartFrame size="half" legend={
      <>
        <span className="font-medium text-white">{title} {unit}</span>
        {series.length > 1 && series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="h-[3px] w-3.5 rounded-full" style={{ background: s.color }} />{s.name}
          </span>
        ))}
      </>
    }>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={history} margin={{ top: FRAME.top, right: FRAME.right, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="t" type="number" domain={["dataMin", "dataMax"]} ticks={dayTicks(history[history.length - 1].t)} tickFormatter={hhmm}
            tick={TICK} stroke={AXIS} tickLine={false} height={FRAME.axis} />
          <YAxis domain={domain} ticks={yTicks} interval={0} tick={TICK} axisLine={false} tickLine={false} width={FRAME.left} />
          <Tooltip contentStyle={TOOLTIP} labelFormatter={(t) => hhmm(Number(t))} formatter={(v) => `${Number(v).toFixed(digits)} ${unit}`} />
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2.5} strokeLinecap="round"
              dot={false} connectNulls={false} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

/** 打開時捲到看得見，不然手機上按了「更多圖表」像沒有反應。 */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest", behavior: "smooth" });

interface Props {
  /** caller 已用 toChartHistory 轉好、且確認非空。 */
  history: ComputerChartPoint[];
  /** 溫度圖共用的 Y 軸範圍（整數 °C），換著看不同電腦時高低才比得出來。 */
  tempDomain: [number, number];
  /** Mac 畫記憶體壓力，其他畫 RAM。 */
  memoryPressure: boolean;
  /** 「更多圖表」打開了：目前只有整機功耗。 */
  more: boolean;
}

/** 使用率與溫度一直顯示，其他的打開「更多圖表」才畫。 */
export function ComputerCharts({ history, tempDomain, memoryPressure, more }: Props) {
  const temperatures = ([
    { key: "socTemp", name: "SoC", color: PC_COLORS.soc },
    { key: "cpuTemp", name: "CPU", color: PC_COLORS.cpu },
    { key: "gpuTemp", name: "GPU", color: PC_COLORS.gpu },
  ] satisfies Series[]).filter((s) => history.some((p) => p[s.key] != null));
  // 明確指定刻度，避免 Recharts 對奇數差的範圍挑出 47、53 這種數字。
  const step = tempDomain[1] - tempDomain[0] <= 30 ? 10 : 20;
  const tempTicks: number[] = [];
  for (let v = Math.ceil(tempDomain[0] / step) * step; v <= tempDomain[1]; v += step) tempTicks.push(v);
  const powerMax = powerAxisMax(history);

  return (
    <>
      <Chart title="使用率" unit="%" history={history} domain={[0, 100]} yTicks={[0, 50, 100]} series={[
        { key: "cpu", name: "CPU", color: PC_COLORS.cpu },
        { key: "gpu", name: "GPU", color: PC_COLORS.gpu },
        memoryPressure ? { key: "pressure", name: "記憶體壓力", color: PC_COLORS.ram } : { key: "ram", name: "RAM", color: PC_COLORS.ram },
      ]} />
      {temperatures.length > 0 && <Chart title="溫度" unit="°C" history={history} domain={tempDomain} yTicks={tempTicks} series={temperatures} />}
      {more && (
        <div ref={reveal} className="shrink-0">
          <Chart title="整機功耗" unit="W" digits={1} history={history} domain={[0, powerMax]} yTicks={[0, powerMax / 2, powerMax]}
            series={[{ key: "power", name: "功耗", color: PC_COLORS.power }]} />
        </div>
      )}
    </>
  );
}
