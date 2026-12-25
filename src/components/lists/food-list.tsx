"use client";

import { type RefObject, useCallback, useState } from "react";
import { CalendarDays } from "lucide-react";
import { DetailSheet, Group, Row, SelectRow } from "@/components/ui/sheet";
import { C } from "@/components/ui/tile";
import { send, type Food, type FoodPage, type Households } from "@/lib/api";
import { addDays, addMonth, dayLabel, today } from "@/lib/recurrence";
import { Chip, DateRow, NameField, PickChip, SelectChip, Stepper } from "./fields";
import { AddRow, Empty, ItemRow, ListBox, ListError, Recent, useAction, useFinish } from "./list";

const ACCENT = C.orange;
const UNITS = ["個", "顆", "瓶", "包", "盒", "小罐", "g", "kg", "ml", "L"];

interface Draft { name: string; quantity: number; unit: string; expires_on: string; household_id: number }
interface Sheet { food: Food | null; before: Draft; draft: Draft }

const draftOf = (f: Food): Draft => ({ name: f.name, quantity: f.quantity, unit: f.unit, expires_on: f.expires_on ?? "", household_id: f.household_id });
const incomplete = (d: Draft) => !d.name.trim() || !d.expires_on;

export const expired = (f: Food) => !!f.expires_on && f.expires_on < today();

export function FoodList({ page, homes, refetch, empty, adding, input, onCloseAdd }: { page: FoodPage; homes: Households; refetch: () => void | Promise<void>; empty: string; adding: boolean; input: RefObject<HTMLInputElement | null>; onCloseAdd: () => void }) {
  const newDraft = (): Draft => ({ name: "", quantity: 1, unit: "個", expires_on: addDays(today(), 3), household_id: 0 });
  const [draft, setDraft] = useState(newDraft);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const { busy, error, run, clearError } = useAction(refetch);
  const [failed, setFailed] = useState("");
  const { leaving, finish } = useFinish(refetch, setFailed);

  const several = homes.households.length > 1;
  const homeOptions = homes.households.map((h) => ({ value: h.id, label: h.name }));
  /** 沒選過就是目前看的那一戶（0），切換戶別時跟著變。 */
  const homeOf = (d: Draft) => d.household_id || homes.current;
  const cancel = useCallback(() => { clearError(); setSheet(null); }, [clearError]);
  const open = (food: Food | null, value: Draft) => { clearError(); setSheet({ food, before: value, draft: value }); };
  const edit = (change: Partial<Draft>) => setSheet((s) => s && { ...s, draft: { ...s.draft, ...change } });

  const create = (d: Draft) => send("POST", "food", { name: d.name.trim(), quantity: d.quantity, unit: d.unit, expires_on: d.expires_on, ...(several && { household_id: homeOf(d) }) });
  const added = () => { setDraft(newDraft()); setSheet(null); };

  function save({ food, before, draft: d }: Sheet) {
    if (incomplete(d)) return;
    if (!food) return void run(() => create(d), () => { added(); onCloseAdd(); });
    const body = {
      ...(d.name.trim() !== before.name && { name: d.name.trim() }), ...(d.quantity !== before.quantity && { quantity: d.quantity }),
      ...(d.unit !== before.unit && { unit: d.unit }), ...(d.expires_on !== before.expires_on && { expires_on: d.expires_on }),
      ...(d.household_id !== before.household_id && { household_id: d.household_id }),
    };
    if (!Object.keys(body).length) return cancel();
    void run(() => send("PATCH", `food/${food.id}`, body), () => setSheet(null));
  }

  const food = [...page.food].sort((a, b) => (a.expires_on ?? "9999").localeCompare(b.expires_on ?? "9999"));
  const now = today(), day = draft.expires_on;
  const quick = [["3 天後", addDays(now, 3)], ["1 週後", addDays(now, 7)], ["1 個月後", addMonth(now)]];
  const picked = !quick.some(([, d]) => d === day);
  const counts = Array.from({ length: Math.max(20, draft.quantity) }, (_, i) => ({ value: i + 1, label: `${i + 1}` }));
  const d = sheet?.draft;

  return (
    <>
      {!sheet && <ListError>{error || failed}</ListError>}
      <ListBox>
        {adding && (
          <AddRow accent={ACCENT} placeholder="品名" maxLength={120} input={input} value={draft.name} busy={busy} onChange={(name) => setDraft((v) => ({ ...v, name }))}
            onSubmit={() => void run(() => create(draft), added)} onClose={onCloseAdd} onDetail={() => open(null, draft)}>
            {quick.map(([label, date]) => <Chip key={label} accent={ACCENT} on={day === date} onClick={() => setDraft((v) => ({ ...v, expires_on: date }))}>{label}</Chip>)}
            <PickChip type="date" label="到期日" accent={ACCENT} value={day} on={picked} text={<><CalendarDays className="h-4 w-4" />{picked ? dayLabel(day) : "選日期"}</>} onChange={(date) => date && setDraft((v) => ({ ...v, expires_on: date }))} />
            <SelectChip label="數量" value={draft.quantity} options={counts} onChange={(quantity) => setDraft((v) => ({ ...v, quantity }))} />
            <SelectChip label="單位" value={draft.unit} options={UNITS.map((u) => ({ value: u, label: u }))} onChange={(unit) => setDraft((v) => ({ ...v, unit }))} />
            {several && <SelectChip label="戶別" value={homeOf(draft)} options={homeOptions} onChange={(household_id) => setDraft((v) => ({ ...v, household_id }))} />}
          </AddRow>
        )}
        {food.length ? <ul>{food.map((f) => (
          <ItemRow key={f.id} title={f.name} circle={`${f.name} 用完了`} accent={ACCENT} leaving={leaving.has(f.id)} late={expired(f)}
            onCircle={() => { setFailed(""); void finish(f.id, f.name, () => send("DELETE", `food/${f.id}`)); }} onOpen={() => open(f, draftOf(f))}
            line={<span className="num truncate">{f.expires_on ? `${dayLabel(f.expires_on)}${expired(f) ? "過期" : "到期"}` : "沒有到期日"}</span>}
            right={<span className="num shrink-0 text-[16px] text-mute">{f.quantity} {f.unit}</span>} />
        ))}</ul> : <Empty>{empty}</Empty>}
        <Recent label="最近用完" items={page.used.map((f) => ({ id: f.id, title: f.name }))} accent={ACCENT} busy={busy} onBack={(id) => void run(() => send("POST", `food/${id}/restore`))} />
      </ListBox>

      <DetailSheet open={!!sheet} title={sheet?.food ? "庫存" : "新的庫存"} onCancel={cancel} onSave={() => { if (sheet) save(sheet); }} saveDisabled={!d || busy || incomplete(d)}>
        {sheet && d && <>
          <ListError>{error}</ListError>
          <NameField value={d.name} maxLength={120} onChange={(name) => edit({ name })} />
          <Group foot={sheet.food ? "數量改成 0 就是用完" : undefined}>
            <Row label="數量"><Stepper label="數量" value={d.quantity} min={sheet.food ? 0 : 1} max={9999} onChange={(quantity) => edit({ quantity })} /></Row>
            <SelectRow label="單位" value={d.unit} options={UNITS.map((u) => ({ value: u, label: u }))} onChange={(unit) => edit({ unit })} />
            <DateRow label="到期日" day={d.expires_on} onChange={(expires_on) => edit({ expires_on })} />
            {several && <SelectRow label="戶別" value={String(homeOf(d))} options={homeOptions.map((h) => ({ value: String(h.value), label: h.label }))} onChange={(v) => edit({ household_id: Number(v) })} />}
          </Group>
          {sheet.food && <Group><Row label="刪除" tone="danger" onClick={() => {
            const target = sheet.food!;
            if (confirm(`刪除「${target.name}」？`)) void run(() => send("POST", `food/${target.id}/remove`), () => setSheet(null));
          }} /></Group>}
        </>}
      </DetailSheet>
    </>
  );
}
