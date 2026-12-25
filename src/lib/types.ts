/** 待辦的緊急程度。
 *  - overdue：已過時（日期 < 今天，或同日且時間已過）
 *  - today：當日且尚未過時
 *  - normal：一般 */
export type Urgency = "overdue" | "today" | "normal";

/** 待辦 urgency 判斷：先看日曆天，再看時間。
 *  日曆天比較簡單也避免「沒指定時間」的歧義；同一日曆天時，
 *  有時間才比對 now，沒時間就維持 today（一天還沒過）。 */
export function todoUrgency(date: string, time: string): Urgency {
  if (!date) return "normal";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const target = new Date(date);
  target.setHours(0, 0, 0, 0);

  if (target.getTime() < today.getTime()) return "overdue";
  if (target.getTime() > today.getTime()) return "normal";

  // 同一日曆天
  if (!time || !/^\d{1,2}:\d{2}/.test(time)) return "today";
  const [h, m] = time.split(":").map((s) => parseInt(s, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return "today";
  const dueAt = new Date(date);
  dueAt.setHours(h, m, 0, 0);
  return dueAt.getTime() < Date.now() ? "overdue" : "today";
}

interface TimedTodo { due_date: string | null; due_time: string | null; end_date?: string | null; end_time?: string | null }

const monthDay = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/** 日期後面的時間：14:00／14:00–16:00／22:00 → 12/10 06:00／→ 12/26（全天跨日）。
 *  與 HomeButler 的 show_span 同一套寫法，LINE、Dashboard、日曆看到的時間一樣。 */
export function todoSpan(todo: TimedTodo): string {
  if (!todo.due_time) return todo.end_date ? `→ ${monthDay(todo.end_date)}` : "";
  if (!todo.end_time) return todo.due_time;
  if (todo.end_date) return `${todo.due_time} → ${monthDay(todo.end_date)} ${todo.end_time}`;
  return `${todo.due_time}–${todo.end_time}`;
}

/** 有結束的待辦：進行中算 today，過了結束才算 overdue（與 LINE 的逾時提醒一致）；沒有結束的照舊看開始。 */
export function todoUrgencyOf(todo: TimedTodo): Urgency {
  if (!todo.due_date) return "normal";
  if (!todo.end_date && !todo.end_time) return todoUrgency(todo.due_date, todo.due_time ?? "");
  const endDay = todo.end_date ?? todo.due_date;
  const after = todoUrgency(endDay, todo.end_time ?? "");
  if (after === "overdue") return "overdue";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(todo.due_date).setHours(0, 0, 0, 0) <= today.getTime() ? "today" : "normal";
}
