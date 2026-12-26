import type { EinkFrame } from "./api";

export const BATTERY_LOW = 20;          // 與 HomeButler 發通知的門檻相同

/** 設定的時間是家裡的時間，所以一律照台灣時間算，不看手機所在的時區。 */
function atHome(seconds: number) {
  const home = seconds + 8 * 3600;
  const iso = new Date(home * 1000).toISOString();
  return { day: Math.floor(home / 86400), date: iso.slice(5, 10).replace("-", "/"), clock: iso.slice(11, 16) };
}

/** 今天只寫時間，前後一天寫「昨天」「明天 06:00」，其他寫日期。 */
export function frameTimeLabel(seconds: number, now = Date.now()): string {
  const at = atHome(seconds);
  const days = at.day - atHome(now / 1000).day;
  if (days === 0) return at.clock;
  return `${days === 1 ? "明天" : days === -1 ? "昨天" : at.date} ${at.clock}`;
}

/** 下次更新的時間；約好的時間已經過了（相框沒醒來）或還不知道就是 null。 */
export function nextUpdate(frame: EinkFrame, now = Date.now()): string | null {
  return frame.next_at === null || frame.next_at * 1000 < now ? null : frameTimeLabel(frame.next_at, now);
}

/** 改過時間之後，相框還會照先前約好的時間醒來一次，那時才拿到新的時間。回傳那次的時間；已經一致就是 null。 */
export function oldWakeUp(frame: EinkFrame, now = Date.now()): string | null {
  if (!frame.enabled || frame.next_at === null || frame.times.includes(atHome(frame.next_at).clock)) return null;
  return nextUpdate(frame, now);
}

/** 可以存的時間：每一格都有、沒有重複。 */
export const timesReady = (times: string[]) => times.every(Boolean) && new Set(times).size === times.length;
