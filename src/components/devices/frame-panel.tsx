"use client";

import { useRef, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { openPicker } from "@/components/lists/fields";
import { PanelTitle } from "@/components/ui/panel";
import { Toggle } from "@/components/ui/sheet";
import { send, type EinkFrame } from "@/lib/api";
import { frameTimeLabel, nextUpdate, oldWakeUp, timesReady } from "@/lib/eink-frame";
import { failureText, Notice } from "./control";

/** 電子相框：每天幾點把天氣預報換上去。遙控器只能看（`editable` 為 false）。 */
export function FramePanel({ frame, editable, onChanged }: { frame: EinkFrame; editable: boolean; onChanged: () => Promise<unknown> }) {
  // 手機的時間滾輪每轉一格就回報一次，所以時間先記著，按「儲存時間」才送。
  const [draft, setDraft] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);
  const times = draft ?? frame.times;
  const changed = draft !== null && draft.join() !== frame.times.join();
  const waking = oldWakeUp(frame);

  async function save(next: { enabled: boolean; times: string[] }) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    let saved = false;
    try {
      await send("PUT", "frame", next);
      saved = true;
    } catch (error) {
      setFailure(failureText(error));
    } finally {
      await onChanged();
      if (saved && next.times !== frame.times) setDraft(null);
      setBusy(false);
      inFlight.current = false;
    }
  }

  return (
    <>
      <PanelTitle title="電子相框" sub={frame.battery !== null ? `電量 ${frame.battery}%` : undefined} />
      <div className="flex w-full flex-1 flex-col items-center justify-center sm:py-7">
        <p className="num text-[56px] font-semibold leading-none tracking-tight">{frame.enabled ? nextUpdate(frame) ?? "—" : "關閉"}</p>
        {frame.enabled && <p className="mt-3 text-[17px] text-white/75">下次更新</p>}
        <p className="num mt-1 text-[15px] text-white/65">{frame.shown_at !== null ? `上次 ${frameTimeLabel(frame.shown_at)}` : "還沒更新過"}</p>
      </div>
      <div className="flex w-full shrink-0 flex-wrap gap-3">
        {times.map((time, i) => (
          <TimePill key={i} label={times.length > 1 ? `更新時間 ${i + 1}` : "更新時間"} value={time}
            onChange={editable ? (v) => setDraft(times.map((t, n) => (n === i ? v : t))) : undefined} />
        ))}
      </div>
      <div data-control className="mt-3 flex h-14 w-full shrink-0 items-center justify-between rounded-full bg-black/28 pl-5 pr-3 text-[16px] font-semibold">
        顯示天氣
        {editable ? <Toggle label="顯示天氣" on={frame.enabled} disabled={busy} onChange={(enabled) => void save({ enabled, times: frame.times })} />
          : <span className="pr-2 font-normal text-white/75">{frame.enabled ? "開啟" : "關閉"}</span>}
      </div>
      <div className="mt-3 flex min-h-[20px] shrink-0 flex-col items-center gap-2">
        {waking && !changed && <Notice>相框 {waking} 醒來後改用新的時間</Notice>}
        {frame.late && <Notice>相框沒有按時更新，請用相框的 App 叫醒它，並確認電量與 Wi‑Fi</Notice>}
        <Notice>{failure}</Notice>
      </div>
      {editable && (
        <div className="mt-3 flex h-[52px] w-full shrink-0 items-center justify-center gap-3">
          {changed && (
            <>
              <button type="button" data-control onClick={() => setDraft(null)} disabled={busy} className="h-[52px] rounded-full bg-black/28 px-7 text-[16px] font-semibold disabled:opacity-40">取消</button>
              <button type="button" data-control onClick={() => void save({ enabled: frame.enabled, times })} disabled={busy || !timesReady(times)}
                className="h-[52px] rounded-full bg-white px-7 text-[16px] font-semibold text-[#22282B] disabled:opacity-60">儲存時間</button>
            </>
          )}
        </div>
      )}
    </>
  );
}

/** 和 `SelectPill` 同樣的樣子，點了開系統的時間選單；沒有 `onChange` 就是只能看。 */
function TimePill({ label, value, onChange }: { label: string; value: string; onChange?: (v: string) => void }) {
  return (
    <label data-control className="relative flex h-14 min-w-0 flex-[1_1_40%] items-center justify-between rounded-full bg-black/28 pl-5 pr-4 focus-within:outline-2 focus-within:outline-white/60">
      <span className="flex min-w-0 flex-col leading-tight"><span className="text-[12px] text-white/60">{label}</span><span className="num text-[16px] font-semibold">{value || "—"}</span></span>
      {onChange && <ChevronsUpDown className="h-[18px] w-[18px] shrink-0 text-white/80" />}
      {onChange && <input type="time" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} onClick={openPicker}
        className="absolute inset-0 h-full w-full cursor-pointer text-[16px] text-black opacity-0" />}
    </label>
  );
}
