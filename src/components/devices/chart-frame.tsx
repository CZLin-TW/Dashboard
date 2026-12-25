import type { ReactNode } from "react";

/** 區域圖（溫度、濕度、CO2、有沒有人）共用的尺寸：切換時卡片一樣大、時間刻度在同一個位置。
 *  這裡不能用到 recharts（見 lazy-charts.tsx）。 */
export const FRAME = { height: 140, top: 6, right: 8, left: 32, axis: 20 } as const;

/** 圖上方那一列（圖例）的高度，沒有圖例也留著。 */
const LEGEND = 20;

/** 整張圖的高度，載入中的佔位用。 */
export const FRAME_HEIGHT = LEGEND + FRAME.height;

export function ChartFrame({ legend, children }: { legend?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="flex items-start gap-x-3 text-[10px] leading-[14px] text-mute" style={{ height: LEGEND, paddingLeft: FRAME.left }} aria-live="polite">{legend}</div>
      {children}
    </div>
  );
}
