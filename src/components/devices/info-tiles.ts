import { AppWindow, Clapperboard, Cpu, House, ImageIcon, Sun, Thermometer, UserRound } from "lucide-react";
import type { TileInfo } from "@/components/ui/tile";
import { memoryPressureDisplay, relativeFromHeartbeat, validSocTemperature, watchdogSummary, watchdogViews, type ComputerPC } from "@/lib/computer";
import { automationTimeLabel, automationView, observationText, type HaAutomationLog, type HaObservation } from "@/lib/home-assistant";
import { THEATER_TV_STATE_LABELS, type TheaterSummary } from "@/lib/theater";
import { BATTERY_LOW, frameTimeLabel } from "@/lib/eink-frame";
import type { EinkFrame, SensorNow } from "@/lib/api";

// 只看不控制的方塊：有狀況時方塊的第三行寫紅字，不能等點開才知道。

export function sensorTile(s: SensorNow): TileInfo {
  const base = { icon: Thermometer, hue: "orange" as const, title: s.name };
  if (!s.available) return { ...base, on: false, text: "沒有讀數" };
  return { ...base, on: true, value: s.temperature !== undefined ? `${s.temperature.toFixed(1)}°` : undefined,
    text: s.humidity !== undefined ? `${Math.round(s.humidity)}%` : undefined, note: s.co2 !== undefined ? `CO₂ ${s.co2} ppm` : undefined };
}

export function observationTile(item: HaObservation, fresh: boolean): TileInfo {
  const known = fresh && item.available && item.value !== null;
  const presence = item.kind === "occupancy";
  return { icon: presence ? UserRound : Sun, hue: presence ? "green" : "yellow", on: known && (!presence || item.value === true),
    title: item.name, text: observationText(item, fresh), note: item.area && item.area !== item.name ? item.area : undefined };
}

export function automationTile(data: HaAutomationLog | null, failed: boolean): TileInfo {
  const base = { icon: House, hue: "green" as const, title: "家庭自動化" };
  if (!data) return failed ? { ...base, on: true, note: "讀取失敗", alert: true } : { ...base, on: false, text: "讀取中…" };
  const { notice, runs } = automationView(data);
  if (notice === "unconfigured") return { ...base, on: false, text: "後端尚未設定" };
  if (notice === "not_shared") return { ...base, on: false, text: "還沒開啟分享" };
  const last = runs[0] ? `${automationTimeLabel(runs[0].at)} ${runs[0].name}` : "還沒有執行記錄";
  if (notice === "offline" || failed) return { ...base, on: true, text: last, note: notice === "offline" ? "連不上 Home Assistant" : "顯示上次資料", alert: true };
  return { ...base, on: true, text: last };
}

export function theaterTile(summary: TheaterSummary | null, unreachable: boolean): TileInfo {
  const base = { icon: Clapperboard, hue: "green" as const, title: "劇院連動" };
  if (!summary) return { ...base, on: true, note: "讀取失敗，控制暫停", alert: true };
  const flags = Object.values(summary.flags ?? {});
  const on = flags.filter(Boolean).length;
  const tv = THEATER_TV_STATE_LABELS[summary.monitor?.last_tv_state ?? ""];
  const text = [`${on}/${flags.length} 項開啟`, tv ? `電視${tv}` : null].filter(Boolean).join(" · ");
  const health = summary.health;
  const trouble = unreachable ? "離線，顯示上次資料"
    : health?.flags_error ? "設定檔讀取異常"
    : Object.values(summary.devices ?? {}).some((d) => d?.stale || d?.error) ? "部分設備狀態未更新"
    : health?.appletv?.stale ? "Apple TV 監控沒有心跳"
    : health?.update?.status && !["updated", "up_to_date", "pending"].includes(health.update.status) ? "自動更新需要留意"
    : null;
  return trouble ? { ...base, on: true, text, note: trouble, alert: true } : { ...base, on: on > 0, text };
}

export function frameTile(frame: EinkFrame): TileInfo {
  const base = { icon: ImageIcon, hue: "green" as const, title: "電子相框", on: frame.enabled,
    text: !frame.enabled ? "關閉" : frame.shown_at !== null ? `${frameTimeLabel(frame.shown_at)} 更新` : "還沒更新過" };
  if (frame.late) return { ...base, note: "沒有按時更新", alert: true };
  if (frame.battery !== null && frame.battery < BATTERY_LOW) return { ...base, note: `電量 ${frame.battery}%`, alert: true };
  return base;
}

export function computerTile(pc: ComputerPC): TileInfo {
  const soc = validSocTemperature(pc.current?.smc_temperature?.tcmb_c);
  const base = { icon: pc.current?.smc_temperature != null ? Cpu : AppWindow, hue: "green" as const, title: pc.hostname || pc.ip };
  if (!pc.online) return { ...base, on: true, note: `離線 · ${relativeFromHeartbeat(pc.last_heartbeat_at)}`, alert: true };
  const temp = soc ?? pc.current?.cpu_temp_c ?? null;
  const reading = [pc.current?.cpu_pct != null ? `CPU ${Math.round(pc.current.cpu_pct)}%` : null, temp != null ? `${Math.round(temp)}°C` : null].filter(Boolean).join(" · ");
  const watchdogs = watchdogSummary(watchdogViews(pc.current?.watchdogs, pc.online) ?? []);
  if (watchdogs && watchdogs.state !== "ok") return { ...base, on: true, text: reading, note: watchdogs.text.replace(/^背景服務：/, ""), alert: true };
  const level = pc.current?.memory_pressure?.level;
  if (level === "warning" || level === "critical") return { ...base, on: true, text: reading, note: `記憶體壓力${memoryPressureDisplay(level).label}`, alert: true };
  return { ...base, on: true, text: reading || "在線" };
}
