"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Droplets, RefreshCw, Thermometer, UserRound, type LucideIcon } from "lucide-react";
import { useAutoRefresh } from "@/hooks/use-auto-refresh";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useLighting } from "@/hooks/use-lighting";
import { useTheater } from "@/hooks/use-theater";
import { useUser } from "@/hooks/use-user";
import { PageFrame } from "@/components/layout/page-frame";
import { PanelHost, PanelTitle, type OpenPanel } from "@/components/ui/panel";
import { C, Tile, TileFace, type Hue, type Rect, type TileInfo } from "@/components/ui/tile";
import { AcPanel, acTile } from "@/components/devices/ac-panel";
import { AutomationCard } from "@/components/devices/automation-card";
import { Cameras } from "@/components/devices/cameras";
import { ComputerCard } from "@/components/devices/computer-card";
import { TINT } from "@/components/devices/control";
import { DehumidifierPanel, DehumidifierSettings, dehumidifierTile } from "@/components/devices/dehumidifier-panel";
import { automationTile, computerTile, observationTile, sensorTile, theaterTile } from "@/components/devices/info-tiles";
import { IrPanel, irTile } from "@/components/devices/ir-panel";
import { SensorChart } from "@/components/devices/lazy-charts";
import { LightPanel, LightSettings, lightTile } from "@/components/devices/light-panel";
import { RoomOrderEditor } from "@/components/devices/room-order-editor";
import { ScheduleSection } from "@/components/devices/schedule-section";
import { TheaterSection } from "@/components/devices/theater-section";
import { HB, type DevicesPage as PageData, type History } from "@/lib/api";
import { validSocTemperature, type ComputerPC } from "@/lib/computer";
import { NO_ROOM, acSegments, automationsOf, byRoom, computerOf, dehumidifierSegmentsAt, devicesOf, presenceOf, roomGroups, sensorHistory,
  type UiDevice } from "@/lib/devices";
import { haIsFresh } from "@/lib/home-assistant";
import { schedulesFor } from "@/lib/schedule";
import { computeSensorDomains } from "@/lib/sensor";

/** One thing on the page: its tile, and what opens when it is tapped (nothing for plain readings). */
interface Item { id: string; info: TileInfo; body?: ReactNode; settings?: OpenPanel["settings"] }

export default function DevicesPage() {
  // One read for the whole page (database and HA's latest snapshot only, so it is cheap): every 7 s
  // while the page is visible. The charts' history is recorded every 5 minutes and read that often.
  const page = useCachedFetch<PageData | null>(HB("devices"), null);
  useAutoRefresh(page.refetch, 7_000, 0);
  const { data: history, refetch: refetchHistory } = useCachedFetch<History | null>(HB("history"), null);
  useAutoRefresh(refetchHistory, 300_000, 0);
  const theater = useTheater();
  const lighting = useLighting();
  const { currentUser } = useUser();
  const member = !!currentUser && currentUser.role !== "remote";

  const [open, setOpen] = useState<{ id: string; from: Rect } | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const [orderingRooms, setOrderingRooms] = useState(false);

  const data = page.data;
  const sensors = byRoom(data, data?.sensors ?? []);
  const controllable = devicesOf(data).filter((d) => d.kind !== "sensor");
  const computers = (data?.computers ?? []).map((c) => computerOf(c, history)).sort((a, b) => a.ip.localeCompare(b.ip));
  const presence = presenceOf(data);
  const presenceFresh = haIsFresh(presence, page.updatedAt, useNow(member), !!page.error || page.isStale);
  const observations = member ? presence?.observations ?? [] : [];

  const deviceItem = (d: UiDevice, current: PageData): Item => {
    const schedule = (
      <ScheduleSection device={d} page={current} schedules={schedulesFor(current, d.name)} allDevices={controllable} onSchedulesChange={page.refetch}
        autoOff={current.auto_off.find((a) => a.name === d.name)} waiting={page.isStale} />
    );
    const id = `device:${d.name}`;
    if (d.kind === "ac") return { id, info: acTile(d.ac, current), body: <AcPanel ac={d.ac} page={current} onChanged={page.refetch} />, settings: () => schedule };
    if (d.kind === "ir") return { id, info: irTile(d.ir, current), body: <IrPanel ir={d.ir} />, settings: () => schedule };
    if (d.kind === "dehumidifier") return { id, info: dehumidifierTile(d.dehumidifier, current),
      body: <DehumidifierPanel unit={d.dehumidifier} page={current} onChanged={page.refetch} />,
      settings: () => <><DehumidifierSettings unit={d.dehumidifier} page={current} onChanged={page.refetch} history={history} />{schedule}</> };
    return { id, info: sensorTile(d.sensor) };
  };

  // 燈照它的房間放進同一個房間；沒有房間的（全家）放最上面。
  const lights = lighting.areas.map((area) => ({ room: area.room, item: {
    id: `light:${area.id}`, info: lightTile(area, lighting), body: <LightPanel area={area} lighting={lighting} />,
    settings: () => <LightSettings area={area} lighting={lighting} rooms={data?.rooms ?? []} member={member} />,
  } satisfies Item }));
  const wholeHome = lights.filter((l) => !l.room).map((l) => l.item);
  const grouped = new Map<string, Item[]>();
  if (data) for (const [room, devices] of roomGroups(controllable)) grouped.set(room, devices.map((d) => deviceItem(d, data)));
  for (const { room, item } of lights) if (room) grouped.set(room, [...(grouped.get(room) ?? []), item]);
  const order = [...(data?.rooms ?? []), ...[...grouped.keys()].filter((r) => r !== NO_ROOM && !data?.rooms.includes(r)), NO_ROOM];
  const rooms = [...new Set(order)].filter((room) => grouped.has(room)).map((room) => ({ room, items: grouped.get(room) ?? [] }));

  // 跨所有感測器算共用 Y 範圍，各張圖視覺對齊。
  const domains = computeSensorDomains(sensors.map((s) => sensorHistory(history, s.name)));
  const sensorItems = sensors.map((s): Item => {
    const points = sensorHistory(history, s.name);
    return { id: `sensor:${s.name}`, info: sensorTile(s), body: (
      <InfoPanel title={s.name} sub={s.available ? undefined : "目前沒有讀數（Home Assistant 未回報）"}>
        {points.length > 0 ? (
          <SensorChart history={points} tempDomain={domains.tempDomain} humDomain={domains.humDomain}
            co2Domain={points.some((p) => p.co2 != null) ? domains.co2Domain : null}
            acSegments={acSegments(history, data, s.location)} dehumSegments={dehumidifierSegmentsAt(history, data, s.location)} />
        ) : <p className="text-[14px] text-mute">等待 24h 資料累積...</p>}
      </InfoPanel>
    ) };
  });

  // 劇院掛在哪由 agent_id 決定：對得上某台電腦就在那台的卡片裡，否則自己一塊。讀不到又沒有上次資料時仍要出現，寫明原因。
  const summary = theater.summary;
  const theaterAlone = data?.theater !== false && (summary ? !computers.some((c) => c.hostname === summary.agent_id) : theater.offline);
  const automations = automationsOf(data);
  const automationItems: Item[] = [
    ...(data?.automations === null ? [] : [{ id: "automations", info: automationTile(automations, !!page.error), body: (
      <InfoPanel title="家庭自動化">
        <AutomationCard data={automations} failed={!!page.error} refreshing={page.loading} onRefresh={page.refetch} />
      </InfoPanel>
    ) }]),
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
  ];

  const tempDomain = computerTemperatures(computers);
  const computerItems = computers.map((c): Item => ({ id: `computer:${c.ip}`, info: computerTile(c), body: (
    <InfoPanel title={c.hostname || c.ip} bare>
      <ComputerCard pc={c} tempDomain={tempDomain} theater={summary && summary.agent_id === c.hostname ? summary : undefined}
        theaterOffline={theater.offline} theaterRefreshing={theater.loading} theaterSaving={theater.saving} theaterStale={theater.stale}
        theaterSaveError={theater.saveError} onTheaterRefresh={theater.refetch} onTheaterFlagChange={theater.setFlag} />
    </InfoPanel>
  ) }));

  const items = [...wholeHome, ...rooms.flatMap((r) => r.items), ...sensorItems, ...automationItems, ...computerItems];
  const opened = open && items.find((i) => i.id === open.id);
  const panel: OpenPanel | null = open && opened?.body ? { id: opened.id, from: open.from, face: opened.info, tint: TINT, body: opened.body, settings: opened.settings } : null;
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
        <Section key={room} title={room} aside={<RoomNow sensor={sensors.find((s) => s.location === room && s.available)}
          occupied={presenceFresh ? occupancy(observations, room) : null} />}>
          {tiles(list)}
        </Section>
      ))}
      {data && rooms.length === 0 && wholeHome.length === 0 && <p className="mb-8 px-1 text-[14px] text-mute">這一戶還沒有設備。</p>}

      {member && data?.presence && (
        <Section title="空間感測">
          {observations.length > 0 ? (
            <Tiles>{observations.map((o) => <Reading key={o.id} info={observationTile(o, presenceFresh)} />)}</Tiles>
          ) : (
            <p className="px-1 text-[14px] text-mute">
              {presenceFresh ? "請在 Home Assistant 的 Home Butler 設定選取要同步的感測器。" : "連接家庭中樞後，可在這裡查看各區域是否有人與目前亮度。"}
            </p>
          )}
        </Section>
      )}

      {sensorItems.length > 0 && <Section title="環境感測">{tiles(sensorItems)}</Section>}
      {data && automationItems.length > 0 && <Section title="自動化">{tiles(automationItems)}</Section>}
      {computerItems.length > 0 && <Section title="電腦">{tiles(computerItems)}</Section>}

      <PanelHost panel={panel} onClose={() => setOpen(null)} onClosed={() => setHidden(null)} />
      <RoomOrderEditor open={orderingRooms} rooms={data?.rooms ?? []} onSaved={page.refetch} onClose={() => setOrderingRooms(false)} />
    </PageFrame>
  );
}

/** A slow clock: presence turns unknown by itself once Home Assistant has been quiet for too long. */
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

/** true 有人、false 沒人、null 不知道。 */
function occupancy(observations: { kind: string; area?: string | null; available: boolean; value: unknown }[], room: string): boolean | null {
  const here = observations.filter((o) => o.kind === "occupancy" && o.area === room && o.available);
  if (here.some((o) => o.value === true)) return true;
  return here.length > 0 && here.every((o) => o.value === false) ? false : null;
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
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <h2 className="truncate text-[21px] font-bold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

const Tiles = ({ children }: { children: ReactNode }) => <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>;

/** A reading with nothing behind it: looks like a tile, is not a button. */
function Reading({ info }: { info: TileInfo }) {
  return (
    <div className={`flex min-h-[72px] min-w-0 items-center rounded-[22px] ${info.on ? "bg-white shadow-[0_6px_18px_-10px_rgba(40,45,40,0.35)]" : "bg-[#E7E4DC]"}`}>
      <TileFace {...info} />
    </div>
  );
}

function RoomNow({ sensor, occupied }: { sensor?: { temperature?: number; humidity?: number }; occupied: boolean | null }) {
  return (
    <div className="flex shrink-0 items-center gap-3">
      {sensor?.temperature !== undefined && <Pill icon={Thermometer} hue="orange">{sensor.temperature.toFixed(1)}°</Pill>}
      {sensor?.humidity !== undefined && <Pill icon={Droplets} hue="teal">{Math.round(sensor.humidity)}%</Pill>}
      {occupied !== null && <Pill icon={UserRound} hue={occupied ? "green" : "gray"}>{occupied ? "有人" : "沒人"}</Pill>}
    </div>
  );
}

function Pill({ icon: Icon, hue, children }: { icon: LucideIcon; hue: Hue; children: ReactNode }) {
  return <span className="num flex items-center gap-1 text-[14px] font-medium text-soft"><Icon className="h-4 w-4" style={{ color: C[hue] }} strokeWidth={2.2} />{children}</span>;
}

/** 只看的內容：深色面板裡一張可捲的淺色卡。bare＝內容自己有卡片外框。 */
function InfoPanel({ title, sub, bare, children }: { title: string; sub?: string; bare?: boolean; children: ReactNode }) {
  return (
    <>
      <PanelTitle title={title} sub={sub} />
      <div data-control className={`mt-5 min-h-0 w-full overflow-y-auto rounded-[24px] text-foreground ${bare ? "" : "bg-white p-4"}`}>{children}</div>
    </>
  );
}
