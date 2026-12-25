"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { DateRow, TimeRow } from "@/components/lists/fields";
import { DetailSheet, Group, Row, SelectRow, Toggle } from "@/components/ui/sheet";
import type { DevicesPage } from "@/lib/api";
import type { UiDevice } from "@/lib/devices";

export interface ScheduleFormState {
  kind: "ac" | "ir" | "dehumidifier";
  name: string;
  params: Record<string, unknown>;
  due_local: string; // "YYYY-MM-DD HH:MM"
}

export interface ScheduleFormInitial {
  trigger_date: string; // YYYY-MM-DD
  trigger_time: string; // HH:MM
  ac?: { power: boolean; temperature: number; mode: string; fanSpeed: string };
  dehumidifier?: { power: boolean; mode: string; humidity: number | undefined };
  ir?: { button: string };
}

interface Props {
  title: string;
  open: boolean;
  /** 編輯時是原本那筆；新增時不給。 */
  initial?: ScheduleFormInitial;
  device: UiDevice;
  options: DevicesPage["options"];
  /** 收到表單的完整狀態；失敗就丟出錯誤，表單會留著並顯示原因。 */
  onSubmit: (state: ScheduleFormState) => Promise<void>;
  onCancel: () => void;
}

const same = (values: string[]) => values.map((value) => ({ value, label: value }));

/** 一台設備的排程，新增與編輯共用。父層用 `key` 重新掛載來帶入初始值。
 *  從面板裡打開，面板有自己的位移動畫，所以掛到 body 才蓋得住整個畫面。 */
export function ScheduleForm({ title, open, initial, device, options, onSubmit, onCancel }: Props) {
  const [date, setDate] = useState(initial?.trigger_date ?? "");
  const [time, setTime] = useState(initial?.trigger_time ?? "");
  const [power, setPower] = useState(initial?.ac?.power ?? initial?.dehumidifier?.power ?? true);
  const [temperature, setTemperature] = useState(initial?.ac?.temperature ?? 26);
  const [mode, setMode] = useState(initial?.ac?.mode || initial?.dehumidifier?.mode || (device.kind === "ac" ? options.ac.modes[0]?.value : "") || "");
  const [fan, setFan] = useState(initial?.ac?.fanSpeed || options.ac.fan_speeds[0]?.value || "");
  const [humidity, setHumidity] = useState(initial?.dehumidifier?.humidity);
  const [button, setButton] = useState(initial?.ir?.button ?? "");
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState<string | null>(null);

  function params(): Record<string, unknown> | null {
    if (device.kind === "ir") return button ? { button } : null;
    if (!power) return { power: "off" };
    if (device.kind === "ac") return { power: "on", temperature, ...(mode && { mode }), ...(fan && { fan_speed: fan }) };
    return { power: "on", ...(mode && { mode }), ...(humidity && { humidity }) };
  }

  const { min, max } = options.ac.temperature;
  const temperatures = Array.from({ length: max - min + 1 }, (_, i) => ({ value: String(min + i), label: `${min + i}°C` }));
  const chosen = params();
  async function save() {
    if (device.kind === "sensor" || !chosen || !date || !time || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSubmit({ kind: device.kind, name: device.name, params: chosen, due_local: `${date} ${time}` });
    } catch (e) {
      setError(e instanceof Error ? e.message : "送出失敗");
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  }

  return createPortal(
    // data-control：React 的點擊會從這裡冒泡回面板，標記成控制項才不會被當成點空白處而關掉面板。
    <div data-control><DetailSheet open={open} title={title} onCancel={onCancel} onSave={() => void save()} saveDisabled={saving || !chosen || !date || !time}>
      {error && <p role="alert" className="mb-4 px-4 text-[14px] text-warm">{error}</p>}
      <Group>
        <DateRow label="日期" day={date} onChange={setDate} />
        <TimeRow label="時間" time={time} empty="選時間" onChange={setTime} />
      </Group>
      <Group>
        {device.kind === "ir" ? (
          <SelectRow label="按鈕" value={button} options={same(device.ir.buttons.map((b) => b.label))} onChange={setButton} />
        ) : (
          <Row label="電源"><Toggle label="電源" on={power} onChange={setPower} /></Row>
        )}
        {device.kind === "ac" && power && (
          <>
            <SelectRow label="溫度" value={String(temperature)} options={temperatures} onChange={(value) => setTemperature(Number(value))} />
            <SelectRow label="模式" value={mode} options={options.ac.modes} onChange={setMode} />
            <SelectRow label="風速" value={fan} options={options.ac.fan_speeds} onChange={setFan} />
          </>
        )}
        {device.kind === "dehumidifier" && power && (
          <>
            <SelectRow label="模式" value={mode} options={same(device.dehumidifier.options.modes)} onChange={setMode} />
            <SelectRow label="目標濕度" value={humidity ? String(humidity) : ""} onChange={(value) => setHumidity(Number(value) || undefined)}
              options={device.dehumidifier.options.humidity.map((h) => ({ value: String(h), label: `${h}%` }))} />
          </>
        )}
      </Group>
    </DetailSheet></div>, document.body);
}
