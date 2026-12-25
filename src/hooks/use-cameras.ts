"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createCameraView, type CameraInfo, type FrameSize } from "@/lib/camera-view";

const RETRY_MS = 5_000;
const SMALL_EVERY_MS = 10_000;
/** 點開後最多每秒 4 張，而且上一張到了才要下一張。 */
const LARGE_EVERY_MS = 250;

const view = createCameraView();

function subscribeVisible(changed: () => void) {
  document.addEventListener("visibilitychange", changed);
  return () => document.removeEventListener("visibilitychange", changed);
}
/** 切到別的 App、別的分頁或鎖定時是 false。 */
const usePageVisible = () => useSyncExternalStore(subscribeVisible, () => document.visibilityState === "visible", () => false);

/** The cameras of the home, null until known. Retries by itself while the gateway cannot be reached. */
export function useCameras(): { cameras: CameraInfo[] | null; failed: boolean } {
  const visible = usePageVisible();
  const [cameras, setCameras] = useState<CameraInfo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const known = cameras !== null;
  useEffect(() => {
    if (!visible || known) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = async () => {
      try {
        const list = await view.cameras();
        if (!stopped) { setCameras(list); setFailed(false); }
      } catch {
        if (stopped) return;
        setFailed(true);
        timer = setTimeout(ask, RETRY_MS * 2);
      }
    };
    void ask();
    return () => { stopped = true; clearTimeout(timer); };
  }, [visible, known]);
  return { cameras, failed };
}

export interface Shot { url: string; at: number }

/** Swaps in a picture only once it can be painted, so changing it never flashes. */
async function decoded(blob: Blob): Promise<string> {
  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return url;
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** The latest picture of each camera, kept in memory while the camera row is on the page and dropped with it. */
export function useCameraShots() {
  const [shots, setShots] = useState<Record<string, Shot>>({});
  const [store] = useState(() => {
    const urls = new Map<string, string>();
    return {
      put(camera: string, url: string) {
        const old = urls.get(camera);
        urls.set(camera, url);
        setShots((all) => ({ ...all, [camera]: { url, at: Date.now() } }));
        // 舊的那張可能還在畫面上，等換上新的再放掉。
        if (old) setTimeout(() => URL.revokeObjectURL(old), 1_000);
      },
      clear() {
        for (const url of urls.values()) URL.revokeObjectURL(url);
        urls.clear();
        setShots({});
      },
    };
  });
  useEffect(() => () => store.clear(), [store]);
  return { shots, put: store.put };
}

/** Keeps one camera's picture fresh while active and the page is visible. Returns whether the last attempt failed. */
export function useCameraFeed(camera: string, size: FrameSize, active: boolean, put: (camera: string, url: string) => void): boolean {
  const visible = usePageVisible();
  const [failed, setFailed] = useState(false);
  const running = active && visible;
  useEffect(() => {
    if (!running) return;
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const next = async () => {
      const started = Date.now();
      let wait = size === "large" ? LARGE_EVERY_MS : SMALL_EVERY_MS;
      try {
        const url = await decoded(await view.frame(camera, size, abort.signal));
        if (abort.signal.aborted) return URL.revokeObjectURL(url);
        put(camera, url);
        setFailed(false);
      } catch {
        if (abort.signal.aborted) return;
        setFailed(true);
        wait = RETRY_MS;
      }
      timer = setTimeout(next, Math.max(0, wait - (Date.now() - started)));
    };
    void next();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [camera, size, running, put]);
  return failed;
}
