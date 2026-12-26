"use client";

import { RefreshCw } from "lucide-react";
import { PanelTitle, Stat } from "@/components/ui/panel";
import { Group, Row, Toggle } from "@/components/ui/sheet";
import { Notice } from "@/components/devices/control";
import type { useTheater } from "@/hooks/use-theater";
import {
  type TheaterFlagKey,
  type TheaterSummary,
  THEATER_AVR_STATE_LABELS,
  THEATER_FLAG_LABELS,
  THEATER_TV_STATE_LABELS,
} from "@/lib/theater";

// 劇院連動。掛在哪裡取決於 summary 的 agent_id：對上某台 PC 的 hostname 就接在那台電腦的面板底部，
// 否則（agent_id = home_assistant）自己一個面板。後端走 PC agent 或 HA 中繼，UI 只認 agent_id。

export type TheaterState = Omit<ReturnType<typeof useTheater>, "summary">;

const FLAG_KEYS: TheaterFlagKey[] = ["kef_link", "tv_screen_auto", "tv_avr_sync"];
const DEVICE_NAMES: Record<string, string> = { marantz: "AVR", ls60: "LS60", lsx2: "LSX II" };

/** 需要知道的異常，正常時是空的。`health` 與設備的 `stale` 都是可選欄位，舊版 theater-agent 沒有。 */
function troubles({ devices, health }: TheaterSummary, { offline, stale, saveError }: TheaterState): string[] {
  const late = Object.entries(devices ?? {}).filter(([, d]) => d?.stale || d?.error).map(([name]) => DEVICE_NAMES[name] ?? name);
  const update = health?.update?.status;
  return [
    offline ? "連不上劇院服務，顯示上次資料，開關暫停。設備本身不受影響。" : stale ? "顯示上次資料，請重新整理。" : null,
    saveError,
    late.length > 0 ? `部分設備狀態尚未更新：${late.join("、")}` : null,
    health?.appletv?.stale ? "Apple TV 監控沒有心跳" : null,
    health?.appletv?.restore_pending ? "Apple TV 畫面恢復重試中" : null,
    health?.flags_error ? "設定檔讀取異常，暫用最後有效設定。" : null,
    !update || ["updated", "up_to_date"].includes(update) ? null
      : update === "pending" ? "新版本健康確認中" : "自動更新需要留意，請查看齒輪裡的記錄。",
  ].filter((text): text is string => !!text);
}

function Refresh({ theater }: { theater: TheaterState }) {
  return (
    <button type="button" data-control onClick={() => void theater.refetch()} disabled={theater.loading}
      className="mt-1 flex h-11 items-center gap-2 rounded-full bg-white/15 px-5 text-[15px] font-semibold disabled:opacity-40">
      <RefreshCw className={`h-4 w-4 ${theater.loading ? "animate-spin" : ""}`} />重新整理
    </button>
  );
}

/** 電視與 AVR 的狀態、異常、三個開關。寫入期間、離線或資料過時都鎖住。 */
export function TheaterControls({ summary, theater }: { summary: TheaterSummary; theater: TheaterState }) {
  const { offline, saving, stale, setFlag } = theater;
  const problems = troubles(summary, theater);
  return (
    <>
      <div className="flex w-full flex-1 items-center sm:py-3">
        <Stat label="電視" value={THEATER_TV_STATE_LABELS[summary.monitor?.last_tv_state ?? ""] ?? "未知"} />
        <Stat label="AVR" value={THEATER_AVR_STATE_LABELS[summary.monitor?.last_avr_state ?? ""] ?? "未知"} />
      </div>
      <div className="my-3 flex min-h-[20px] w-full shrink-0 flex-col items-center gap-2">
        {problems.map((text) => <Notice key={text}>{text}</Notice>)}
        {problems.length > 0 && <Refresh theater={theater} />}
        {problems.length === 0 && saving && <Notice>正在儲存…</Notice>}
      </div>
      <div className="flex w-full shrink-0 flex-col gap-2.5">
        {FLAG_KEYS.map((key) => {
          const { title, description } = THEATER_FLAG_LABELS[key];
          return (
            <div key={key} data-control className="flex min-h-[68px] items-center justify-between gap-3 rounded-[34px] bg-black/28 py-2 pl-6 pr-4">
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold">{title}</span>
                <span className="block text-[13px] leading-snug text-white/65">{description}</span>
              </span>
              <span className="flex shrink-0"><Toggle on={!!summary.flags?.[key]} label={title} disabled={offline || saving || stale} onChange={(on) => void setFlag(key, on)} /></span>
            </div>
          );
        })}
      </div>
    </>
  );
}

/** 自己一個面板的劇院連動。讀不到又沒有上次資料時也要畫出來，否則看起來像這個家沒有劇院。 */
export function TheaterPanel({ summary, theater }: { summary: TheaterSummary | null; theater: TheaterState }) {
  return (
    <>
      <PanelTitle title="劇院連動" />
      {summary ? (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-y-auto">
          <TheaterControls summary={summary} theater={theater} />
        </div>
      ) : (
        <div className="my-6 flex flex-col items-center gap-3">
          <Notice>連不上劇院服務，控制暫停。設備本身不受影響。</Notice>
          <Refresh theater={theater} />
        </div>
      )}
      {/* 留給右下的齒輪。 */}
      {summary && <div className="h-[68px] shrink-0" />}
    </>
  );
}

function Log({ title, lines }: { title: string; lines: string[] }) {
  return (
    <Group title={title}>
      <div className="max-h-56 overflow-y-auto py-3 font-mono text-[12px] leading-relaxed text-mute">
        {lines.length === 0 ? <p>還沒有記錄</p> : lines.map((line, i) => <p key={i} className="break-words">{line}</p>)}
      </div>
    </Group>
  );
}

/** 版本要看得到：服務曾經卡在兩個月前的版本，畫面上沒有任何線索。 */
export function TheaterSettings({ summary }: { summary: TheaterSummary }) {
  const appletv = summary.health?.appletv;
  return (
    <>
      <Group title="版本">
        <Row label="劇院服務" value={summary.monitor?.agent_sha || "未知"} />
        {appletv && <Row label="Apple TV 監控" value={appletv.sha || "未知"} />}
      </Group>
      <Log title="劇院服務記錄" lines={summary.logs?.theater ?? []} />
      <Log title="Apple TV 監控記錄" lines={summary.logs?.appletv ?? []} />
    </>
  );
}
