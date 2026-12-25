// 感測器歷史的圖表格式（由 lib/devices.ts 從 HomeButler 的 /v2/history 轉來）。

export interface SensorHistoryRaw {
  t: number;                      // unix seconds
  temp: number | null;
  humidity: number | null;
  co2?: number | null;            // Meter Pro CO2 才有；一般溫濕度感測器 null
}

// Chart 點：時間用 ms（跟 PC 監控 chart 一致，方便共用 X axis logic）。
export interface SensorChartPoint {
  t: number;
  temp: number | null;
  humidity: number | null;
  co2: number | null;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

/** 24 小時圖的時間刻度：從最右邊的整點往回，每 6 小時一個。 */
export function dayTicks(rightmost: number): number[] {
  const hour = new Date(rightmost);
  hour.setMinutes(0, 0, 0);
  const ticks: number[] = [];
  for (let t = hour.getTime(); t >= rightmost - DAY_MS; t -= DAY_MS / 4) ticks.push(t);
  return ticks.reverse();
}

export function hhmm(t: number): string {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// home-butler polling 每 5 分鐘一次。相鄰兩點超過這個就視為 gap、插 null
// 讓 Recharts 斷線。
const SENSOR_GAP_THRESHOLD_MS = 600 * 1000;

export function toSensorChartHistory(raw: SensorHistoryRaw[]): SensorChartPoint[] {
  const out: SensorChartPoint[] = [];
  let prevT: number | null = null;
  for (const p of raw) {
    const tMs = p.t * 1000;
    if (prevT !== null && tMs - prevT > SENSOR_GAP_THRESHOLD_MS) {
      out.push({ t: (prevT + tMs) / 2, temp: null, humidity: null, co2: null });
    }
    out.push({ t: tMs, temp: p.temp, humidity: p.humidity, co2: p.co2 ?? null });
    prevT = tMs;
  }
  return out;
}

/** 跨多個感測器算共用 Y 範圍（round 到整數 + buffer），讓多張 chart 視覺對齊。
 *  co2Domain 只統計有 co2 值的點；沒任何 co2 sensor 時回 null。 */
export function computeSensorDomains(
  series: SensorHistoryRaw[][],
): { tempDomain: [number, number]; humDomain: [number, number]; co2Domain: [number, number] | null } {
  const points = series.flat();
  const temps = points.map((p) => p.temp).filter((v): v is number => v != null);
  const hums = points.map((p) => p.humidity).filter((v): v is number => v != null);
  const co2s = points.map((p) => p.co2).filter((v): v is number => v != null);
  const tempDomain: [number, number] = temps.length === 0 ? [10, 35]
    : [Math.floor(Math.min(...temps)) - 1, Math.ceil(Math.max(...temps)) + 1];
  const humDomain: [number, number] = hums.length === 0 ? [30, 90]
    : [Math.max(0, Math.floor(Math.min(...hums) / 5) * 5 - 5), Math.min(100, Math.ceil(Math.max(...hums) / 5) * 5 + 5)];
  // CO2: 100 ppm 整數 + buffer；室外 ~400，室內密閉空間可飆到 2000+
  const co2Domain: [number, number] | null = co2s.length === 0 ? null
    : [Math.max(0, Math.floor(Math.min(...co2s) / 100) * 100 - 100), Math.ceil(Math.max(...co2s) / 100) * 100 + 100];
  return { tempDomain, humDomain, co2Domain };
}
