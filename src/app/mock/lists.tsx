"use client";

import { useRef, useState } from "react";
import { CalendarDays, Check, ChevronDown, Globe, Info, ListTodo, Lock, Package, Repeat } from "lucide-react";
import { DateRow, dateOf, dayLabel, fitDay, moveRule, nextDay, RepeatFields, RepeatRow, type Rule, ruleLabel, TimeRow } from "./repeat";
import { C, DetailSheet, Group, Row, Toggle } from "./ui";

interface Item { id: number; title: string; day: number; time?: string; end?: string; open?: boolean; qty?: string; notion?: boolean; rule?: number; repeat?: Rule | null }
/** 一條重複規則；day 是下一次的日期，改了就連清單上那一筆一起改。 */
interface Series { id: number; title: string; day: number; time?: string; end?: string; open?: boolean; rule: Rule }

const TODOS: Item[] = [
  { id: 1, title: "清洗冷氣濾網", day: -1, time: "19:00" },
  { id: 2, title: "倒垃圾", day: 0, time: "20:00", open: true, rule: 1 },
  { id: 3, title: "家長會", day: 1, time: "14:00", end: "16:00" },
  { id: 4, title: "購買洗衣精", day: 2, open: true },
  { id: 5, title: "行事曆範例", day: 3, notion: true },
];
const SERIES: Series[] = [
  { id: 1, title: "倒垃圾", day: 0, time: "20:00", open: true, rule: { kind: "weekly", weekdays: [dateOf(0).getDay(), dateOf(3).getDay()], every: 3, monthDay: 1, until: null } },
];
const FOODS: Item[] = [
  { id: 11, title: "鮮奶", day: -1, qty: "1 瓶" },
  { id: 12, title: "雞蛋", day: 0, qty: "6 顆" },
  { id: 13, title: "蘋果", day: 3, qty: "3 顆" },
  { id: 14, title: "冷凍水餃", day: 21, qty: "2 包" },
];

function ListTile({ label, count, late, active, icon: Icon, from, to, onClick }: { label: string; count: number; late: string | null; active: boolean; icon: typeof Lock; from: string; to: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} data-list={label}
      className="relative flex h-[104px] flex-col justify-between rounded-[26px] p-4 text-left transition-colors duration-200"
      style={active ? { background: `linear-gradient(160deg, ${from}, ${to})`, color: "#fff", boxShadow: `0 10px 22px -12px ${to}` } : { background: "#fff", color: "var(--color-foreground)" }}>
      <span className="flex items-start justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-full text-white" style={{ background: active ? "rgba(255,255,255,0.25)" : to }}><Icon className="h-5 w-5" strokeWidth={2.2} /></span>
        <span className="num text-[32px] font-bold leading-none">{count}</span>
      </span>
      <span className="flex items-center justify-between text-[17px] font-bold">{label}{late && <span className="rounded-full px-2 py-0.5 text-[12px]" style={active ? { background: "#fff", color: C.red } : { background: C.red, color: "#fff" }}>{late}</span>}</span>
    </button>
  );
}

export function ListsMock({ tab, setTab, adding, setAdding }: { tab: "todo" | "food"; setTab: (v: "todo" | "food") => void; adding: boolean; setAdding: (v: boolean) => void }) {
  const [items, setItems] = useState({ todo: TODOS, food: FOODS });
  const [done, setDone] = useState({ todo: [{ id: 91, title: "繳水費", day: -1 }] as Item[], food: [{ id: 92, title: "優格", day: -2, qty: "1 盒" }] as Item[] });
  const [showDone, setShowDone] = useState(false);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [edit, setEdit] = useState<Item | null>(null);
  const [series, setSeries] = useState(SERIES);
  const [rule, setRule] = useState<Series | null>(null);
  const [text, setText] = useState("");
  const [pick, setPick] = useState(0);
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const todo = tab === "todo";
  const accent = todo ? C.blue : C.orange;
  const list = [...items[tab]].sort((a, b) => a.day - b.day);
  const late = (t: "todo" | "food") => items[t].filter((i) => i.day < 0).length;
  const chips = todo ? [["今天", 0], ["明天", 1], ["週末", 2]] as const : [["3 天後", 3], ["1 週後", 7], ["1 個月後", 30]] as const;

  /** 重複的待辦這一次結束後，接著出現的下一次。 */
  function following(item: Item): Item[] {
    const s = series.find((x) => x.id === item.rule);
    const day = s ? nextDay(s.rule, item.day) : null;
    return s && day !== null ? [{ id: item.id + 1000, title: s.title, day, time: s.time, end: s.end, open: s.open, rule: s.id }] : [];
  }
  function save() {
    if (!edit || !edit.title.trim()) return;
    const { repeat, ...item } = edit;
    const id = item.id || Date.now();
    if (repeat) setSeries((v) => [...v, { id, title: item.title, day: item.day, time: item.time, end: item.end, open: item.open, rule: repeat }]);
    const next = { ...item, id, rule: repeat ? id : item.rule };
    setItems((v) => ({ ...v, [tab]: [...v[tab].filter((i) => i.id !== id), next] }));
    if (!item.id) { setText(""); setAdding(false); }
    setEdit(null);
  }
  function saveRule() {
    if (!rule || !rule.title.trim()) return;
    setSeries((v) => v.map((s) => (s.id === rule.id ? rule : s)));
    setItems((v) => ({ ...v, todo: v.todo.map((i) => (i.rule === rule.id ? { ...i, title: rule.title, day: rule.day, time: rule.time, end: rule.end, open: rule.open } : i)) }));
    setRule(null); setEdit(null);
  }
  function openRule(id: number) {
    const s = series.find((x) => x.id === id);
    if (s) setRule({ ...s, day: items.todo.find((i) => i.rule === id)?.day ?? s.day });
  }
  function stopRule() {
    if (!rule || !window.confirm(`停止重複「${rule.title}」？\n清單上這一次會留著。`)) return;
    setSeries((v) => v.filter((s) => s.id !== rule.id));
    setItems((v) => ({ ...v, todo: v.todo.map((i) => (i.rule === rule.id ? { ...i, rule: undefined } : i)) }));
    setRule(null); setEdit(null);
  }
  function finish(item: Item) {
    setLeaving(item.id);
    setTimeout(() => {
      setItems((v) => ({ ...v, [tab]: v[tab].filter((i) => i.id !== item.id).concat(following(item)) })); setDone((v) => ({ ...v, [tab]: [item, ...v[tab]] })); setLeaving(null); }, 550);
  }
  function add() {
    if (!text.trim()) { setAdding(false); return; }
    setItems((v) => ({ ...v, [tab]: [...v[tab], { id: Date.now(), title: text.trim(), day: chips[pick][1], open: todo && open, qty: todo ? undefined : "1 個" }] }));
    setText("");
    input.current?.focus();
  }
  function swap(next: "todo" | "food") { setTab(next); setPick(0); setText(""); setAdding(false); setShowDone(false); }

  return (
    <div className="mx-auto max-w-[720px]">
      <div className="mb-6 grid grid-cols-2 gap-3">
        <ListTile label="待辦" count={items.todo.length} late={late("todo") ? `逾期 ${late("todo")}` : null} active={todo} icon={ListTodo} from="#4BA6FA" to="#1974DD" onClick={() => swap("todo")} />
        <ListTile label="庫存" count={items.food.length} late={late("food") ? `過期 ${late("food")}` : null} active={!todo} icon={Package} from="#FBB04A" to="#EC7A12" onClick={() => swap("food")} />
      </div>

      <div className="overflow-hidden rounded-[26px] bg-white shadow-[0_6px_18px_-14px_rgba(40,45,40,0.35)]">
        {adding && (
          <div data-adding className="border-b border-line/70 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="h-[26px] w-[26px] shrink-0 rounded-full border-2 border-dashed border-line-strong" />
              <input ref={input} autoFocus value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) add(); if (e.key === "Escape") setAdding(false); }}
                placeholder={todo ? "新的待辦" : "品名"} aria-label={todo ? "新的待辦" : "品名"} className="min-w-0 flex-1 bg-transparent text-[17px] placeholder:text-faint" style={{ caretColor: accent, outline: "none" }} />
              <button type="button" aria-label="詳細" onClick={() => setEdit({ id: 0, title: text, day: chips[pick][1], open: todo && open, qty: todo ? undefined : "1 個" })} style={{ color: accent }}><Info className="h-6 w-6" /></button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 pl-[38px]">
              {chips.map(([label], i) => <Chip key={label} on={pick === i} accent={accent} onClick={() => setPick(i)}>{label}</Chip>)}
              <Chip accent={accent}><CalendarDays className="h-4 w-4" />日期</Chip>
              {todo ? <><Chip accent={accent}>時間</Chip><Chip accent={accent} on={open} onClick={() => setOpen(!open)}><Globe className="h-4 w-4" />公開</Chip></> : <Chip accent={accent}>1 個</Chip>}
            </div>
          </div>
        )}
        <ul>
          {list.map((item) => {
            const overdue = item.day < 0;
            const leavingNow = leaving === item.id;
            return (
              <li key={item.id} className="flex items-stretch pl-4 transition-opacity duration-300" style={{ opacity: leavingNow ? 0.45 : 1 }}>
                <button type="button" data-circle={item.title} onClick={() => finish(item)} aria-label={todo ? `完成 ${item.title}` : `${item.title} 用完了`} className="flex shrink-0 items-center pr-3">
                  <span className="grid h-[26px] w-[26px] place-items-center rounded-full border-2" style={leavingNow ? { background: accent, borderColor: accent, color: "#fff" } : { borderColor: "#BFC4BB" }}>
                    {leavingNow && <Check className="h-4 w-4" strokeWidth={3} />}
                  </span>
                </button>
                <button type="button" data-row={item.title} onClick={() => { if (!item.notion) setEdit(item); }} className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 border-b border-line/70 py-2.5 pr-4 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] leading-snug">{item.title}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[14px]" style={{ color: overdue ? C.red : "var(--color-mute)" }}>
                      {todo ? <span className="num">{dayLabel(item.day)}{item.time ? ` ${item.time}${item.end ? `–${item.end}` : ""}` : ""}</span> : <span className="num">{dayLabel(item.day)}{overdue ? "過期" : "到期"}</span>}
                      {item.rule && <Repeat className="h-3.5 w-3.5 text-mute" />}
                      {item.notion && <span className="text-mute">Notion</span>}
                    </span>
                  </span>
                  {todo ? (item.open ? <Globe className="h-[18px] w-[18px] shrink-0 text-faint" aria-label="公開" /> : <Lock className="h-[18px] w-[18px] shrink-0 text-faint" aria-label="私人" />)
                    : <span className="num shrink-0 text-[16px] text-mute">{item.qty}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => setShowDone(!showDone)} aria-expanded={showDone} className="flex w-full items-center justify-between px-4 py-4 text-[15px] text-mute">
          <span>{todo ? "最近完成" : "最近用完"} <span className="num">{done[tab].length}</span></span><ChevronDown className={`h-4 w-4 transition-transform ${showDone ? "rotate-180" : ""}`} />
        </button>
        {showDone && done[tab].map((item) => (
          <div key={item.id} className="flex items-center gap-3 border-t border-line/70 px-4 py-3 text-[16px] text-mute">
            <span className="grid h-[26px] w-[26px] place-items-center rounded-full text-white" style={{ background: "#B9BDB6" }}><Check className="h-4 w-4" strokeWidth={3} /></span>
            <span className="flex-1 line-through">{item.title}</span>
            <button type="button" className="font-semibold" style={{ color: accent }} onClick={() => { setDone((v) => ({ ...v, [tab]: v[tab].filter((i) => i.id !== item.id) })); setItems((v) => ({ ...v, [tab]: [...v[tab], item] })); }}>改回來</button>
          </div>
        ))}
      </div>

      {todo && series.length > 0 && <div className="mt-8"><Group title="週期提醒">
        {series.map((v) => <Row key={v.id} label={v.title} value={ruleLabel(v.rule, v.day, v.time, v.end)} chevron onClick={() => openRule(v.id)} />)}
      </Group></div>}

      <DetailSheet open={!!edit} title={edit?.id === 0 ? (todo ? "新的待辦" : "新的庫存") : edit?.rule ? "只改這一次" : (todo ? "待辦" : "庫存")} onCancel={() => { if (!rule) setEdit(null); }} onSave={save}>
        {edit && <>
          <NameField value={edit.title} onChange={(title) => setEdit({ ...edit, title })} />
          {todo ? <>
            <Group>
              <DateRow label="日期" day={edit.day} onChange={(picked) => { const repeat = edit.repeat && moveRule(edit.repeat, picked); setEdit({ ...edit, day: fitDay(repeat, picked), repeat }); }} />
              <TimeRow label="時間" time={edit.time} onChange={(time) => setEdit({ ...edit, time, end: time && edit.end })} />
              {edit.time && <TimeRow label="結束" time={edit.end} onChange={(end) => setEdit({ ...edit, end })} />}
              {edit.id === 0 && <RepeatRow rule={edit.repeat ?? null} day={edit.day} onChange={(repeat) => setEdit({ ...edit, day: fitDay(repeat, edit.day), repeat })} />}
              {edit.rule && <SeriesRow series={series.find((v) => v.id === edit.rule)} onClick={() => openRule(edit.rule!)} />}
            </Group>
            <Group><PublicRow on={!!edit.open} onChange={(v) => setEdit({ ...edit, open: v })} />{edit.time && <Row label="燈光提醒" value="客廳燈" chevron />}</Group>
          </> : <Group><Row label="數量" value={edit.qty ?? "1 個"} chevron /><DateRow label="到期日" day={edit.day} onChange={(day) => setEdit({ ...edit, day })} /></Group>}
          {edit.id !== 0 && <Group><Row label={edit.rule ? "刪除這一次" : todo ? "刪除待辦" : "刪除"} tone="danger" onClick={() => { if (!window.confirm(`刪除「${edit.title}」？${edit.rule ? "\n下一次照常出現。" : ""}`)) return; setItems((v) => ({ ...v, [tab]: v[tab].filter((i) => i.id !== edit.id).concat(following(edit)) })); setEdit(null); }} /></Group>}
        </>}
      </DetailSheet>

      <DetailSheet open={!!rule} title="週期提醒" onCancel={() => setRule(null)} onSave={saveRule}>
        {rule && <>
          <NameField value={rule.title} onChange={(title) => setRule({ ...rule, title })} />
          <Group>
            <DateRow label="下一次" day={rule.day} onChange={(picked) => { const next = moveRule(rule.rule, picked); setRule({ ...rule, day: fitDay(next, picked), rule: next }); }} />
            <TimeRow label="時間" time={rule.time} onChange={(time) => setRule({ ...rule, time, end: time && rule.end })} />
            {rule.time && <TimeRow label="結束" time={rule.end} onChange={(end) => setRule({ ...rule, end })} />}
          </Group>
          <Group><RepeatFields rule={rule.rule} day={rule.day} onChange={(v) => v && setRule({ ...rule, day: fitDay(v, rule.day), rule: v })} /></Group>
          <Group><PublicRow on={!!rule.open} onChange={(open) => setRule({ ...rule, open })} />{rule.time && <Row label="燈光提醒" value="客廳燈" chevron />}</Group>
          <Group><Row label="停止重複" tone="danger" onClick={stopRule} /></Group>
        </>}
      </DetailSheet>
    </div>
  );
}

function NameField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Group><input value={value} onChange={(e) => onChange(e.target.value)} aria-label="名稱" placeholder="名稱" className="h-[52px] bg-transparent text-[17px] font-semibold" style={{ width: "calc(100% - 2rem)", outline: "none" }} /></Group>;
}

function SeriesRow({ series, onClick }: { series?: Series; onClick: () => void }) {
  return series ? <Row label="重複" value={ruleLabel(series.rule, series.day)} chevron onClick={onClick} /> : null;
}

function PublicRow({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <Row label="公開"><Toggle on={on} onChange={onChange} label="公開" /></Row>;
}

function Chip({ children, on, accent, onClick }: { children: React.ReactNode; on?: boolean; accent: string; onClick?: () => void }) {
  return <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onClick} aria-pressed={on} className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium"
    style={on ? { background: accent, color: "#fff" } : { background: "#F0EEE8", color: "#4C5450" }}>{children}</button>;
}
