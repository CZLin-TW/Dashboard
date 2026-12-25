// Dates and repeat rules as the lists page edits them. Dates are "YYYY-MM-DD" in this device's time
// zone; weekdays are ISO (Monday 1 … Sunday 7), like HomeButler's.
import type { RecurrenceRule, TodoTemplate } from "./api";

export const WEEK = ["", "一", "二", "三", "四", "五", "六", "日"];
export const RULE_KINDS: [RecurrenceRule, string][] = [["daily", "每天"], ["weekly", "每週"], ["monthly", "每月"], ["quarterly", "每季"],
  ["half_yearly", "每半年"], ["yearly", "每年"], ["every_n_days", "每幾天"]];

const pad = (n: number) => String(n).padStart(2, "0");
const parse = (day: string) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
const format = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const today = () => format(new Date());
export function addDays(day: string, n: number): string { const d = parse(day); d.setDate(d.getDate() + n); return format(d); }
export function addMonth(day: string): string {
  const d = parse(day);
  return format(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate())));
}
export const weekdayOf = (day: string) => parse(day).getDay() || 7;
export const daysBetween = (from: string, to: string) => Math.round((parse(to).getTime() - parse(from).getTime()) / 86_400_000);
/** 週末＝這個星期六；週末當天就是今天。 */
export function weekend(day = today()): string { const w = weekdayOf(day); return w >= 6 ? day : addDays(day, 6 - w); }

const shortDay = (day: string) => { const [, m, d] = day.split("-").map(Number); return `${m}/${d}`; };
export function dayLabel(day: string, now = today()): string {
  const n = daysBetween(now, day);
  if (n === 0) return "今天";
  if (n === 1) return "明天";
  if (n === -1) return "昨天";
  return `${day.slice(0, 4) === now.slice(0, 4) ? "" : `${day.slice(0, 4)}/`}${shortDay(day)} 週${WEEK[weekdayOf(day)]}`;
}

export interface Rule { kind: RecurrenceRule; weekdays: number[]; monthDay: number; every: number; until: string | null }

const dayOfMonth = (day: string) => Number(day.slice(8));
export const newRule = (kind: RecurrenceRule, day: string): Rule => ({ kind, weekdays: [weekdayOf(day)], monthDay: dayOfMonth(day), every: 3, until: null });
export const ruleOf = (t: TodoTemplate, day: string): Rule => ({ kind: t.rule, weekdays: t.weekdays.length ? t.weekdays : [weekdayOf(day)],
  monthDay: t.month_day ?? dayOfMonth(day), every: t.interval_days ?? 3, until: t.end_date });

/** 日期改了：每週只選一天時跟著換成那天；每月照新的日期算。 */
export const moveRule = (rule: Rule, day: string): Rule =>
  ({ ...rule, weekdays: rule.weekdays.length === 1 ? [weekdayOf(day)] : rule.weekdays, monthDay: dayOfMonth(day) });

/** 每週的日期要落在選到的星期；不是的話往後挪到最近的一天。 */
export function fitDay(rule: Rule | null, day: string): string {
  let next = day;
  if (rule?.kind === "weekly" && rule.weekdays.length) while (!rule.weekdays.includes(weekdayOf(next))) next = addDays(next, 1);
  return next;
}

export function ruleLabel(rule: Rule, day: string): string {
  switch (rule.kind) {
    case "daily": return "每天";
    case "weekly": return `每週${[...rule.weekdays].sort((a, b) => a - b).map(w => WEEK[w]).join("、")}`;
    case "monthly": return `每月 ${rule.monthDay} 號`;
    case "quarterly": return `每季 ${shortDay(day)}`;
    case "half_yearly": return `每半年 ${shortDay(day)}`;
    case "yearly": return `每年 ${shortDay(day)}`;
    case "every_n_days": return `每 ${rule.every} 天`;
  }
}

/** 規則的欄位，照後端的名字；只送這種頻率用得到的。 */
export function ruleFields(rule: Rule): Record<string, unknown> {
  return {
    rule: rule.kind,
    ...(rule.kind === "weekly" && { weekdays: [...rule.weekdays].sort((a, b) => a - b) }),
    ...(rule.kind === "monthly" && { month_day: rule.monthDay }),
    ...(rule.kind === "every_n_days" && { interval_days: rule.every }),
  };
}

export interface When { due_date: string; due_time: string; end_date: string; end_time: string }

const minutes = (time: string) => { const [h, m] = time.split(":").map(Number); return h * 60 + m; };

/** 開始改了，結束跟著移、長度不變（後端也是這樣）。沒有時間就沒有結束時間。 */
export function moveStart(when: When, due_date: string, due_time: string): When {
  const { end_date, end_time } = when;
  const shifted = end_date ? addDays(end_date, daysBetween(when.due_date, due_date)) : "";
  if (!due_time) return { due_date, due_time: "", end_date: when.due_time ? "" : shifted, end_time: "" };
  if (!when.due_time) return { due_date, due_time, end_date: shifted, end_time: shifted ? due_time : "" };
  if (!end_time) return { due_date, due_time, end_date: shifted, end_time: "" };
  const end = minutes(end_time) + (end_date ? daysBetween(when.due_date, end_date) * 1440 : 0) + minutes(due_time) - minutes(when.due_time);
  const days = Math.floor(end / 1440), rest = end - days * 1440;
  return { due_date, due_time, end_date: days > 0 ? addDays(due_date, days) : "", end_time: `${pad(Math.floor(rest / 60))}:${pad(rest % 60)}` };
}

/** 結束時間比開始早（或一樣）就是隔天。 */
export function setEndTime(when: When, end_time: string): When {
  if (!end_time) return { ...when, end_date: "", end_time: "" };
  const span = when.end_date ? daysBetween(when.due_date, when.end_date) : 0;
  if (end_time <= when.due_time && span < 1) return { ...when, end_date: addDays(when.due_date, 1), end_time };
  if (end_time > when.due_time && span === 1 && when.end_time && when.end_time <= when.due_time) return { ...when, end_date: "", end_time };
  return { ...when, end_time };
}

export function setEndDate(when: When, end_date: string): When {
  if (!end_date || end_date <= when.due_date) return { ...when, end_date: "", end_time: when.end_time > when.due_time ? when.end_time : "" };
  return { ...when, end_date, end_time: when.due_time ? when.end_time || when.due_time : "" };
}

/** 重複的待辦每次最多到隔天的同一時間之前。 */
export const canRepeat = (when: When) =>
  !when.end_date || (!!when.due_time && daysBetween(when.due_date, when.end_date) === 1 && when.end_time < when.due_time);
