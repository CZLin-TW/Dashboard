"use client";

import { useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import { Group, Row } from "@/components/ui/sheet";
import { ScheduleForm, type ScheduleFormState } from "@/components/devices/schedule-form";
import { createSchedule, isAttention, isPastTrigger, removeSchedule, scheduleText, toFormInitial, updateSchedule,
  type Schedule } from "@/lib/schedule";
import type { AutoOff, DevicesPage } from "@/lib/api";
import type { UiDevice } from "@/lib/devices";
import { autoOffSummary } from "@/lib/ac";

// 設備設定頁（面板右下的齒輪）裡的排程；所有排程操作都從那裡進入。
// 失敗／未確認的指令不會因為編輯而被重新排入：使用者先確認設備，再新增一筆。

interface Props {
  device: UiDevice;
  page: DevicesPage;
  /** 這台的排程（呼叫端已過濾）。 */
  schedules: Schedule[];
  /** 所有裝置，表單需要各台的按鈕與選項。 */
  allDevices: UiDevice[];
  onSchedulesChange: () => void;
  autoOff?: AutoOff;
  /** The page shows its last saved copy and a fresh one is on the way: schedules depend on the current
   *  state and time, so adding, editing and removing wait for it (device commands do not). */
  waiting?: boolean;
}

export function ScheduleSection({ device, page, schedules, allDevices, onSchedulesChange, autoOff, waiting = false }: Props) {
  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function handleAdd(state: ScheduleFormState) {
    await createSchedule(state);
    setShowAdd(false);
    onSchedulesChange();
  }

  async function handleEdit(original: Schedule, state: ScheduleFormState) {
    await updateSchedule(original, state);
    setEditId(null);
    onSchedulesChange();
  }

  async function handleDelete(schedule: Schedule) {
    if (deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    setDeleteError(null);
    try {
      await removeSchedule(schedule);
      onSchedulesChange();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "未能移除排程，請稍後重試。");
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  }

  const autoOffInfo = device.kind === "ac" && autoOff ? autoOffSummary({
    hours: autoOff.hours, status: autoOff.status, scheduled_at: autoOff.scheduled_at, problems: autoOff.problems,
    hours_text: autoOff.hours_text, window_text: autoOff.window_text, window: autoOff.window,
    preview_off_at: autoOff.preview_off_at ? localTime(autoOff.preview_off_at) : null,
  }) : null;
  const attention = schedules.some(isAttention);
  const locked = deleting || waiting;
  const form = (inner: React.ReactNode) => <div className="mb-6 min-w-0 rounded-[24px] bg-white p-4">{inner}</div>;
  const editing = schedules.find((s) => s.id === editId);
  return (
    <>
      <Group title="排程" foot={attention
        ? "失敗或待確認的指令不會自動重送。請先確認設備狀態，再新增排程；移除紀錄不會撤回已送出的指令。" : undefined}>
        {schedules.map((s) => (
          <div key={s.id} className="flex min-w-0 items-center gap-1 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-[16px]">
                {scheduleText(s.params)}{s.source === "auto_off" && <span className="ml-2 text-[13px] text-mute">自動產生</span>}
              </p>
              <p className="num text-[13px] text-mute">{[s.due_local, s.created_by].filter(Boolean).join(" · ")}</p>
              <p className={`text-[13px] font-medium ${s.status === "failed" ? "text-warm" : "text-amber"}`}>
                {isAttention(s) ? `${s.status_label}：${s.result || "請先確認設備狀態。"}` : isPastTrigger(s) ? "即將執行" : ""}
              </p>
            </div>
            {s.editable && (
              <IconButton label="編輯" waiting={waiting} disabled={locked} onClick={() => { setShowAdd(false); setEditId(s.id); }}>
                <Pencil className="h-[18px] w-[18px]" />
              </IconButton>
            )}
            {s.status !== "claimed" && (
              <IconButton label={isAttention(s) ? "移除紀錄" : "刪除"} waiting={waiting} disabled={locked} onClick={() => void handleDelete(s)}>
                <X className="h-5 w-5" />
              </IconButton>
            )}
          </div>
        ))}
        <Row label={waiting ? "更新中…" : "新增排程"} tone="action"
          onClick={locked ? undefined : () => { setEditId(null); setShowAdd(true); }} />
      </Group>
      {deleteError && <p role="alert" className="mb-6 px-4 text-[13px] text-warm">{deleteError}</p>}

      {showAdd && form(
        <ScheduleForm mode="add" devices={allDevices} options={page.options} lockedDevice={device.name}
          onSubmit={handleAdd} onCancel={() => setShowAdd(false)} />,
      )}
      {editing && form(
        <ScheduleForm key={editing.id} mode="edit" initial={toFormInitial(editing)} devices={allDevices} options={page.options}
          lockedDevice={device.name} onSubmit={(state) => handleEdit(editing, state)} onCancel={() => setEditId(null)} />,
      )}

      {autoOffInfo && (
        <Group title="自動關機">
          <div className="space-y-1 py-3">
            <p className="text-[15px] leading-relaxed">{autoOffInfo.text}</p>
            {autoOffInfo.warnings.map((warning) => (
              <p key={warning} role="status" className="text-[13px] leading-relaxed text-warm">{warning}</p>
            ))}
          </div>
        </Group>
      )}
    </>
  );
}

function IconButton({ label, disabled, waiting, onClick, children }: {
  label: string; disabled: boolean; waiting: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button type="button" aria-label={label} title={waiting ? "更新中" : label} disabled={disabled} onClick={onClick}
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-mute disabled:opacity-40">
      {children}
    </button>
  );
}

/** "YYYY-MM-DD HH:MM" in this browser's clock (the household's, in practice). */
function localTime(iso: string): string {
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}
