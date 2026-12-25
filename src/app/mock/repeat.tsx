"use client";

import { ChevronDown, ChevronRight, Minus, Plus, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { C, Row } from "./ui";

// 試樣用：日期一律用「離今天幾天」表示。

const WEEK = "日一二三四五六";
export type Kind = "daily" | "weekly" | "monthly" | "quarterly" | "half" | "yearly" | "every";
export interface Rule { kind: Kind; weekdays: number[]; every: number; monthDay: number; until: number | null }

const KINDS: [Kind, string][] = [["daily", "每天"], ["weekly", "每週"], ["monthly", "每月"], ["quarterly", "每季"], ["half", "每半年"], ["yearly", "每年"], ["every", "每幾天"]];
const MONTHS: Partial<Record<Kind, number>> = { monthly: 1, quarterly: 3, half: 6, yearly: 12 };

export function dateOf(offset: number): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
}
export function dayLabel(offset: number): string {
  if (offset === 0) return "今天";
  if (offset === 1) return "明天";
  if (offset === -1) return "昨天";
  const d = dateOf(offset);
  return `${d.getMonth() + 1}/${d.getDate()} 週${WEEK[d.getDay()]}`;
}
const iso = (offset: number) => { const d = dateOf(offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const offsetOf = (value: string) => { const [y, m, d] = value.split("-").map(Number); return Math.round((new Date(y, m - 1, d).getTime() - dateOf(0).getTime()) / 86_400_000); };

export function newRule(kind: Kind, day: number): Rule {
  const d = dateOf(day);
  return { kind, weekdays: [d.getDay()], every: 3, monthDay: d.getDate(), until: null };
}

/** 日期改了：每週只選一天時跟著換成那天；每月以上照新的日期算。 */
export function moveRule(rule: Rule, day: number): Rule {
  const d = dateOf(day);
  return { ...rule, weekdays: rule.weekdays.length === 1 ? [d.getDay()] : rule.weekdays, monthDay: d.getDate() };
}

/** 每週的日期要落在選到的星期；不是的話往後挪到最近的一天。 */
export function fitDay(rule: Rule | null | undefined, day: number): number {
  let next = day;
  if (rule?.kind === "weekly") while (!rule.weekdays.includes(dateOf(next).getDay())) next++;
  return next;
}

export function ruleLabel(rule: Rule, day: number, time?: string, end?: string): string {
  const d = dateOf(day);
  const base = {
    daily: "每天", weekly: `每週${[...rule.weekdays].sort((a, b) => (a || 7) - (b || 7)).map((w) => WEEK[w]).join("、")}`, monthly: `每月 ${rule.monthDay} 號`,
    quarterly: `每季 ${d.getMonth() + 1}/${d.getDate()}`, half: `每半年 ${d.getMonth() + 1}/${d.getDate()}`, yearly: `每年 ${d.getMonth() + 1}/${d.getDate()}`, every: `每 ${rule.every} 天`,
  }[rule.kind];
  return `${base}${time ? ` ${time}${end ? `–${end}` : ""}` : ""}`;
}

/** 完成之後的下一次；過了「重複到」就沒有。 */
export function nextDay(rule: Rule, day: number): number | null {
  let next = day + 1;
  if (rule.kind === "every") next = rule.every;
  else if (rule.kind === "weekly") while (!rule.weekdays.includes(dateOf(next).getDay())) next++;
  else if (rule.kind !== "daily") {
    const d = dateOf(day), month = d.getMonth() + MONTHS[rule.kind]!;
    const last = new Date(d.getFullYear(), month + 1, 0).getDate();
    next = Math.round((new Date(d.getFullYear(), month, Math.min(rule.monthDay, last)).getTime() - dateOf(0).getTime()) / 86_400_000);
  }
  return rule.until !== null && next > rule.until ? null : next;
}

/** 一行設定，點了直接開系統的日期或時間選單。 */
function PickRow({ label, text, type, value, onChange, onClear }: { label: string; text: string; type: "date" | "time"; value: string; onChange: (v: string) => void; onClear?: () => void }) {
  return (
    <div className="flex min-h-[52px] items-center gap-2 text-[16px]">
      <label className="relative flex min-h-[52px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-3">
        <span>{label}</span>
        <span className="flex items-center gap-1 text-mute"><span className="num">{text}</span>{!onClear && <ChevronRight className="h-4 w-4 opacity-60" />}</span>
        <input type={type} aria-label={label} value={value} onChange={(e) => { if (e.target.value) onChange(e.target.value); else onClear?.(); }}
          onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* 舊瀏覽器自己會開 */ } }} className="absolute inset-0 h-full w-full cursor-pointer text-[16px] opacity-0" />
      </label>
      {onClear && <button type="button" onClick={onClear} aria-label={`清除${label}`} className="-mr-2 grid h-11 w-9 place-items-center text-mute"><X className="h-4 w-4" /></button>}
    </div>
  );
}

export function DateRow({ label, day, onChange }: { label: string; day: number; onChange: (v: number) => void }) {
  return <PickRow label={label} type="date" text={dayLabel(day)} value={iso(day)} onChange={(v) => onChange(offsetOf(v))} />;
}
export function TimeRow({ label, time, onChange }: { label: string; time?: string; onChange: (v?: string) => void }) {
  return <PickRow label={label} type="time" text={time ?? "不設"} value={time ?? ""} onChange={onChange} onClear={time ? () => onChange(undefined) : undefined} />;
}

function Pick({ on, onClick, round, children }: { on: boolean; onClick: () => void; round?: boolean; children: React.ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={`h-10 text-[15px] font-medium transition-colors ${round ? "w-10 rounded-full" : "rounded-[14px]"}`}
    style={on ? { background: C.blue, color: "#fff" } : { background: "#F0EEE8", color: "#4C5450" }}>{children}</button>;
}

/** 選頻率。規則頁沒有「不重複」：要結束用最下面的「停止重複」。 */
export function RepeatFields({ rule, day, onChange, allowNone }: { rule: Rule | null; day: number; onChange: (v: Rule | null) => void; allowNone?: boolean }) {
  const toggleDay = (w: number) => {
    if (!rule) return;
    const weekdays = rule.weekdays.includes(w) ? rule.weekdays.filter((x) => x !== w) : [...rule.weekdays, w];
    if (weekdays.length) onChange({ ...rule, weekdays });
  };
  return (
    <div className="divide-y divide-line/70" data-repeat>
      <div className="grid grid-cols-4 gap-2 py-3.5">
        {allowNone && <Pick on={!rule} onClick={() => onChange(null)}>不重複</Pick>}
        {KINDS.map(([kind, label]) => <Pick key={kind} on={rule?.kind === kind} onClick={() => onChange(rule ? { ...rule, kind } : newRule(kind, day))}>{label}</Pick>)}
      </div>
      {rule?.kind === "weekly" && (
        <div className="flex justify-between py-3.5">
          {[1, 2, 3, 4, 5, 6, 0].map((w) => <Pick key={w} round on={rule.weekdays.includes(w)} onClick={() => toggleDay(w)}>{WEEK[w]}</Pick>)}
        </div>
      )}
      {rule?.kind === "every" && (
        <Row label="完成後再過">
          <span className="flex items-center gap-1 text-foreground">
            <button type="button" aria-label="減少天數" onClick={() => onChange({ ...rule, every: Math.max(1, rule.every - 1) })} className="grid h-9 w-9 place-items-center rounded-full bg-[#F0EEE8]"><Minus className="h-4 w-4" /></button>
            <span className="num min-w-14 text-center font-semibold">{rule.every} 天</span>
            <button type="button" aria-label="增加天數" onClick={() => onChange({ ...rule, every: rule.every + 1 })} className="grid h-9 w-9 place-items-center rounded-full bg-[#F0EEE8]"><Plus className="h-4 w-4" /></button>
          </span>
        </Row>
      )}
      {rule && <PickRow label="重複到" type="date" text={rule.until === null ? "一直重複" : dayLabel(rule.until)} value={rule.until === null ? "" : iso(rule.until)}
        onChange={(v) => onChange({ ...rule, until: offsetOf(v) })} onClear={rule.until === null ? undefined : () => onChange({ ...rule, until: null })} />}
    </div>
  );
}

/** 新增待辦時的「重複」那一行，點了在原地展開。 */
export function RepeatRow({ rule, day, onChange }: { rule: Rule | null; day: number; onChange: (v: Rule | null) => void }) {
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  return (
    <div>
      <button type="button" data-repeat-row aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-[52px] w-full items-center justify-between gap-3 text-left text-[16px]">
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
