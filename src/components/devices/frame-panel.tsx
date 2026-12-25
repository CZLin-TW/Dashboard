"use client";

import { useRef, useState } from "react";
import { PickRow } from "@/components/lists/fields";
import { Row, Toggle } from "@/components/ui/sheet";
import { send, type EinkFrame } from "@/lib/api";
import { frameTimeLabel, oldWakeUp, timesReady } from "@/lib/eink-frame";
import { failureText } from "./control";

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
    <div className="-my-3">
      <div className="divide-y divide-line/70">
        <Row label="顯示天氣" value={editable ? undefined : frame.enabled ? "開啟" : "關閉"}>
          {editable && <Toggle label="顯示天氣" on={frame.enabled} disabled={busy} onChange={(enabled) => void save({ enabled, times: frame.times })} />}
        </Row>
        {times.map((time, i) => {
          const label = times.length > 1 ? `更新時間 ${i + 1}` : "更新時間";
          return editable
            ? <PickRow key={i} label={label} type="time" text={time} value={time} onChange={(v) => setDraft(times.map((t, n) => n === i ? v : t))} />
            : <Row key={i} label={label} value={time} />;
        })}
        <Row label="上次更新" value={frame.shown_at !== null ? frameTimeLabel(frame.shown_at) : "還沒有"} />
        {frame.battery !== null && <Row label="電量" value={`${frame.battery}%`} />}
      </div>
      {changed && (
        <div className="flex gap-3 py-3">
          <button type="button" onClick={() => setDraft(null)} disabled={busy} className="h-11 flex-1 rounded-full bg-elevated text-[15px] disabled:opacity-40">取消</button>
          <button type="button" onClick={() => void save({ enabled: frame.enabled, times })} disabled={busy || !timesReady(times)}
            className="h-11 flex-1 rounded-full bg-cool text-[15px] font-semibold text-white disabled:opacity-40">儲存時間</button>
        </div>
      )}
      {waking && !changed && <p role="status" className="py-3 text-[13px] text-mute">相框 {waking} 醒來後改用新的時間</p>}
      {frame.late && <p role="alert" className="py-3 text-[14px] text-warm">相框沒有按時更新，請用相框的 App 叫醒它，並確認電量與 Wi‑Fi</p>}
      {failure && <p role="alert" className="py-3 text-[14px] text-warm">{failure}</p>}
    </div>
  );
}
