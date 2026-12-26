import type { ReactNode } from "react";

/** 區域圖（溫度、濕度、CO2、有沒有人）共用的邊界。有沒有人沒有 Y 軸，左右都用 `right`。
 *  這裡不能用到 recharts（見 lazy-charts.tsx）。 */
export const FRAME = { top: 8, right: 14, left: 40, axis: 26 } as const;

/** 直接畫在深色面板上的圖：手機填滿剩下的高度，電腦固定高度；`short` 是只有色帶、不必高的圖。沒有圖例也留著那一列；沒有內容時當載入中的佔位。 */
export function ChartFrame({ legend, short, children }: { legend?: ReactNode; short?: boolean; children?: ReactNode }) {
  return (
    <div data-control className={`flex w-full flex-col ${short ? "h-[200px] shrink-0" : "min-h-[180px] flex-1 sm:basis-[300px]"}`}>
      <div className="flex h-7 shrink-0 items-start gap-x-4 text-[13px] leading-[18px] text-white/75" style={{ paddingLeft: short ? FRAME.right : FRAME.left }} aria-live="polite">{legend}</div>
      <div className="relative min-h-0 flex-1"><div className="absolute inset-0">{children}</div></div>
    </div>
  );
}
