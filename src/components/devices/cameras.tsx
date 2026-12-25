"use client";

import { useEffect, useRef, useState } from "react";
import { Cctv } from "lucide-react";
import { PanelHost, PanelTitle } from "@/components/ui/panel";
import { Group, Row } from "@/components/ui/sheet";
import type { Rect, TileInfo } from "@/components/ui/tile";
import { TINT } from "@/components/devices/control";
import { useCameraFeed, useCameras, useCameraShots, type Shot } from "@/hooks/use-cameras";
import { ago } from "@/lib/api";
import type { CameraInfo } from "@/lib/camera-view";

/** 超過這麼久沒有新畫面才算過時；偶爾漏一張不必變暗。 */
const STALE_MS = 25_000;

function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** 按鈕是否還在畫面上（被橫向滑走或捲出去就停止更新）。 */
function useOnScreen(ref: React.RefObject<HTMLElement | null>): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.1 });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref]);
  return seen;
}

type Put = (camera: string, url: string) => void;

const cameraFace = (camera: CameraInfo): TileInfo => ({ icon: Cctv, hue: "gray", on: true, title: camera.name, text: "監視器" });

/** Not next/image: the pictures are blob URLs in this tab's memory and must never reach an optimiser. */
function Picture({ shot, name, dim, contain }: { shot: Shot; name: string; dim: boolean; contain?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={shot.url} alt={`${name}的畫面`} draggable={false}
      className={`h-full w-full transition-[filter] duration-300 ${contain ? "object-contain" : "object-cover"} ${dim ? "brightness-50" : ""}`} />
  );
}

function CameraRow({ cameras, failed, shots, put, paused, hidden, onOpen }: {
  cameras: CameraInfo[] | null; failed: boolean; shots: Record<string, Shot>; put: Put;
  /** 有一台點開著：其他的先停。 */ paused: boolean; hidden: string | null; onOpen: (camera: CameraInfo, from: Rect) => void;
}) {
  if (cameras === null || cameras.length === 0) {
    if (cameras !== null || !failed) return <div className="mb-8 aspect-video w-[78%] max-w-[320px] rounded-[22px] bg-[#E7E4DC]" aria-hidden />;
    return <p role="status" className="mb-8 rounded-[22px] bg-[#E7E4DC] px-5 py-6 text-[14px] text-mute">監視器暫時連不上，重試中。</p>;
  }
  return (
    <section aria-label="監視器" className="-mx-4 mb-8 flex snap-x gap-3 overflow-x-auto px-4 sm:-mx-8 sm:px-8 scroll-px-4 pb-1 sm:scroll-px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {cameras.map((camera) => (
        <CameraTile key={camera.id} camera={camera} shot={shots[camera.id]} put={put} paused={paused}
          hidden={hidden === camera.id} onOpen={onOpen} />
      ))}
    </section>
  );
}

function CameraTile({ camera, shot, put, paused, hidden, onOpen }: {
  camera: CameraInfo; shot?: Shot; put: Put; paused: boolean; hidden: boolean; onOpen: (camera: CameraInfo, from: Rect) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const onScreen = useOnScreen(ref);
  const failed = useCameraFeed(camera.id, "small", onScreen && !paused, put);
  const now = useNow(onScreen && !paused);
  const stale = !!shot && now - shot.at > STALE_MS;
  return (
    <button ref={ref} type="button" data-camera={camera.id} style={{ visibility: hidden ? "hidden" : undefined }}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onOpen(camera, { left: r.left, top: r.top, width: r.width, height: r.height }); }}
      className="relative aspect-video w-[78%] max-w-[320px] shrink-0 snap-start overflow-hidden rounded-[22px] bg-[#33393C] text-left text-white">
      {shot && <Picture shot={shot} name={camera.name} dim={stale} />}
      {!shot && <span className="absolute inset-0 grid place-items-center text-[14px] text-white/70">{failed ? "沒有畫面" : "載入中…"}</span>}
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/60 to-transparent px-4 pb-3 pt-8">
        <span className="truncate text-[15px] font-semibold">{camera.name}</span>
        {shot && <span className="num shrink-0 text-[13px] text-white/85">{ago(shot.at, Math.max(now, shot.at))}</span>}
      </span>
    </button>
  );
}

function CameraPanel({ camera, shot, put }: { camera: CameraInfo; shot?: Shot; put: Put }) {
  const failed = useCameraFeed(camera.id, "large", true, put);
  const now = useNow(true);
  // 連續畫面正常時不顯示時間；停住了才說這是多久以前的。
  const stale = !!shot && failed && now - shot.at > 3_000;
  return (
    <>
      <PanelTitle title={camera.name} sub={stale ? `${ago(shot.at, now)}的畫面 · 重新連線中` : undefined} />
      <div className="flex min-h-0 w-full flex-1 items-center justify-center pb-16 pt-4">
        <div data-control className="aspect-video max-h-full w-full overflow-hidden rounded-[22px] bg-black/30">
          {shot ? <Picture shot={shot} name={camera.name} dim={stale} contain />
            : <span className="grid h-full place-items-center text-[15px] text-white/70">{failed ? "沒有畫面" : "載入中…"}</span>}
        </div>
      </div>
    </>
  );
}

function CameraSettings({ camera }: { camera: CameraInfo }) {
  return (
    <Group>
      <Row label="編輯偵測區域" chevron
        onClick={() => window.open(`/api/zone-editor/enter?camera=${encodeURIComponent(camera.id)}`, "_blank", "noopener")} />
    </Group>
  );
}

/** 裝置頁最上面的監視器列，自己管連線、畫面與放大的面板；從頁面拿掉時畫面跟著丟掉。只在成員看得到時才掛上。 */
export function Cameras() {
  const { cameras, failed } = useCameras();
  const { shots, put } = useCameraShots();
  const [open, setOpen] = useState<{ camera: CameraInfo; from: Rect } | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  return (
    <>
      <CameraRow cameras={cameras} failed={failed} shots={shots} put={put} paused={open !== null} hidden={hidden}
        onOpen={(camera, from) => { setOpen({ camera, from }); setHidden(camera.id); }} />
      <PanelHost onClose={() => setOpen(null)} onClosed={() => setHidden(null)} panel={open && {
        id: open.camera.id, from: open.from, face: cameraFace(open.camera), tint: TINT, wide: true,
        body: <CameraPanel camera={open.camera} shot={shots[open.camera.id]} put={put} />,
        settings: () => <CameraSettings camera={open.camera} />,
      }} />
    </>
  );
}
