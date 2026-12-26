"use client";

import type { ReactNode } from "react";
import { ChevronDown, ChevronRight, Minus, Plus, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { LightAreaChoice } from "@/lib/api";
import { dayLabel, newRule, RULE_KINDS, type Rule, ruleLabel, setEndDate, setEndTime, today, WEEK, type When } from "@/lib/recurrence";
import { Group, Row, Toggle } from "@/components/ui/sheet";
import { C } from "@/components/ui/tile";

const PLAIN = { background: "#F0EEE8", color: "#4C5450" } as const;
export const openPicker = (e: React.MouseEvent<HTMLInputElement>) => { try { e.currentTarget.showPicker(); } catch { /* 舊瀏覽器自己會開 */ } };

/** 新增那一行下面的快捷鈕。按下去不搶走輸入框的焦點，手機鍵盤才不會收起來。 */
export function Chip({ children, on, accent, onClick }: { children: ReactNode; on: boolean; accent: string; onClick: () => void }) {
  return <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick} aria-pressed={on} className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium"
    style={on ? { background: accent, color: "#fff" } : PLAIN}>{children}</button>;
}

/** 點了開系統日期或時間選單的快捷鈕。 */
export function PickChip({ type, label, text, value, on, accent, onChange }: { type: "date" | "time"; label: string; text: ReactNode; value: string; on: boolean; accent: string; onChange: (v: string) => void }) {
  return (
    <label className="relative flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium" style={on ? { background: accent, color: "#fff" } : PLAIN}>
      <input type={type} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} onClick={openPicker} className="peer absolute inset-0 h-full w-full cursor-pointer text-[16px] opacity-0" />
      <span className="num flex items-center gap-1.5 peer-focus-visible:underline">{text}</span>
    </label>
  );
}

export function SelectChip<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <label className="relative flex h-9 cursor-pointer items-center gap-1 rounded-full px-3.5 text-[14px] font-medium" style={PLAIN}>
      <select aria-label={label} value={value} onChange={(e) => { const picked = options.find((o) => String(o.value) === e.target.value); if (picked) onChange(picked.value); }}
        className="peer absolute inset-0 h-full w-full cursor-pointer text-[16px] opacity-0">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <span className="num peer-focus-visible:underline">{options.find((o) => o.value === value)?.label ?? value}</span><ChevronDown className="h-3.5 w-3.5 opacity-60" />
    </label>
  );
}

export function NameField({ value, onChange, maxLength }: { value: string; onChange: (v: string) => void; maxLength: number }) {
  return <Group><input value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} aria-label="名稱" placeholder="名稱" className="h-[52px] bg-transparent text-[17px] font-semibold" style={{ width: "calc(100% - 2rem)", outline: "none" }} /></Group>;
}

/** 一行設定，點了直接開系統的日期或時間選單。 */
export function PickRow({ label, text, type, value, min, onChange, onClear }: { label: string; text: string; type: "date" | "time"; value: string; min?: string; onChange: (v: string) => void; onClear?: () => void }) {
  return (
    <div className="flex min-h-[52px] items-center gap-2 text-[16px]">
      <label className="relative flex min-h-[52px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-3">
        <input type={type} aria-label={label} value={value} min={min} onChange={(e) => { if (e.target.value) onChange(e.target.value); else onClear?.(); }} onClick={openPicker}
          className="peer absolute inset-0 h-full w-full cursor-pointer text-[16px] opacity-0" />
        <span className="peer-focus-visible:underline">{label}</span>
        <span className="flex items-center gap-1 text-mute"><span className="num">{text}</span>{!onClear && <ChevronRight className="h-4 w-4 opacity-60" />}</span>
      </label>
      {onClear && <button type="button" onClick={onClear} aria-label={`清除${label}`} className="-mr-2 grid h-11 w-9 place-items-center text-mute"><X className="h-4 w-4" /></button>}
    </div>
  );
}

export function DateRow({ label, day, onChange }: { label: string; day: string; onChange: (v: string) => void }) {
  return <PickRow label={label} type="date" text={day ? dayLabel(day) : "選日期"} value={day} onChange={onChange} />;
}
export function TimeRow({ label, time, empty = "不設", onChange }: { label: string; time: string; empty?: string; onChange: (v: string) => void }) {
  return <PickRow label={label} type="time" text={time || empty} value={time} onChange={onChange} onClear={time ? () => onChange("") : undefined} />;
}

/** 結束：有時間才有結束時間；結束日期跨日才設，重複的待辦不給設（比開始早就是隔天）。 */
export function EndRows({ when, repeating, onChange }: { when: When; repeating: boolean; onChange: (v: When) => void }) {
  const overnight = repeating && !!when.end_date;
  return (
    <>
      {when.due_time && <PickRow label="結束" type="time" text={when.end_time ? `${overnight ? "隔天 " : ""}${when.end_time}` : "不設"} value={when.end_time}
        onChange={(v) => onChange(setEndTime(when, v))} onClear={when.end_time ? () => onChange(setEndTime(when, "")) : undefined} />}
      {!repeating && (!when.due_time || when.end_time) && <PickRow label="結束日期" type="date" text={when.end_date ? dayLabel(when.end_date) : "同一天"} value={when.end_date} min={when.due_date}
        onChange={(v) => onChange(setEndDate(when, v))} onClear={when.end_date ? () => onChange(setEndDate(when, "")) : undefined} />}
    </>
  );
}

export function PublicRow({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <Row label="公開"><Toggle on={on} onChange={onChange} label="公開" /></Row>;
}

function Pick({ on, onClick, round, children }: { on: boolean; onClick: () => void; round?: boolean; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={`h-10 text-[15px] font-medium transition-colors ${round ? "w-10 rounded-full" : "rounded-[14px]"}`}
    style={on ? { background: C.blue, color: "#fff" } : PLAIN}>{children}</button>;
}

/** 燈光提醒：開了才選要亮哪幾區，至少一區。 */
export function LightRows({ on, areas, selected, onChange }: { on: boolean; areas: LightAreaChoice[]; selected: number[]; onChange: (on: boolean, ids: number[]) => void }) {
  const choices = [...areas, ...selected.filter((id) => !areas.some((a) => a.id === id)).map((id) => ({ id, name: "原區域（目前不可用）" }))];
  const start = areas.find((a) => a.is_default) ?? areas[0];
  return (
    <>
      <Row label="燈光提醒"><Toggle on={on} label="燈光提醒" onChange={(v) => onChange(v, v && !selected.length && start ? [start.id] : selected)} /></Row>
      {on && (
        <div className="py-3.5">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="提醒區域">
            {choices.map((a) => <Pick key={a.id} on={selected.includes(a.id)} onClick={() => onChange(true, selected.includes(a.id) ? selected.filter((id) => id !== a.id) : [...selected, a.id])}>{a.name}</Pick>)}
          </div>
          {!selected.length && <p role="status" className="mt-2 text-[14px]" style={{ color: C.red }}>{choices.length ? "至少選一區" : "尚未取得照明區域"}</p>}
        </div>
      )}
    </>
  );
}

export function Stepper({ value, min, max, unit, label, onChange }: { value: number; min: number; max: number; unit?: string; label: string; onChange: (v: number) => void }) {
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const button = "grid h-9 w-9 place-items-center rounded-full bg-[#F0EEE8] disabled:opacity-40";
  return (
    <span className="flex items-center gap-1 text-foreground">
      <button type="button" aria-label={`減少${label}`} disabled={value <= min} onClick={() => onChange(clamp(value - 1))} className={button}><Minus className="h-4 w-4" /></button>
      <input inputMode="numeric" aria-label={label} value={value} onFocus={(e) => e.target.select()} onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, "")) || 0))}
        className="num w-14 bg-transparent text-center text-[16px] font-semibold" />
      {unit && <span className="-ml-3 mr-1">{unit}</span>}
      <button type="button" aria-label={`增加${label}`} disabled={value >= max} onClick={() => onChange(clamp(value + 1))} className={button}><Plus className="h-4 w-4" /></button>
    </span>
  );
}

/** 選頻率。規則頁沒有「不重複」：要結束用最下面的「停止重複」。 */
export function RepeatFields({ rule, day, onChange, allowNone }: { rule: Rule | null; day: string; onChange: (v: Rule | null) => void; allowNone?: boolean }) {
  const toggleDay = (w: number) => {
    if (!rule) return;
    const weekdays = rule.weekdays.includes(w) ? rule.weekdays.filter((x) => x !== w) : [...rule.weekdays, w];
    if (weekdays.length) onChange({ ...rule, weekdays });
  };
  return (
    <div className="divide-y divide-line/70">
      <div className="grid grid-cols-4 gap-2 py-3.5">
        {allowNone && <Pick on={!rule} onClick={() => onChange(null)}>不重複</Pick>}
        {RULE_KINDS.map(([kind, label]) => <Pick key={kind} on={rule?.kind === kind} onClick={() => onChange(rule ? { ...rule, kind } : newRule(kind, day))}>{label}</Pick>)}
      </div>
      {rule?.kind === "weekly" && (
        <div className="flex justify-between py-3.5">
          {[1, 2, 3, 4, 5, 6, 7].map((w) => <Pick key={w} round on={rule.weekdays.includes(w)} onClick={() => toggleDay(w)}>{WEEK[w]}</Pick>)}
        </div>
      )}
      {rule?.kind === "every_n_days" && <Row label="完成後再過"><Stepper label="天數" unit="天" value={rule.every} min={1} max={365} onChange={(every) => onChange({ ...rule, every })} /></Row>}
      {rule && <PickRow label="重複到" type="date" text={rule.until ? dayLabel(rule.until) : "一直重複"} value={rule.until ?? ""} min={today()}
        onChange={(until) => onChange({ ...rule, until })} onClear={rule.until ? () => onChange({ ...rule, until: null }) : undefined} />}
    </div>
  );
}

/** 還沒有重複的待辦的「重複」那一行，點了在原地展開。 */
export function RepeatRow({ rule, day, onChange }: { rule: Rule | null; day: string; onChange: (v: Rule | null) => void }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[52px] w-full items-center justify-between gap-3 text-left text-[16px]">
        <span>重複</span>
        <span className="flex items-center gap-1 text-mute"><span className="num">{rule ? ruleLabel(rule, day) : "不重複"}</span><ChevronDown className={`h-4 w-4 opacity-60 transition-transform ${open ? "rotate-180" : ""}`} /></span>
      </button>
      <AnimatePresence initial={false}>
        {open && <motion.div className="overflow-hidden border-t border-line/70" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reduce ? 0 : 0.22 }}>
          <RepeatFields rule={rule} day={day} onChange={onChange} allowNone />
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}
