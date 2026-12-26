import type { ReactNode } from "react";

/** 24 小時圖共用的邊界。有沒有人沒有 Y 軸，左右都用 `right`。
 *  這裡不能用到 recharts（見 lazy-charts.tsx）。 */
export const FRAME = { top: 8, right: 14, left: 40, axis: 26 } as const;

/** 深色面板上折線圖共用的樣子。 */
export const TICK = { fontSize: 13, fill: "rgba(255,255,255,0.65)" };
export const GRID = "rgba(255,255,255,0.14)";
export const AXIS = "rgba(255,255,255,0.3)";
export const TOOLTIP = { background: "rgba(30,35,38,0.92)", border: "none", borderRadius: 14, fontSize: 15 };

// 高度固定、不撐滿面板：手機上拉滿會變成一張細長的圖，曲線的起伏看起來也會誇大。面板不夠高時才縮。
const SIZE = {
  full: "min-h-[180px] flex-[0_1_260px] sm:basis-[300px]",
  /** 一個面板放兩三張時。 */
  half: "min-h-[140px] flex-[0_1_190px] sm:basis-[200px]",
  /** 只有色帶。 */
  band: "h-[200px] shrink-0",
};

/** 直接畫在深色面板上的圖。沒有圖例也留著那一列；沒有內容時當載入中的佔位。 */
export function ChartFrame({ legend, size = "full", children }: { legend?: ReactNode; size?: keyof typeof SIZE; children?: ReactNode }) {
  return (
    <div data-control className={`flex w-full flex-col ${SIZE[size]}`}>
      <div className="flex h-7 shrink-0 items-start gap-x-4 text-[13px] leading-[18px] text-white/75" style={{ paddingLeft: size === "band" ? FRAME.right : FRAME.left }} aria-live="polite">{legend}</div>
      <div className="relative min-h-0 flex-1"><div className="absolute inset-0">{children}</div></div>
    </div>
  );
}
