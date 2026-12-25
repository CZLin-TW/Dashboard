import type { EinkFrame } from "./api";
import { automationTimeLabel } from "./home-assistant";

export const BATTERY_LOW = 20;          // 與 HomeButler 發通知的門檻相同

const clock = (at: Date) => `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;

/** 相框的時間：今天只寫時間，明天寫「明天 06:00」，過去的照自動化的寫法。 */
export function frameTimeLabel(seconds: number, now = new Date()): string {
  const at = new Date(seconds * 1000);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return at.toDateString() === tomorrow.toDateString() ? `明天 ${clock(at)}` : automationTimeLabel(seconds, now);
}

/** 改過時間之後，相框還會照先前約好的時間醒來一次，那時才拿到新的時間。回傳那次的時間；已經一致就是 null。 */
export function oldWakeUp(frame: EinkFrame, now = Date.now()): string | null {
  if (!frame.enabled || frame.next_at === null || frame.next_at * 1000 < now) return null;
  return frame.times.includes(clock(new Date(frame.next_at * 1000))) ? null : frameTimeLabel(frame.next_at, new Date(now));
}

/** 可以存的時間：每一格都有、沒有重複。 */
export const timesReady = (times: string[]) => times.every(Boolean) && new Set(times).size === times.length;
