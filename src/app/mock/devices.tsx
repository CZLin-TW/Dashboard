"use client";

import { useState } from "react";
import { AirVent, AppWindow, Clapperboard, Cpu, Droplets, Fan, Home, Lamp, LampDesk, Lightbulb, Power, Send, Sun, Thermometer, UserRound, Flame, Snowflake, Wind } from "lucide-react";
import { C, Group, PanelHost, PanelTitle, Ring, Row, ScheduleLine, SelectPill, Tile, Toggle, VSlider, type OpenPanel, type Rect, type TileInfo } from "./ui";

// 冷氣

interface AcState { mode: string; temperature: number; fan: string }
const AC_MODES = ["關閉", "冷氣", "暖氣", "除濕", "送風", "自動"];
const MODE_COLOR: Record<string, string> = { 冷氣: C.blue, 暖氣: C.orange, 除濕: C.teal, 送風: "#7FA3B8", 自動: C.green };
const TINT = "linear-gradient(170deg, rgba(70,104,132,0.55) 0%, rgba(88,96,98,0.25) 48%, rgba(132,104,74,0.45) 100%)";

function acTile(name: string, s: AcState, note?: string, alert?: boolean): TileInfo {
  const on = s.mode !== "關閉";
  return { icon: s.mode === "暖氣" ? Flame : on && s.mode === "冷氣" ? Snowflake : on && s.mode === "送風" ? Wind : AirVent, hue: s.mode === "暖氣" ? "orange" : s.mode === "除濕" ? "teal" : "blue",
    on, title: name, value: on ? `${s.temperature}°` : undefined, text: on ? `${s.mode} · ${s.fan}` : "關閉", note, alert };
}

function AcPanel({ name, saved, room, schedule, onSend }: { name: string; saved: AcState; room?: number; schedule?: string; onSend: (s: AcState) => void }) {
  const [draft, setDraft] = useState(saved);
  const off = draft.mode === "關閉";
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return (
    <>
      <PanelTitle title={name} sub={room === undefined ? undefined : `目前 ${room}°`} />
      <div className="flex w-full flex-1 items-center justify-center">
        <Ring min={16} max={30} value={draft.temperature} current={room} color={MODE_COLOR[draft.mode] ?? C.blue} off={off} label="溫度"
          center={off ? "關閉" : `${draft.temperature}°`} sub={off ? undefined : draft.mode} onChange={(temperature) => setDraft({ ...draft, temperature })} />
      </div>
      <div className="flex w-full gap-3">
        <SelectPill label="模式" value={draft.mode} options={AC_MODES} onChange={(mode) => setDraft({ ...draft, mode })} />
        <SelectPill label="風速" value={draft.fan} options={["自動", "低", "中", "高"]} onChange={(fan) => setDraft({ ...draft, fan })} />
      </div>
      <div className="mt-3 min-h-[40px]">{schedule && <ScheduleLine>{schedule}</ScheduleLine>}</div>
      <div className="mt-3 flex h-[52px] items-center">
        {dirty && <button type="button" data-control onClick={() => onSend(draft)} className="flex h-[52px] items-center gap-2 rounded-full bg-white px-7 text-[16px] font-semibold text-[#22282B]"><Send className="h-4 w-4" />送出設定</button>}
      </div>
    </>
  );
}

function AcSettings() {
  return (
    <>
      <Group title="排程">
        <Row label="07:00 關閉" value="自動關機" chevron />
        <Row label="23:00 冷氣 27°" value="今天" chevron />
        <Row label="新增排程" tone="action" />
      </Group>
      <Group title="自動關機">
        <Row label="開機後" value="1 小時關閉" />
        <Row label="暫緩時段" value="07:00–07:00" />
      </Group>
    </>
  );
}

// 燈

interface LightState { on: boolean; brightness: number; warmth: number; scene: string }

const kelvin = (warmth: number) => Math.round((2200 + (warmth / 100) * 4300) / 100) * 100;

function LightPanel({ name, initial, scenes, onChange }: { name: string; initial: LightState; scenes: string[]; onChange: (s: LightState) => void }) {
  const [s, setS] = useState(initial);
  const set = (next: Partial<LightState>) => { const v = { ...s, ...next }; setS(v); onChange(v); };
  return (
    <>
      <PanelTitle title={name} sub={s.on ? `${s.scene || "手動"} · ${s.brightness}%` : "關閉"} />
      <div className="flex w-full flex-1 items-center justify-center gap-10">
        <VSlider label="亮度" text={s.on ? `${s.brightness}%` : "—"} value={s.brightness} off={!s.on} icon={Sun} onChange={(brightness) => set({ brightness, on: true, scene: "" })} />
        <VSlider label="色溫" text={s.on ? `${kelvin(s.warmth)}K` : "—"} value={s.warmth} off={!s.on} icon={Thermometer} gradient="linear-gradient(0deg,#FFB45C 0%,#FFE3BC 45%,#F7FAFF 70%,#BFDCFF 100%)"
          onChange={(warmth) => set({ warmth, on: true, scene: "" })} />
      </div>
      <div className="grid w-full grid-cols-2 gap-2.5">
        {scenes.map((name) => {
          const active = s.on && s.scene === name;
          return <button key={name} type="button" data-control aria-pressed={active} onClick={() => set({ on: true, scene: name })}
            className={`flex h-[52px] items-center gap-2.5 rounded-[20px] px-4 text-[15px] font-semibold ${active ? "bg-white text-[#22282B]" : "bg-black/28 text-white"}`}>
            <Lightbulb className="h-[18px] w-[18px] shrink-0" style={{ color: active ? "#E0A20C" : "rgba(255,255,255,0.75)" }} />{name}</button>;
        })}
      </div>
      <button type="button" data-control aria-label={s.on ? "關燈" : "開燈"} aria-pressed={s.on} onClick={() => set(s.on ? { on: false } : { on: true, scene: scenes[0] ?? "" })}
        className={`mt-6 grid h-[60px] w-[60px] place-items-center rounded-full ${s.on ? "bg-white text-[#22282B]" : "bg-black/28 text-white"}`}><Power className="h-7 w-7" strokeWidth={2.2} /></button>
    </>
  );
}

function LightSettings({ name, room }: { name: string; room: string }) {
  return (
    <>
      <Group><Row label="名稱" value={name} chevron /><Row label="房間" value={room} chevron /></Group>
      <Group title="其他場景"><Row label="日常照明" /><Row label="柔和夜燈" /></Group>
      <Group title="彩色">
        <div className="flex justify-between py-4">{["#FF6B5E", "#FF9F43", "#FFD84D", "#57C878", "#45B8E8", "#6F7CF5", "#D86BE0"].map((c) => <button key={c} type="button" aria-label="顏色" className="h-9 w-9 rounded-full" style={{ background: c }} />)}</div>
      </Group>
      <Group title="特效"><Row label="燭光" /><Row label="停止特效" /></Group>
    </>
  );
}

// 除濕機、紅外線

function DryPanel() {
  const [on, setOn] = useState(true);
  const [target, setTarget] = useState(55);
  const [auto, setAuto] = useState(true);
  return (
    <>
      <PanelTitle title="客廳除濕機" sub="目前 58%" />
      <div className="flex w-full flex-1 items-center justify-center">
        <Ring min={40} max={70} step={5} value={target} current={58} color={C.teal} off={!on} label="目標濕度" center={on ? `${target}%` : "關閉"} sub={on ? "目標濕度" : undefined} onChange={setTarget} />
      </div>
      <div data-control className="flex h-14 w-full items-center justify-between rounded-full bg-black/28 pl-5 pr-3 text-[16px] font-semibold">自動<Toggle on={auto} onChange={setAuto} label="自動" /></div>
      <button type="button" data-control aria-label="電源" onClick={() => setOn(!on)} className={`mt-8 grid h-[60px] w-[60px] place-items-center rounded-full ${on ? "bg-white text-[#22282B]" : "bg-black/28"}`}><Power className="h-7 w-7" strokeWidth={2.2} /></button>
    </>
  );
}

function IrPanel() {
  return (
    <>
      <PanelTitle title="循環扇" sub="遙控器" />
      <div className="grid w-full flex-1 grid-cols-2 content-center gap-4">
        {["電源", "擺頭", "風速 −", "風速 +"].map((k) => <button key={k} type="button" data-control className="h-[92px] rounded-[28px] bg-black/28 text-[18px] font-semibold active:bg-white active:text-[#22282B]">{k}</button>)}
      </div>
    </>
  );
}

// 頁面

const LIGHTS = [
  { id: "l1", name: "客廳燈", room: "客廳", icon: Lamp, scenes: ["居家照明", "深夜", "電影"], initial: { on: true, brightness: 80, warmth: 42, scene: "居家照明" } },
  { id: "l2", name: "書桌燈", room: "客廳", icon: LampDesk, scenes: ["居家照明", "工作光線", "深夜", "電影"], initial: { on: false, brightness: 60, warmth: 50, scene: "" } },
  { id: "l3", name: "臥室燈", room: "臥室", icon: Lamp, scenes: ["日常照明", "柔和夜燈"], initial: { on: false, brightness: 40, warmth: 20, scene: "" } },
];

function Pill({ icon: Icon, color, children }: { icon: typeof Sun; color: string; children: React.ReactNode }) {
  return <span className="num flex items-center gap-1 text-[14px] font-medium text-soft"><Icon className="h-4 w-4" style={{ color }} strokeWidth={2.2} />{children}</span>;
}

function Room({ name, summary, children }: { name: string; summary?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between px-1"><h2 className="text-[21px] font-bold">{name}</h2><div className="flex gap-3.5">{summary}</div></div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{children}</div>
    </section>
  );
}

export function DevicesMock() {
  const [acs, setAcs] = useState<Record<string, AcState>>({ a1: { mode: "冷氣", temperature: 26, fan: "自動" }, a2: { mode: "關閉", temperature: 27, fan: "自動" } });
  const [lights, setLights] = useState<Record<string, LightState>>(Object.fromEntries(LIGHTS.map((l) => [l.id, l.initial])));
  const [open, setOpen] = useState<{ id: string; from: Rect } | null>(null);
  const [hidden, setHidden] = useState<string | null>(null);
  const close = () => setOpen(null);

  const tiles: Record<string, TileInfo> = {
    a1: acTile("客廳冷氣", acs.a1, "07:00 自動關閉"),
    a2: acTile("書房冷氣", acs.a2, "排程執行失敗", true),
    ...Object.fromEntries(LIGHTS.map((l) => { const s = lights[l.id]; return [l.id, { icon: l.icon, hue: "yellow", on: s.on, title: l.name, value: s.on ? `${s.brightness}%` : undefined, text: s.on ? s.scene : "關閉" } satisfies TileInfo]; })),
    d1: { icon: Droplets, hue: "teal", on: true, title: "客廳除濕機", value: "58%", text: "自動" },
    d2: { icon: Droplets, hue: "teal", on: false, title: "臥室除濕機", text: "關閉" },
    f1: { icon: Fan, hue: "gray", on: false, title: "循環扇", text: "遙控器" },
  };

  function panelOf(id: string, from: Rect): OpenPanel | null {
    const base = { id, from, face: tiles[id], tint: TINT };
    const light = LIGHTS.find((l) => l.id === id);
    if (light) return { ...base, body: <LightPanel name={light.name} initial={lights[id]} scenes={light.scenes} onChange={(s) => setLights((v) => ({ ...v, [id]: s }))} />,
      settings: () => <LightSettings name={light.name} room={light.room} /> };
    if (id in acs) return { ...base, body: <AcPanel key={JSON.stringify(acs[id])} name={tiles[id].title} saved={acs[id]} room={id === "a1" ? 26.4 : undefined} schedule={id === "a1" ? "07:00 自動關閉" : undefined} onSend={(s) => setAcs((v) => ({ ...v, [id]: s }))} />,
      settings: () => <AcSettings /> };
    if (id === "d1") return { ...base, body: <DryPanel />, settings: () => <><Group title="其他設定"><Row label="模式" value="連續除濕" chevron /><Row label="感測器" value="客廳感測器" chevron /></Group><Group title="排程"><Row label="新增排程" tone="action" /></Group></> };
    if (id === "f1") return { ...base, body: <IrPanel /> };
    return null;
  }

  const tile = (id: string) => <Tile key={id} id={id} info={tiles[id]} hidden={hidden === id} onOpen={(key, from) => { if (!panelOf(key, from)) return; setOpen({ id: key, from }); setHidden(key); }} />;
  const still = (info: TileInfo) => <Tile key={info.title} id={info.title} info={info} />;

  return (
    <>
      <Room name="客廳" summary={<><Pill icon={Thermometer} color={C.orange}>26.4°</Pill><Pill icon={Droplets} color={C.teal}>58%</Pill><Pill icon={UserRound} color={C.green}>有人</Pill></>}>
        {["a1", "l1", "l2", "d1", "f1"].map(tile)}
      </Room>
      <Room name="書房">{["a2"].map(tile)}</Room>
      <Room name="臥室" summary={<><Pill icon={Thermometer} color={C.orange}>25.8°</Pill><Pill icon={Droplets} color={C.teal}>53%</Pill></>}>{["l3", "d2"].map(tile)}</Room>
      <Room name="空間感測">
        {still({ icon: UserRound, hue: "green", on: true, title: "沙發區", text: "有人" })}
        {still({ icon: UserRound, hue: "green", on: false, title: "餐桌區", text: "沒人" })}
      </Room>
      <Room name="環境感測">
        {still({ icon: Thermometer, hue: "orange", on: true, title: "客廳感測器", value: "26.4°", text: "58%", note: "CO₂ 720 ppm" })}
        {still({ icon: Thermometer, hue: "orange", on: true, title: "臥室感測器", value: "25.8°", text: "53%" })}
      </Room>
      <Room name="自動化">
        {still({ icon: Home, hue: "green", on: true, title: "家庭自動化", text: "08:54 有人就開燈" })}
        {still({ icon: Clapperboard, hue: "green", on: true, title: "劇院連動", text: "2/3 項開啟" })}
      </Room>
      <Room name="電腦">
        {still({ icon: AppWindow, hue: "green", on: true, title: "DEMO-PC", value: "30%", text: "50°C" })}
        {still({ icon: Cpu, hue: "green", on: true, title: "Mac mini", value: "18%", text: "58°C" })}
      </Room>
      <PanelHost panel={open ? panelOf(open.id, open.from) : null} onClose={close} onClosed={() => setHidden(null)} />
    </>
  );
}
