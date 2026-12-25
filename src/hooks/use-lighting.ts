"use client";

import { useCallback, useRef, useState } from "react";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useRevisions } from "@/hooks/use-revisions";
import { HB, send } from "@/lib/api";
import type { LightStateCommand } from "@/lib/light-color";
import { isLightRoom, type LightingArea, type LightingPayload, type LightingScene } from "@/lib/lighting";

/**
 * The household's light rooms and the commands for them. One command at a time; what the lights
 * really did is read back afterwards, never assumed. Revisions only cover names and rooms, so the
 * on/off state is also read every 30 seconds.
 */
export function useLighting() {
  const { data, error, isStale, refetch } = useCachedFetch<LightingPayload | null>(HB("lighting"), null);
  useRevisions(["lighting"], refetch);
  useAutoRefresh(refetch, 30_000, 0);
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ id: string; message: string } | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(async (area: LightingArea, method: "POST" | "PATCH", path: string, body: unknown): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(area.id);
    setFailure(null);
    let done = false;
    try {
      await send(method, `lighting/${path}`, body);
      done = true;
    } catch (e) {
      const reason = e instanceof Error ? e.message.replace(/。$/, "") : "沒有回應";
      setFailure({ id: area.id, message: `指令未確認：${reason}。請確認狀態後再操作。` });
    } finally {
      await refetch();
      inFlight.current = false;
      setBusy(null);
    }
    return done;
  }, [refetch]);

  return {
    areas: (data?.areas ?? []).filter(isLightRoom),
    loaded: data !== null,
    /** The last read failed: what is shown may no longer be true. */
    failed: !!error,
    stale: isStale,
    busy,
    failure,
    setState: (area: LightingArea, body: LightStateCommand) =>
      run(area, "PATCH", `${encodeURIComponent(area.id)}/state`, body),
    recall: (area: LightingArea, scene: LightingScene) =>
      run(area, "POST", `scenes/${encodeURIComponent(scene.id)}/recall`, {
        action: scene.recall_action || (scene.resource_type === "smart_scene" ? "activate" : "active"),
        resource_type: scene.resource_type || "scene",
      }),
    effect: (area: LightingArea, effect: string) =>
      run(area, "POST", `${encodeURIComponent(area.id)}/effect`, { effect, resource_type: area.resource_type || "grouped_light" }),
    describe: (area: LightingArea, body: { display_name: string } | { room: string }) =>
      run(area, "PATCH", `areas/${area.area_id}`, body),
  };
}

export type Lighting = ReturnType<typeof useLighting>;
