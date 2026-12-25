"use client";

import { useRef, useState } from "react";
import { Droplets } from "lucide-react";
import { AutoModeChart } from "@/components/devices/lazy-charts";
import { failureText, Notice, PowerButton, scheduleNote } from "@/components/devices/control";
import { PanelTitle, Ring, ScheduleLine } from "@/components/ui/panel";
import { Group, Row, Toggle } from "@/components/ui/sheet";
import { C, type TileInfo } from "@/components/ui/tile";
import { send, type Dehumidifier, type DevicesPage, type History } from "@/lib/api";
import { isNight } from "@/lib/dehumidifier";
import { dehumidifierSegments, sensorHistory } from "@/lib/devices";
import { schedulesFor } from "@/lib/schedule";

const DEWPOINT = "dewpoint";
const NONE = "none";
const DURATION_OPTIONS = [0, 5, 10, 15, 20, 25, 30].map((v) => ({ value: String(v), label: v === 0 ? "立即" : `${v} 分` }));
const THRESHOLD_OPTIONS = [...[45, 50, 55, 60, 65].map((v) => ({ value: String(v), label: `${v}%` })), { value: DEWPOINT, label: "露點（日夜）" }];
const DEW_OPTIONS = [15, 16, 17, 18, 19, 20, 21].map((v) => ({ value: String(v), label: `${v}°C` }));
const NIGHT_DEW_OPTIONS = [...DEW_OPTIONS, { value: NONE, label: "只看上限" }];
const HOUR_OPTIONS = Array.from({ length: 24 }, (_, h) => ({ value: String(h), label: `${String(h).padStart(2, "0")}:00` }));
const CAP_OPTIONS = [50, 55, 60, 65, 70, 75].map((v) => ({ value: String(v), label: `${v}%` }));

type Rule = Dehumidifier["rule"];

/** 露點模式現在是由哪一條線決定目標。 */
function basisText(rule: Rule): string {
  if (rule.basis === "day") return `日間露點 ${rule.dew_in_effect}°C`;
  if (rule.basis === "night") return `夜間露點 ${rule.dew_in_effect}°C`;
  if (rule.basis === "cap") {
    const period = isNight(new Date().getHours(), rule.night_start, rule.night_end) ? "夜間" : "日間";
    return rule.no_temperature ? `沒有室溫，只看${period}濕度上限` : `${period}濕度上限`;
  }
  return "";
}

const targetOf = (rule: Rule) => rule.threshold_source === DEWPOINT
  ? `約 ${Math.round(rule.effective_threshold)}%（${basisText(rule)}）` : `${Math.round(rule.effective_threshold)}%`;

function phaseText(rule: Rule): string | null {
  if (!rule.auto_mode) return null;
  if (rule.phase === "armed_above") return `已連續超過門檻，再 ${rule.countdown_min} 分觸發開啟`;
  if (rule.phase === "armed_below") return `已連續低於門檻，再 ${rule.countdown_min} 分觸發關閉`;
  if (rule.phase === "sensor_lost_warning") return "感測器沒有回報，1 小時內未恢復將自動解除";
  return null;
}

export function dehumidifierTile(unit: Dehumidifier, page: DevicesPage): TileInfo {
  const power = unit.status.power;
  const note = scheduleNote(schedulesFor(page, unit.name));
  return {
    icon: Droplets, hue: "teal", on: power === true, title: unit.name,
    value: unit.sensor_humidity !== null ? `${Math.round(unit.sensor_humidity)}%` : undefined,
    text: power === null ? "狀態未知" : [unit.rule.auto_mode ? "自動" : "", power ? "運轉中" : "關閉"].filter(Boolean).join(" · "),
    note: note?.text, alert: note?.alert,
  };
}

/** 主面板與設定頁共用：送出、鎖定與錯誤訊息。 */
function useUnit(unit: Dehumidifier, onChanged: () => Promise<unknown>) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);

  async function act(path: "control" | "rule", method: "POST" | "PUT", body: Record<string, unknown>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    try {
      await send(method, `dehumidifiers/${encodeURIComponent(unit.name)}/${path}`, body);
    } catch (error) {
      setFailure(failureText(error));
    } finally {
      await onChanged();
      setBusy(false);
      inFlight.current = false;
    }
  }

  return {
    disabled: busy || !unit.controllable,
    command: (body: Record<string, unknown>) => act("control", "POST", body),
    setRule: (changes: Record<string, unknown>) => act("rule", "PUT", { auto_mode: unit.rule.auto_mode, ...changes }),
    notice: !unit.controllable ? "缺少控制資訊（Device ID、帳號或憑證），無法控制。"
      : busy ? "送出中…" : failure ?? (unit.status.error ? `最近一次讀取失敗：${unit.status.error}` : null),
  };
}

interface Props { unit: Dehumidifier; page: DevicesPage; onChanged: () => Promise<unknown> }

export function DehumidifierPanel({ unit, page, onChanged }: Props) {
  const { rule, status } = unit;
  const { disabled, command, setRule, notice } = useUnit(unit, onChanged);
  const [draft, setDraft] = useState<number | null>(null);
  const auto = rule.auto_mode;
  const needsMode = unit.options.humidity_needs_mode;
  const dew = auto && rule.threshold_source === DEWPOINT;
  // 自動時轉的是自動門檻；手動時轉的是機器自己的目標濕度，有的機型只有特定模式才能設。
  // 露點模式的目標是算出來的，要改到設定頁改，免得轉一下就把露點模式蓋掉。
  const adjustable = !disabled && !dew && (auto || !needsMode || status.mode === needsMode);
  const machineTarget = parseInt(status.target, 10);
  const target = auto || !Number.isFinite(machineTarget) ? Math.round(rule.effective_threshold) : machineTarget;
  const shown = draft ?? target;
  const note = scheduleNote(schedulesFor(page, unit.name));

  async function commit(value: number) {
    if (adjustable && value !== target) {
      await (auto ? setRule({ threshold: value, threshold_source: "fixed" }) : command({ humidity: value }));
    }
    setDraft(null);
  }

  return (
    <>
      <PanelTitle title={unit.name}
        sub={unit.sensor_humidity !== null ? `目前 ${Math.round(unit.sensor_humidity)}%` : undefined} />
      <div className="flex w-full flex-1 items-center justify-center">
        <Ring min={40} max={70} step={5} value={shown} color={C.teal} current={unit.sensor_humidity ?? undefined}
          off={status.power !== true && !auto} label={`${unit.name}目標濕度`} center={`${shown}%`} sub={dew ? basisText(rule) : "目標濕度"}
          onChange={(value) => { if (adjustable) setDraft(value); }} onCommit={commit} />
      </div>
      <div data-control className="flex h-14 w-full items-center justify-between rounded-full bg-black/28 pl-5 pr-3 text-[16px] font-semibold">
        自動
        <Toggle on={auto} label={`${unit.name}自動`} disabled={disabled} onChange={(on) => setRule({ auto_mode: on })} />
      </div>
      <div className="mt-3 flex min-h-[40px] flex-col items-center gap-2">
        <Notice>{notice ?? phaseText(rule)}</Notice>
        {note && <ScheduleLine>{note.text}</ScheduleLine>}
      </div>
      <div className="mt-5">
        <PowerButton on={status.power === true} disabled={disabled || auto} label={`${unit.name}電源`}
          onClick={() => command({ power: status.power === true ? "off" : "on" })} />
      </div>
    </>
  );
}

/** iOS 設定列上的下拉選單：值在右邊，點了用系統的選單。 */
function SelectRow({ label, value, options, onChange, disabled }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean;
}) {
  // 目前的值不在選項裡（例如後端存了別的數字）時照樣列出來，不能讓畫面顯示成別的值。
  const listed = options.some((o) => o.value === value) ? options : [{ value, label: value || "—" }, ...options];
  return (
    <Row label={label}>
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
        className="max-w-[60%] bg-transparent text-right text-[15px] text-cool disabled:opacity-40">
        {listed.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Row>
  );
}

export function DehumidifierSettings({ unit, page, onChanged, history }: Props & { history: History | null }) {
  const { rule, status } = unit;
  const { disabled, command, setRule, notice } = useUnit(unit, onChanged);
  const auto = rule.auto_mode;
  const dew = rule.threshold_source === DEWPOINT;
  const target = targetOf(rule);
  const needsMode = unit.options.humidity_needs_mode;
  const dewNote = `${unit.sensor_temperature !== null ? `現在室溫 ${unit.sensor_temperature}°C，` : ""}目標${target}。露點換算的濕度隨室溫變；高於濕度上限時以上限為準（防霉）。`;

  return (
    <>
      {notice && <p role="status" className="px-5 pb-3 text-[13px] text-warm">{notice}</p>}
      <Group title="自動" foot={dew ? dewNote : phaseText(rule) ?? undefined}>
        <SelectRow label="監控感測器" value={rule.sensor_name} disabled={disabled || auto}
          options={page.sensors.map((s) => ({ value: s.name, label: s.name }))} onChange={(sensor_name) => setRule({ sensor_name })} />
        <SelectRow label="目標濕度" value={dew ? DEWPOINT : String(rule.threshold)} disabled={disabled} options={THRESHOLD_OPTIONS}
          onChange={(v) => setRule(v === DEWPOINT ? { threshold_source: DEWPOINT } : { threshold: Number(v), threshold_source: "fixed" })} />
        <SelectRow label="持續多久才動作" value={String(rule.duration_min)} disabled={disabled} options={DURATION_OPTIONS}
          onChange={(v) => setRule({ duration_min: Number(v) })} />
        {dew && <SelectRow label="日間露點" value={String(rule.dew_day)} disabled={disabled} options={DEW_OPTIONS}
          onChange={(v) => setRule({ dew_day: Number(v) })} />}
        {dew && <SelectRow label="夜間露點" value={rule.dew_night === null ? NONE : String(rule.dew_night)} disabled={disabled}
          options={NIGHT_DEW_OPTIONS} onChange={(v) => setRule({ dew_night: v === NONE ? null : Number(v) })} />}
        {dew && <SelectRow label="日間濕度上限" value={String(rule.rh_cap_day)} disabled={disabled} options={CAP_OPTIONS}
          onChange={(v) => setRule({ rh_cap_day: Number(v) })} />}
        {dew && <SelectRow label="夜間濕度上限" value={String(rule.rh_cap_night)} disabled={disabled} options={CAP_OPTIONS}
          onChange={(v) => setRule({ rh_cap_night: Number(v) })} />}
        {dew && <SelectRow label="夜間開始" value={String(rule.night_start)} disabled={disabled} options={HOUR_OPTIONS}
          onChange={(v) => setRule({ night_start: Number(v) })} />}
        {dew && <SelectRow label="夜間結束" value={String(rule.night_end)} disabled={disabled} options={HOUR_OPTIONS}
          onChange={(v) => setRule({ night_end: Number(v) })} />}
      </Group>
      {!auto && (
        <Group title="手動">
          <SelectRow label="模式" value={status.mode} disabled={disabled}
            options={unit.options.modes.map((m) => ({ value: m, label: m }))} onChange={(mode) => command({ mode })} />
          {(!needsMode || status.mode === needsMode) && (
            <SelectRow label="機器的目標濕度" value={String(parseInt(status.target, 10) || "")} disabled={disabled}
              options={unit.options.humidity.map((h) => ({ value: String(h), label: `${h}%` }))}
              onChange={(v) => command({ humidity: Number(v) })} />
          )}
        </Group>
      )}
      {auto && history && (
        <Group title="過去 24 小時的濕度">
          <div className="py-4">
            <AutoModeChart sensorHistory={sensorHistory(history, rule.sensor_name)} onSegments={dehumidifierSegments(history, unit.name)}
              humidityOnThreshold={rule.on_at} humidityOffThreshold={rule.off_at}
              dewRule={dew ? { dewDay: rule.dew_day, dewNight: rule.dew_night, nightStart: rule.night_start, nightEnd: rule.night_end,
                rhCapDay: rule.rh_cap_day, rhCapNight: rule.rh_cap_night } : undefined} />
          </div>
        </Group>
      )}
    </>
  );
}
