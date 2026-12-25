"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { HB, send } from "@/lib/api";
import type { TheaterFlagKey, TheaterSummary } from "@/lib/theater";

/** The theatre's summary and its switches. Offline is a failed read: the last summary stays, marked as old. */
export function useTheater() {
  const { data: summary, error, loading, isStale: stale, refetch } = useCachedFetch<TheaterSummary | null>(HB("theater"), null);
  useAutoRefresh(refetch);
  const [savingRequest, setSavingRequest] = useState<{ refetch: typeof refetch } | null>(null);
  const saving = savingRequest?.refetch === refetch;
  const [saveError, setSaveError] = useState<string | null>(null);
  const writing = useRef(false);
  useEffect(() => () => { writing.current = false; }, [refetch]);

  /** 寫入期間鎖定；完成後重讀一次，不以反向值假裝回復。 */
  const setFlag = useCallback(async (key: TheaterFlagKey, value: boolean) => {
    if (writing.current) return;
    writing.current = true;
    setSavingRequest({ refetch });
    setSaveError(null);
    try {
      const saved = await send<{ flags?: Record<string, boolean> }>("POST", "theater/flags", { [key]: value });
      if (saved?.flags?.[key] !== value) throw new Error("設備未確認設定，請重新整理後再試。");
    } catch {
      setSaveError("設定結果尚未確認，請確認目前設定後再試。");
    } finally {
      await refetch();
      writing.current = false;
      setSavingRequest(null);
    }
  }, [refetch]);

  return { summary, offline: !!error, loading, stale, saving, saveError, refetch, setFlag };
}
