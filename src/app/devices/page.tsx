"use client";

import { useEffect, useState, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useLighting } from "@/hooks/use-lighting";
import { useTheater } from "@/hooks/use-theater";
import { useUser } from "@/hooks/use-user";
import { PageFrame } from "@/components/layout/page-frame";
import { PanelHost, PanelTitle, type OpenPanel } from "@/components/ui/panel";
import { Tile, type Rect, type TileInfo } from "@/components/ui/tile";
import { AcPanel, acTile } from "@/components/devices/ac-panel";
import { AreaPanel, READINGS, ReadingFace, readingNow, type Reading } from "@/components/devices/area-panel";
import { AutomationPanel, AutomationRules } from "@/components/devices/automation-panel";
import { Cameras } from "@/components/devices/cameras";
import { ComputerCard } from "@/components/devices/computer-card";
import { TINT } from "@/components/devices/control";
import { DehumidifierPanel, DehumidifierSettings, dehumidifierTile } from "@/components/devices/dehumidifier-panel";
import { automationTile, computerTile, frameTile, theaterTile } from "@/components/devices/info-tiles";
import { FramePanel } from "@/components/devices/frame-panel";
import { IrPanel, irTile } from "@/components/devices/ir-panel";
import { LightPanel, LightSettings, lightTile } from "@/components/devices/light-panel";
import { RoomOrderEditor } from "@/components/devices/room-order-editor";
import { ScheduleSection } from "@/components/devices/schedule-section";
import { TheaterSection } from "@/components/devices/theater-section";
import { HB, type AreaNow, type DevicesPage as PageData, type History } from "@/lib/api";
import { validSocTemperature, type ComputerPC } from "@/lib/computer";
import { NO_ROOM, automationsOf, computerOf, devicesOf, roomGroups, type UiDevice } from "@/lib/devices";
import { haIsFresh } from "@/lib/home-assistant";
import { schedulesFor } from "@/lib/schedule";

/** One thing on the page: its tile, and what opens when it is tapped (nothing for plain readings). */
interface Item { id: string; info: TileInfo; body?: ReactNode; settings?: OpenPanel["settings"] }

export default function DevicesPage() {
  // One read for the whole page (database and HA's latest snapshot only, so it is cheap): every 7 s
  // while the page is visible. The charts' history is recorded every 5 minutes and read that often.
  const page = useCachedFetch<PageData | null>(HB("devices"), null);
  useAutoRefresh(page.refetch, 7_000, 0);
  const { data: history, refetch: refetchHistory, updatedAt: historyAt } = useCachedFetch<History | null>(HB("history"), null);
  useAutoRefresh(refetchHistory, 300_000, 0);
  const theater = useTheater();
  const lighting = useLighting();
  const { currentUser } = useUser();
  const member = !!currentUser && currentUser.role !== "remote";

  const [open, setOpen] = useState<{ id: string; from: Rect; area?: { room: string; reading: Reading } } | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const [orderingRooms, setOrderingRooms] = useState(false);

  const data = page.data;
  const computers = (data?.computers ?? []).map((c) => computerOf(c, history)).sort((a, b) => a.ip.localeCompare(b.ip));
  const fresh = haIsFresh(data?.home_assistant, page.updatedAt, useNow(member), !!page.error || page.isStale);

  const deviceItem = (d: UiDevice, current: PageData): Item => {
    const schedule = (
      <ScheduleSection device={d} page={current} schedules={schedulesFor(current, d.name)} onSchedulesChange={page.refetch}
        autoOff={current.auto_off.find((a) => a.name === d.name)} waiting={page.isStale} />
    );
    const id = `device:${d.name}`;
    if (d.kind === "ac") return { id, info: acTile(d.ac, current), body: <AcPanel ac={d.ac} page={current} onChanged={page.refetch} />, settings: () => schedule };
    if (d.kind === "ir") return { id, info: irTile(d.ir, current), body: <IrPanel ir={d.ir} page={current} />, settings: () => schedule };
    return { id, info: dehumidifierTile(d.dehumidifier, current),
      body: <DehumidifierPanel unit={d.dehumidifier} page={current} onChanged={page.refetch} />,
      settings: () => <><DehumidifierSettings unit={d.dehumidifier} page={current} onChanged={page.refetch} history={history} />{schedule}</> };
  };

  // 燈照它的房間放進同一個房間；沒有房間的（全家）放最上面。
  const lights = lighting.areas.map((area) => ({ room: area.room, item: {
    id: `light:${area.id}`, info: lightTile(area, lighting), body: <LightPanel area={area} lighting={lighting} />,
    settings: () => <LightSettings area={area} lighting={lighting} member={member} />,
  } satisfies Item }));
  const wholeHome = lights.filter((l) => !l.room).map((l) => l.item);
  const grouped = new Map<string, Item[]>();
  if (data) for (const [room, devices] of roomGroups(devicesOf(data))) grouped.set(room, devices.map((d) => deviceItem(d, data)));
  for (const { room, item } of lights) if (room) grouped.set(room, [...(grouped.get(room) ?? []), item]);
  const order = [...(data?.rooms ?? []), ...[...grouped.keys()].filter((r) => r !== NO_ROOM && !data?.rooms.includes(r)), NO_ROOM];
  const rooms = [...new Set(order)].filter((room) => grouped.has(room)).map((room) => ({ room, items: grouped.get(room) ?? [] }));

  // 劇院掛在哪由 agent_id 決定：對得上某台電腦就在那台的卡片裡，否則自己一塊。讀不到又沒有上次資料時仍要出現，寫明原因。
  const summary = theater.summary;
  const theaterAlone = data?.theater !== false && (summary ? !computers.some((c) => c.hostname === summary.agent_id) : theater.offline);
  const automations = automationsOf(data);
  const automationItems: Item[] = [
    ...(data?.automations === null ? [] : [{ id: "automations", info: automationTile(automations, !!page.error),
      body: <AutomationPanel data={automations} failed={!!page.error} />,
      settings: automations?.rules?.length ? () => <AutomationRules data={automations} /> : undefined }]),
    ...(theaterAlone ? [{ id: "theater", info: theaterTile(summary, theater.offline || theater.stale), body: (
      <InfoPanel title="劇院連動">
        {summary ? (
          <TheaterSection summary={summary} offline={theater.offline} refreshing={theater.loading} saving={theater.saving} stale={theater.stale}
            saveError={theater.saveError} standalone onRefresh={theater.refetch} onFlagChange={theater.setFlag} />
        ) : (
          <div className="space-y-3">
            <p role="alert" className="text-[14px] text-warm">劇院狀態讀取失敗，控制暫停。設備本身不受影響。</p>
            <button type="button" onClick={() => void theater.refetch()} disabled={theater.loading}
              className="flex items-center gap-1.5 rounded-full bg-elevated px-3.5 py-2 text-[14px] disabled:opacity-40">
              <RefreshCw className={`h-4 w-4 ${theater.loading ? "animate-spin" : ""}`} />重新整理
            </button>
          </div>
        )}
      </InfoPanel>
    ) }] : []),
    ...(data?.frame ? [{ id: "frame", info: frameTile(data.frame), body: (
      <InfoPanel title="電子相框"><FramePanel frame={data.frame} editable={member} onChanged={page.refetch} /></InfoPanel>
    ) }] : []),
  ];

  const tempDomain = computerTemperatures(computers);
  const computerItems = computers.map((c): Item => ({ id: `computer:${c.ip}`, info: computerTile(c), body: (
    <InfoPanel title={c.hostname || c.ip}>
      <ComputerCard pc={c} tempDomain={tempDomain} theater={summary && summary.agent_id === c.hostname ? summary : undefined}
        theaterOffline={theater.offline} theaterRefreshing={theater.loading} theaterSaving={theater.saving} theaterStale={theater.stale}
        theaterSaveError={theater.saveError} onTheaterRefresh={theater.refetch} onTheaterFlagChange={theater.setFlag} />
    </InfoPanel>
  ) }));

  const areaOf = (room: string) => data?.areas.find((a) => a.name === room);
  const areaPanel = (id: string, from: Rect, room: string, reading: Reading): OpenPanel => {
    const { name, icon, hue } = READINGS[reading];
    const title = `${room} ${name}`;
    return { id, from, tint: TINT, width: 640, face: { icon, hue, on: true, title }, cover: <ReadingFace reading={reading} area={areaOf(room)} fresh={fresh} />,
      body: <AreaPanel title={title} room={room} reading={reading} now={readingNow(areaOf(room), reading, fresh)} page={data} history={history} historyAt={historyAt} /> };
  };

  const items = [...wholeHome, ...rooms.flatMap((r) => r.items), ...automationItems, ...computerItems];
  const opened = open && items.find((i) => i.id === open.id);
  const panel: OpenPanel | null = open?.area ? areaPanel(open.id, open.from, open.area.room, open.area.reading) : open && opened?.body ? { id: opened.id, from: open.from, face: opened.info, tint: TINT, body: opened.body, settings: opened.settings } : null;
  const tiles = (list: Item[]) => (
    <Tiles>
      {list.map((i) => (
        <Tile key={i.id} id={i.id} info={i.info} hidden={hidden === i.id}
          onOpen={(id, from) => { setOpen({ id, from }); setHidden(id); }} />
      ))}
    </Tiles>
  );

  return (
    <PageFrame title="裝置" menu={member && (data?.rooms.length ?? 0) > 1 ? [{ label: "房間順序", onSelect: () => setOrderingRooms(true) }] : undefined}>
      {!data && <p role="status" className="mb-5 px-1 text-[14px] text-mute">{page.loading ? "載入中…" : "暫時無法讀取裝置"}</p>}

      {member && data?.zone_editor && data.theater && <Cameras />}

      {wholeHome.length > 0 && <div className="mb-8">{tiles(wholeHome)}</div>}

      {rooms.map(({ room, items: list }) => (
        <Section key={room} title={room} aside={<AreaStatus area={areaOf(room)} fresh={fresh} hidden={hidden}
          onOpen={(id, from, reading) => { setOpen({ id, from, area: { room, reading } }); setHidden(id); }} />}>
          {tiles(list)}
        </Section>
      ))}
      {data && rooms.length === 0 && wholeHome.length === 0 && <p className="mb-8 px-1 text-[14px] text-mute">這一戶還沒有設備。</p>}

      {data && automationItems.length > 0 && <Section title="自動化">{tiles(automationItems)}</Section>}
      {computerItems.length > 0 && <Section title="電腦">{tiles(computerItems)}</Section>}

      <PanelHost panel={panel} onClose={() => setOpen(null)} onClosed={() => setHidden(null)} />
      <RoomOrderEditor open={orderingRooms} rooms={data?.rooms ?? []} onSaved={page.refetch} onClose={() => setOrderingRooms(false)} />
    </PageFrame>
  );
}

/** A slow clock: whether someone is there turns unknown by itself once Home Assistant has been quiet for too long. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const timer = setInterval(tick, 5_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [active]);
  return now;
}

/** 跨所有電腦共用的溫度 Y 範圍（取到 5°C，上下各留 5）；沒有溫度資料時 30~90。 */
function computerTemperatures(computers: ComputerPC[]): [number, number] {
  const temps = computers.flatMap((c) => [...c.history, c.current].flatMap((p) => [validSocTemperature(p?.smc_temperature?.tcmb_c), p?.cpu_temp_c, p?.gpu_temp_c]))
    .filter((t): t is number => t != null);
  if (temps.length === 0) return [30, 90];
  return [Math.floor(Math.min(...temps) / 5) * 5 - 5, Math.ceil(Math.max(...temps) / 5) * 5 + 5];
}

function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-8" aria-label={title}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 px-1">
        <h2 className="truncate text-[21px] font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;

/** 房間標題右邊的區域狀態，每一項各自點開它的 24 小時；沒有感測器的項目不出現。 */
function AreaStatus({ area, fresh, hidden, onOpen }: { area?: AreaNow; fresh: boolean; hidden: string | null; onOpen: (id: string, from: Rect, reading: Reading) => void }) {
  if (!area) return null;
  return (
    <div className="-my-2 -mr-1.5 flex shrink-0 items-center">
      {(Object.keys(READINGS) as Reading[]).filter((reading) => readingNow(area, reading, fresh) !== null).map((reading) => {
        const id = `area:${area.name}:${reading}`;
        return (
          <button key={reading} type="button" data-reading={`${area.name}:${reading}`} aria-label={`${area.name}${READINGS[reading].name}的 24 小時`}
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onOpen(id, { left: r.left, top: r.top, width: r.width, height: r.height }, reading); }}
            className="flex min-h-11 items-center" style={{ visibility: hidden === id ? "hidden" : undefined }}>
            <ReadingFace area={area} reading={reading} fresh={fresh} />
          </button>
        );
      })}
    </div>
  );
}

/** 只看的內容：深色面板裡一張可捲的淺色卡。 */
function InfoPanel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <>
      <PanelTitle title={title} sub={sub} />
      <div data-control className="mt-5 min-h-0 w-full overflow-y-auto rounded-[24px] bg-white p-4 text-foreground">{children}</div>
    </>
  );
}
