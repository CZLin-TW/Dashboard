"use client";

import { type RefObject, useCallback, useState } from "react";
import { CalendarDays, Clock, Globe, Lock, Repeat } from "lucide-react";
import { DetailSheet, Group, Row } from "@/components/ui/sheet";
import { C } from "@/components/ui/tile";
import { send, type LightAreaChoice, type Todo, type TodoPage, type TodoTemplate } from "@/lib/api";
import { addDays, canRepeat, dayLabel, fitDay, moveRule, moveStart, ruleFields, ruleOf, today, weekend, type Rule, type When } from "@/lib/recurrence";
import { todoSpan, todoUrgencyOf } from "@/lib/types";
import { Chip, DateRow, EndRows, LightRows, NameField, PickChip, PublicRow, RepeatFields, RepeatRow, TimeRow } from "./fields";
import { AddRow, Empty, ItemRow, ListBox, ListError, Recent, useAction, useFinish } from "./list";

const ACCENT = C.blue;

interface Draft { title: string; when: When; shared: boolean; light: boolean; areas: number[]; rule: Rule | null }

const newDraft = (): Draft => ({ title: "", when: { due_date: today(), due_time: "", end_date: "", end_time: "" }, shared: false, light: false, areas: [], rule: null });

const draftOf = (t: Todo): Draft => ({ title: t.title, shared: t.visibility === "public", light: t.light_reminder, areas: t.light_reminder ? t.light_area_ids : [], rule: null,
  when: { due_date: t.due_date ?? "", due_time: t.due_time ?? "", end_date: t.end_date ?? "", end_time: t.end_time ?? "" } });

/** 規則的日期顯示清單上現有的那一次；結束比開始早就是隔天。 */
function draftOfRule(t: TodoTemplate, todos: Todo[]): Draft {
  const day = todos.find((x) => x.template_id === t.id)?.due_date ?? t.start_date;
  const overnight = !!t.due_time && !!t.end_time && t.end_time <= t.due_time;
  return { title: t.title, shared: t.visibility === "public", light: t.light_reminder, areas: t.light_reminder ? t.light_area_ids : [], rule: ruleOf(t, day),
    when: { due_date: day, due_time: t.due_time ?? "", end_date: overnight ? addDays(day, 1) : "", end_time: t.end_time ?? "" } };
}

/** 時間拿掉就沒有燈光提醒；跨超過一天就不能重複。 */
const withWhen = (d: Draft, when: When): Draft => ({ ...d, when, light: d.light && !!when.due_time, rule: canRepeat(when) ? d.rule : null });
function withDay(d: Draft, day: string): Draft {
  const rule = d.rule && moveRule(d.rule, day);
  return withWhen({ ...d, rule }, moveStart(d.when, fitDay(rule, day), d.when.due_time));
}
const withTime = (d: Draft, time: string) => withWhen(d, moveStart(d.when, d.when.due_date, time));
const withRule = (d: Draft, rule: Rule | null): Draft => ({ ...d, rule, when: moveStart(d.when, fitDay(rule, d.when.due_date), d.when.due_time) });

const incomplete = (d: Draft) => !d.title.trim() || !d.when.due_date || (d.light && !d.areas.length);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const lightFields = (d: Draft) => ({ light_reminder: d.light, ...(d.light && { light_area_ids: d.areas }) });

function create(d: Draft) {
  const common = { title: d.title.trim(), visibility: d.shared ? "public" : "private", due_time: d.when.due_time || null, end_time: d.when.end_time || null, ...lightFields(d) };
  return d.rule
    ? send("POST", "todo-templates", { ...common, ...ruleFields(d.rule), start_date: d.when.due_date, ...(d.rule.until && { end_date: d.rule.until }) })
    : send("POST", "todos", { ...common, due_date: d.when.due_date, end_date: d.when.end_date || null });
}

/** 名稱、時間、公開、燈光：兩種編輯都一樣，只送有變的。結束由後端跟著開始移，所以有變就日期時間一起說清楚。 */
function changes(before: Draft, after: Draft): Record<string, unknown> {
  return {
    ...(after.title.trim() !== before.title && { title: after.title.trim() }),
    ...(after.when.due_time !== before.when.due_time && { due_time: after.when.due_time }),
    ...(after.shared !== before.shared && { visibility: after.shared ? "public" : "private" }),
    ...((after.light !== before.light || !same(after.areas, before.areas)) && lightFields(after)),
  };
}

function todoChanges(before: Draft, after: Draft) {
  const { when } = after;
  return {
    ...changes(before, after),
    ...(when.due_date !== before.when.due_date && { due_date: when.due_date }),
    ...((when.end_date !== before.when.end_date || when.end_time !== before.when.end_time) && { end_date: when.end_date, end_time: when.end_time }),
    ...(after.rule && { repeat: { ...ruleFields(after.rule), ...(after.rule.until && { end_date: after.rule.until }) } }),
  };
}

function ruleChanges(before: Draft, after: Draft) {
  const a = before.rule!, b = after.rule!;
  const moved = after.when.due_date !== before.when.due_date || !same({ ...ruleFields(a), interval_days: 0 }, { ...ruleFields(b), interval_days: 0 });
  return {
    ...changes(before, after),
    ...(after.when.end_time !== before.when.end_time && { end_time: after.when.end_time }),
    ...(moved ? { ...ruleFields(b), start_date: after.when.due_date } : b.kind === "every_n_days" && b.every !== a.every && { interval_days: b.every }),
    ...(b.until !== a.until && { end_date: b.until }),
  };
}

type Editing = { kind: "new" } | { kind: "todo"; todo: Todo } | { kind: "rule"; template: TodoTemplate };
interface Sheet { editing: Editing; before: Draft; draft: Draft }

export function TodoList({ page, refetch, empty, adding, input, onCloseAdd }: { page: TodoPage; refetch: () => void | Promise<void>; empty: string; adding: boolean; input: RefObject<HTMLInputElement | null>; onCloseAdd: () => void }) {
  const [draft, setDraft] = useState(newDraft);
  // 從「只改這一次」可以再打開整個規則，所以最多兩層；上面那層取消就回到下面。
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const { busy, error, run, clearError } = useAction(refetch);
  const [failed, setFailed] = useState("");
  const { leaving, finish } = useFinish(refetch, setFailed);

  const open = (editing: Editing, value: Draft) => { clearError(); setSheets((v) => [...v, { editing, before: value, draft: value }]); };
  const cancel = useCallback(() => { clearError(); setSheets((v) => v.slice(0, -1)); }, [clearError]);
  const close = () => setSheets([]);
  const added = () => { setDraft(newDraft()); close(); };

  function save({ editing, before, draft: d }: Sheet) {
    if (incomplete(d)) return;
    if (editing.kind === "new") return void run(() => create(d), () => { added(); onCloseAdd(); });
    const body = editing.kind === "todo" ? todoChanges(before, d) : ruleChanges(before, d);
    if (!Object.keys(body).length) return cancel();
    const path = editing.kind === "todo" ? `todos/${editing.todo.id}` : `todo-templates/${editing.template.id}`;
    void run(() => send("PATCH", path, body), close);
  }

  const ruleFor = (t: Todo) => page.templates.find((x) => x.id === t.template_id);
  const order = (t: Todo) => `${t.due_date ?? "9999"} ${t.due_time ?? "99:99"}`;
  const todos = [...page.todos].sort((a, b) => order(a).localeCompare(order(b)));
  const day = draft.when.due_date, now = today(), sat = weekend();
  const quick = [["今天", now], ["明天", addDays(now, 1)], ...(sat > addDays(now, 1) ? [["週末", sat]] : [])];
  const picked = !quick.some(([, d]) => d === day);

  return (
    <>
      {!sheets.length && <ListError>{error || failed}</ListError>}
      <ListBox>
        {adding && (
          <AddRow accent={ACCENT} placeholder="新的待辦" maxLength={200} input={input} value={draft.title} busy={busy} onChange={(title) => setDraft((d) => ({ ...d, title }))}
            onSubmit={() => void run(() => create(draft), added)} onClose={onCloseAdd} onDetail={() => open({ kind: "new" }, draft)}>
            {quick.map(([label, d]) => <Chip key={label} accent={ACCENT} on={day === d} onClick={() => setDraft((v) => withDay(v, d))}>{label}</Chip>)}
            <PickChip type="date" label="日期" accent={ACCENT} value={day} on={picked} text={<><CalendarDays className="h-4 w-4" />{picked ? dayLabel(day) : "選日期"}</>} onChange={(d) => d && setDraft((v) => withDay(v, d))} />
            <PickChip type="time" label="時間" accent={ACCENT} value={draft.when.due_time} on={!!draft.when.due_time} text={<><Clock className="h-4 w-4" />{draft.when.due_time || "時間"}</>} onChange={(t) => setDraft((v) => withTime(v, t))} />
            <Chip accent={ACCENT} on={draft.shared} onClick={() => setDraft((d) => ({ ...d, shared: !d.shared }))}><Globe className="h-4 w-4" />公開</Chip>
          </AddRow>
        )}
        {todos.length ? <ul>{todos.map((t) => {
          const late = todoUrgencyOf(t) === "overdue";
          return <ItemRow key={t.id} title={t.title} circle={`完成 ${t.title}`} accent={ACCENT} leaving={leaving.has(t.id)} late={late}
            onCircle={() => { setFailed(""); void finish(t.id, t.title, () => send("POST", `todos/${t.id}/complete`)); }}
            onOpen={t.read_only || t.source === "notion" ? undefined : () => open({ kind: "todo", todo: t }, draftOf(t))}
            line={<><span className="num truncate">{[t.due_date ? dayLabel(t.due_date) : "沒有日期", todoSpan(t)].filter(Boolean).join(" ")}</span>
              {ruleFor(t) && <Repeat className="h-3.5 w-3.5 shrink-0" aria-label="重複" />}
              {t.source !== "local" && <span className="shrink-0 text-mute">{t.source === "notion" ? "Notion" : "Google"}</span>}</>}
            right={t.visibility === "public" ? <Globe className="h-[18px] w-[18px] shrink-0 text-faint" aria-label="公開" /> : <Lock className="h-[18px] w-[18px] shrink-0 text-faint" aria-label="私人" />} />;
        })}</ul> : <Empty>{empty}</Empty>}
        <Recent label="最近完成" items={page.done} accent={ACCENT} busy={busy} onBack={(id) => void run(() => send("POST", `todos/${id}/reopen`))} />
      </ListBox>

      {!!page.templates.length && <div className="mt-8"><Group title="週期提醒">
        {page.templates.map((t) => <Row key={t.id} label={t.title} value={t.summary} chevron onClick={() => open({ kind: "rule", template: t }, draftOfRule(t, page.todos))} />)}
      </Group></div>}

      {[0, 1].map((level) => {
        const sheet = sheets[level];
        const top = level === sheets.length - 1;
        const editing = sheet?.editing;
        const rule = editing?.kind === "todo" ? ruleFor(editing.todo) : undefined;
        const title = !editing ? "" : editing.kind === "new" ? "新的待辦" : editing.kind === "rule" ? "週期提醒" : rule ? "只改這一次" : "待辦";
        return (
          <DetailSheet key={level} open={!!sheet} title={title} onCancel={() => { if (top) cancel(); }} onSave={() => { if (sheet) save(sheet); }} saveDisabled={!sheet || busy || incomplete(sheet.draft)}>
            {sheet && editing && <>
              <ListError>{top ? error : ""}</ListError>
              <TodoFields draft={sheet.draft} rulePage={editing.kind === "rule"} areas={page.light_areas} onChange={(d) => setSheets((v) => v.map((s, i) => i === level ? { ...s, draft: d } : s))}
                repeat={rule ? { summary: rule.summary, onOpen: () => open({ kind: "rule", template: rule }, draftOfRule(rule, page.todos)) } : undefined} />
              {editing.kind === "todo" && <Group><Row label={rule ? "刪除這一次" : "刪除待辦"} tone="danger" onClick={() => {
                if (confirm(`刪除「${editing.todo.title}」？${rule ? "\n下一次照常出現。" : ""}`)) void run(() => send("DELETE", `todos/${editing.todo.id}`), close);
              }} /></Group>}
              {editing.kind === "rule" && <Group><Row label="停止重複" tone="danger" onClick={() => {
                if (confirm(`停止重複「${editing.template.title}」？\n清單上這一次會留著。`)) void run(() => send("DELETE", `todo-templates/${editing.template.id}`), close);
              }} /></Group>}
            </>}
          </DetailSheet>
        );
      })}
    </>
  );
}

function TodoFields({ draft: d, rulePage, areas, repeat, onChange }: { draft: Draft; rulePage: boolean; areas: LightAreaChoice[]; repeat?: { summary: string; onOpen: () => void }; onChange: (d: Draft) => void }) {
  const setRule = (rule: Rule | null) => onChange(withRule(d, rule));
  return (
    <>
      <NameField value={d.title} maxLength={200} onChange={(title) => onChange({ ...d, title })} />
      <Group>
        <DateRow label={rulePage ? "下一次" : "日期"} day={d.when.due_date} onChange={(v) => onChange(withDay(d, v))} />
        <TimeRow label="時間" time={d.when.due_time} onChange={(v) => onChange(withTime(d, v))} />
        <EndRows when={d.when} repeating={!!d.rule} onChange={(when) => onChange(withWhen(d, when))} />
        {repeat ? <Row label="重複" value={repeat.summary} chevron onClick={repeat.onOpen} />
          : !rulePage && d.when.due_date && canRepeat(d.when) && <RepeatRow rule={d.rule} day={d.when.due_date} onChange={setRule} />}
      </Group>
      {rulePage && <Group title="重複"><RepeatFields rule={d.rule} day={d.when.due_date} onChange={setRule} /></Group>}
      <Group>
        <PublicRow on={d.shared} onChange={(shared) => onChange({ ...d, shared })} />
        {d.when.due_time && <LightRows on={d.light} areas={areas} selected={d.areas} onChange={(light, ids) => onChange({ ...d, light, areas: ids })} />}
      </Group>
    </>
  );
}
