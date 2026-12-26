"use client";

import { useMemo, useState } from "react";
import { PanelTitle, SettingsLine, Stat } from "@/components/ui/panel";
import { Group, Row } from "@/components/ui/sheet";
import { Notice } from "@/components/devices/control";
import { ComputerCharts } from "@/components/devices/lazy-charts";
import { TheaterControls, type TheaterState } from "@/components/devices/theater-panel";
import {
  PC_COLORS, formatComputerMetric, memoryPressureLabel, relativeFromHeartbeat, toChartHistory, validSocTemperature,
  watchdogDotClass, watchdogStateLabel, watchdogSummary, watchdogViews, type ComputerPC,
} from "@/lib/computer";
import type { TheaterSummary } from "@/lib/theater";

interface Props {
  pc: ComputerPC;
  /** 溫度圖共用的 Y 軸範圍（整數 °C），由頁面依全部電腦算好。 */
  tempDomain: [number, number];
  /** 只有 agent_id 對上這台 hostname 時才有。 */
  theater?: { summary: TheaterSummary; state: TheaterState };
}

/** 一台電腦：現在的使用率與溫度，下面是 24 小時。型號、位址與每個背景服務在齒輪裡。 */
export function ComputerPanel({ pc, tempDomain, theater }: Props) {
  const [more, setMore] = useState(false);
  const history = useMemo(() => toChartHistory(pc.history), [pc.history]);
  const hasPower = history.some((p) => p.power != null);
  // 離線時不把最後一次的數字當成現在的。
  const now = pc.online ? pc.current : null;
  // Mac 的 CPU／GPU 在同一顆晶片上，只有一個 SoC 溫度，不分列。
  const isSoc = pc.current?.smc_temperature != null;
  const temperature = (value: number | null | undefined) => (isSoc || value == null ? undefined : formatComputerMetric(value, "°"));
  // 折線看不出系統判定的等級，所以記憶體壓力異常時才寫一行。
  const pressure = now?.memory_pressure?.level;
  const watchdogs = watchdogSummary(watchdogViews(pc.current?.watchdogs, pc.online) ?? []);
  const reported = relativeFromHeartbeat(pc.last_heartbeat_at);

  return (
    <>
      <PanelTitle title={pc.hostname || pc.ip} sub={pc.online ? reported : `離線 · ${reported}`} />
      <div className="mt-5 flex w-full shrink-0">
        <Stat label="CPU" color={PC_COLORS.cpu} value={formatComputerMetric(now?.cpu_pct, "%")} sub={temperature(now?.cpu_temp_c)} />
        <Stat label="GPU" color={PC_COLORS.gpu} value={formatComputerMetric(now?.gpu_pct, "%")} sub={temperature(now?.gpu_temp_c)} />
        {isSoc && <Stat label="溫度" color={PC_COLORS.soc} value={formatComputerMetric(validSocTemperature(now?.smc_temperature?.tcmb_c), "°")} />}
      </div>
      <div className="my-3 flex shrink-0 flex-col items-center gap-1">
        {(pressure === "warning" || pressure === "critical") && <Notice>記憶體壓力{memoryPressureLabel(pressure)}</Notice>}
        {watchdogs && (
          <SettingsLine>
            <span className={`mr-1 h-2 w-2 shrink-0 rounded-full ${watchdogDotClass(watchdogs.state)}`} aria-hidden />
            <span className={watchdogs.state === "paused" || watchdogs.state === "down" ? "font-semibold text-white" : undefined}>{watchdogs.text}</span>
          </SettingsLine>
        )}
      </div>
      <div className="flex min-h-0 w-full flex-col gap-3 overflow-y-auto">
        {history.length > 0
          ? <ComputerCharts history={history} tempDomain={tempDomain} memoryPressure={pc.current?.memory_pressure != null} more={more} />
          : <p className="py-10 text-center text-[15px] text-white/75">還沒有 24 小時的資料</p>}
        {theater && (
          <section className="shrink-0 pt-4" aria-label="劇院連動">
            <h3 className="mb-4 text-center text-[20px] font-bold">劇院連動</h3>
            <TheaterControls summary={theater.summary} theater={theater.state} />
          </section>
        )}
      </div>
      {/* 留給右下的齒輪，捲到底也不會被它蓋住。 */}
      <div className="mt-auto flex h-[68px] shrink-0 items-end">
        {hasPower && (
          <button type="button" data-control aria-expanded={more} onClick={() => setMore(!more)} className="flex h-[52px] items-center rounded-full bg-black/28 px-6 text-[16px] font-semibold">
            {more ? "收合圖表" : "更多圖表"}
          </button>
        )}
      </div>
    </>
  );
}

export function ComputerSettings({ pc }: { pc: ComputerPC }) {
  const watchdogs = watchdogViews(pc.current?.watchdogs, pc.online) ?? [];
  return (
    <>
      <Group title="這台電腦">
        {pc.cpu_model && <Row label="CPU" value={pc.cpu_model} />}
        {pc.gpu_model && <Row label="GPU" value={pc.gpu_model} />}
        <Row label="位址" value={pc.ip} />
      </Group>
      {watchdogs.length > 0 && (
        <Group title="背景服務">
          {watchdogs.map((v) => (
            <div key={v.name} className="py-3">
              <p className="flex items-center justify-between gap-3 text-[16px]">
                <span className="min-w-0 truncate">{v.label}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-mute"><span className={`h-2 w-2 rounded-full ${watchdogDotClass(v.state)}`} aria-hidden />{watchdogStateLabel(v.state)}</span>
              </p>
              {(v.role || v.lastAction) && (
                <p className="mt-0.5 text-[13px] text-mute">
                  {v.role}{v.role && v.lastAction ? " · " : ""}{v.lastAction && <span className="num">上次動手 {v.lastAction}</span>}
                </p>
              )}
            </div>
          ))}
        </Group>
      )}
    </>
  );
}
