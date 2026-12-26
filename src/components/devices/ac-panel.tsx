"use client";

import { useRef, useState } from "react";
import { AirVent, Flame, Send, Snowflake, Wind } from "lucide-react";
import { PanelTitle, Ring, SettingsLine, SelectPill } from "@/components/ui/panel";
import { C, type TileInfo } from "@/components/ui/tile";
import { failureText, Notice, scheduleNote } from "@/components/devices/control";
import { send, type Ac, type DevicesPage } from "@/lib/api";
import { optionValue } from "@/lib/devices";
import { schedulesFor } from "@/lib/schedule";

export const MODE_COLOR: Record<string, string> = { 冷氣: C.blue, 暖氣: C.orange, 除濕: C.teal, 送風: "#7FA3B8", 自動: C.green };
const MODE_ICON = { 冷氣: Snowflake, 暖氣: Flame, 送風: Wind } as Record<string, typeof AirVent>;

export function acTile(ac: Ac, page: DevicesPage): TileInfo {
  const known = ac.available && ac.power !== null;
  const on = known && ac.power === "on";
  const note = scheduleNote(schedulesFor(page, ac.name));
  return {
    icon: (on && ac.mode && MODE_ICON[ac.mode]) || AirVent,
    hue: ac.mode === "暖氣" ? "orange" : ac.mode === "除濕" ? "teal" : "blue",
    on,
    title: ac.name,
    value: on && ac.temperature !== null ? `${ac.temperature}°` : undefined,
    text: !known ? "狀態未知" : on ? [ac.mode, ac.fan].filter(Boolean).join(" · ") : "關閉",
    note: note?.text,
    alert: note?.alert,
  };
}

interface Draft { mode: string; temperature: number; fan: string }

/** 溫度、模式（含關閉）、風速一起改好再按「送出設定」；沒送就關掉面板＝放棄。 */
export function AcPanel({ ac, page, onChanged }: { ac: Ac; page: DevicesPage; onChanged: () => Promise<unknown> }) {
  const { modes, fan_speeds: fans, temperature: range } = page.options.ac;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);

  const lastMode = optionValue(modes, ac.mode) || "cool";
  const current: Draft = {
    mode: ac.power === "on" ? lastMode : "off",
    temperature: ac.temperature ?? 26,
    fan: optionValue(fans, ac.fan) || "auto",
  };
  const shown = draft ?? current;
  const off = shown.mode === "off";
  const changed = draft !== null && (
    draft.mode !== current.mode || (!off && (draft.temperature !== current.temperature || draft.fan !== current.fan))
  );
  const locked = sending || !ac.available;
  const change = (next: Partial<Draft>) => { setFailure(null); setDraft({ ...shown, ...next }); };
  /** 關著時轉溫度或改風速，就是要開。 */
  const turnOn = off ? { mode: lastMode } : {};

  async function submit() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSending(true);
    setFailure(null);
    let sent = false;
    try {
      await send("POST", `devices/ac/${encodeURIComponent(ac.name)}`, off
        ? { power: "off" }
        : { power: "on", temperature: shown.temperature, mode: shown.mode, fan_speed: shown.fan });
      sent = true;
    } catch (error) {
      setFailure(failureText(error));
    } finally {
      await onChanged();
      if (sent) setDraft(null);
      setSending(false);
      inFlight.current = false;
    }
  }

  const roomTemperature = page.areas.find((a) => a.name === ac.location)?.temperature ?? undefined;
  const modeLabel = modes.find((m) => m.value === shown.mode)?.label ?? "";
  const note = scheduleNote(schedulesFor(page, ac.name));
  const notice = !ac.available ? "HA 空調狀態未知，暫時無法控制。連線恢復後會重新顯示目前設定。"
    : failure ?? (ac.uncertain ? "上次指令結果未知，請先確認空調；可重新指定完整設定。" : null);

  return (
    <>
      <PanelTitle title={ac.name} sub={roomTemperature !== undefined ? `目前 ${roomTemperature.toFixed(1)}°` : undefined} />
      <div className="flex w-full flex-1 items-center justify-center sm:py-5">
        <Ring
          min={range.min} max={range.max} value={shown.temperature} color={MODE_COLOR[modeLabel] ?? C.blue}
          current={roomTemperature} off={off || !ac.available} label={`${ac.name}溫度`}
          center={!ac.available ? "—" : off ? "關閉" : `${shown.temperature}°`}
          sub={off ? undefined : modeLabel}
          onChange={(temperature) => { if (!locked) change({ temperature, ...turnOn }); }}
        />
      </div>
      <div className="flex w-full gap-3">
        <SelectPill label="模式" value={shown.mode} disabled={locked}
          options={[{ value: "off", label: "關閉" }, ...modes]} onChange={(mode) => change({ mode })} />
        <SelectPill label="風速" value={shown.fan} disabled={locked}
          options={fans} onChange={(fan) => change({ fan, ...turnOn })} />
      </div>
      <div className="mt-3 flex min-h-[40px] flex-col items-center gap-2">
        <Notice>{notice}</Notice>
        {note && <SettingsLine>{note.text}</SettingsLine>}
      </div>
      <div className="mt-3 flex h-[52px] items-center">
        {ac.available && (changed || ac.uncertain || sending) && (
          <button type="button" data-control disabled={sending} onClick={submit}
            className="flex h-[52px] items-center gap-2 rounded-full bg-white px-7 text-[16px] font-semibold text-[#22282B] disabled:opacity-60">
            <Send className="h-4 w-4" />{sending ? "送出中…" : "送出設定"}
          </button>
        )}
      </div>
    </>
  );
}
