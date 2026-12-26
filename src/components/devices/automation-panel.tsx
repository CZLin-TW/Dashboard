"use client";

import { useState } from "react";
import { PanelTitle } from "@/components/ui/panel";
import { Group, Row } from "@/components/ui/sheet";
import { Notice } from "@/components/devices/control";
import { automationTimeLabel, automationView, type HaAutomationLog } from "@/lib/home-assistant";

// 「自動化」區塊裡的家庭自動化：主面板是最近哪一條動作過，全部規則在齒輪裡。純顯示。
// 之後若要加「暫停／恢復某條規則」的開關，放在規則清單每一列的右側。

const RECENT = 8;
const NOTICES = {
  unconfigured: "後端尚未設定 Home Assistant 連線。",
  not_shared: "還沒開啟分享：到 HA 的 Home Butler 整合設定，勾選「分享自動化清單與最近的執行記錄」。",
  offline: "目前連不上 Home Assistant，以下是斷線前收到的記錄。",
} as const;

export function AutomationPanel({ data, failed }: { data: HaAutomationLog | null;
  /** 讀取失敗（可能仍有上次的資料可顯示）。 */ failed: boolean }) {
  const [showAll, setShowAll] = useState(false);
  const { notice, runs } = automationView(data);
  const [latest, ...earlier] = showAll ? runs : runs.slice(0, RECENT);
  const readable = data && notice !== "unconfigured" && notice !== "not_shared";
  const problem = !data ? (failed ? "自動化記錄讀取失敗。家裡的自動化本身不受影響。" : "正在讀取…")
    : notice ? NOTICES[notice]
    : failed ? "讀取失敗，以下是上次的記錄。"
    : !latest ? "Home Assistant 上次啟動後還沒有自動化執行過。" : null;

  return (
    <>
      <PanelTitle title="家庭自動化" />
      {problem && <div className="mt-4"><Notice>{problem}</Notice></div>}
      {readable && latest && (
        <>
          <div className="mt-6 w-full shrink-0 text-center">
            <p className="line-clamp-2 text-balance text-[32px] font-semibold leading-tight">{latest.name}</p>
            <p className="num mt-2 text-[17px] text-white/75">{automationTimeLabel(latest.at)}</p>
          </div>
          {earlier.length > 0 && (
            <ul data-control className="mt-8 min-h-0 w-full divide-y divide-white/15 overflow-y-auto">
              {earlier.map((run, index) => (
                <li key={`${run.entity_id}-${run.at}-${index}`} className="flex min-h-[52px] items-center justify-between gap-4 px-1 py-2.5 text-[16px]">
                  <span className="min-w-0 truncate">{run.name}</span>
                  <span className="num shrink-0 text-[15px] text-white/65">{automationTimeLabel(run.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {/* 留給右下的齒輪；清單捲到底也不會被它蓋住。手機上貼著面板底部。 */}
      <div className="mt-auto flex h-[68px] shrink-0 items-end">
        {readable && runs.length > RECENT && (
          <button type="button" data-control onClick={() => setShowAll(!showAll)} className="flex h-[52px] items-center rounded-full bg-black/28 px-6 text-[16px] font-semibold">
            {showAll ? "只看最近幾筆" : `全部 ${runs.length} 筆`}
          </button>
        )}
      </div>
    </>
  );
}

export function AutomationRules({ data }: { data: HaAutomationLog }) {
  const { rules } = automationView(data);
  return (
    <Group title="全部規則">
      {rules.map((rule) => (
        <Row key={rule.entity_id} label={rule.name}
          value={rule.enabled === false ? "已停用" : rule.last_triggered ? automationTimeLabel(rule.last_triggered) : "尚未執行"} />
      ))}
    </Group>
  );
}
