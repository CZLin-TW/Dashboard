"use client";

import { useState } from "react";
import { Lamp, Lightbulb, Sun, Thermometer } from "lucide-react";
import { LightColorControl } from "@/components/light-color-control";
import { Notice, PowerButton } from "@/components/devices/control";
import { PanelTitle, VSlider } from "@/components/ui/panel";
import { Group, Row } from "@/components/ui/sheet";
import type { TileInfo } from "@/components/ui/tile";
import type { Lighting } from "@/hooks/use-lighting";
import { autoScene, sceneLabel, splitScenes, type LightingArea } from "@/lib/lighting";

const WHITE = "linear-gradient(0deg,#FFB45C 0%,#FFE3BC 45%,#F7FAFF 70%,#BFDCFF 100%)";

const known = (area: LightingArea, lighting: Lighting) => typeof area.on === "boolean" && !lighting.failed;

export function lightTile(area: LightingArea, lighting: Lighting): TileInfo {
  const sure = known(area, lighting);
  const on = sure && area.on === true;
  const color = area.color_control;
  return {
    icon: Lamp, hue: "yellow", on, title: area.display_name,
    value: on && typeof area.brightness === "number" ? `${Math.round(area.brightness)}%` : undefined,
    text: !sure ? "狀態未知" : !on ? "關閉"
      : color?.mode === "color" ? "彩色" : color?.mode === "temperature" && color.kelvin ? `${color.kelvin} K` : "已開啟",
  };
}

interface Props { area: LightingArea; lighting: Lighting }

export function LightPanel({ area, lighting }: Props) {
  const [brightness, setBrightness] = useState<number | null>(null);
  const [warmth, setWarmth] = useState<number | null>(null);
  const sure = known(area, lighting);
  const on = sure && area.on === true;
  const disabled = !sure || lighting.busy !== null;
  const level = Math.max(1, Math.round(area.brightness ?? 100));
  const color = area.color_control;
  const white = !!color && color.temperature_count > 0;
  const min = color?.min_kelvin ?? 2200;
  const max = color?.max_kelvin ?? 6500;
  const toKelvin = (v: number) => Math.min(max, Math.max(min, Math.round((min + ((v - 1) / 99) * (max - min)) / 100) * 100));
  const toSlider = (k: number) => Math.min(100, Math.max(1, Math.round(1 + ((k - min) / (max - min || 1)) * 99)));
  const kelvinKnown = on && color?.mode === "temperature" && color.kelvin !== null;
  const slider = warmth ?? (kelvinKnown ? toSlider(color!.kelvin!) : 50);
  const { main } = splitScenes(area);

  const sub = !sure ? "狀態未知" : !on ? "關閉" : typeof area.brightness === "number" ? `${Math.round(area.brightness)}%` : "已開啟";
  const notice = lighting.failure?.id === area.id ? lighting.failure.message
    : lighting.busy === area.id ? "送出中…" : !sure ? "讀不到燈的狀態，暫時無法控制。" : null;

  async function commitBrightness(value: number) {
    if (!disabled && !(on && value === level)) await lighting.setState(area, { brightness: value });
    setBrightness(null);
  }
  async function commitWarmth(value: number) {
    if (!disabled) await lighting.setState(area, { color_temp_kelvin: toKelvin(value) });
    setWarmth(null);
  }
  function toggle() {
    if (on) return lighting.setState(area, { on: false });
    const scene = autoScene(area);
    return scene ? lighting.recall(area, scene) : lighting.setState(area, { on: true });
  }

  return (
    <>
      <PanelTitle title={area.display_name} sub={sub} />
      <div className="flex w-full flex-1 items-center justify-center gap-10">
        <VSlider value={brightness ?? level} disabled={disabled} off={!on && brightness === null} label={`${area.display_name}亮度`}
          text={`${brightness ?? level}%`} icon={Sun} onChange={setBrightness} onCommit={commitBrightness} />
        {white && (
          <VSlider value={slider} disabled={disabled} off={!on && warmth === null} gradient={WHITE} label={`${area.display_name}色溫`}
            text={warmth !== null || kelvinKnown ? `${warmth !== null ? toKelvin(warmth) : color!.kelvin} K` : "色溫"}
            icon={Thermometer} onChange={setWarmth} onCommit={commitWarmth} />
        )}
      </div>
      {main.length > 0 && (
        <div data-control className="mt-5 grid max-h-[176px] w-full grid-cols-2 gap-2.5 overflow-y-auto">
          {main.map((scene) => (
            <button key={scene.id} type="button" disabled={disabled} onClick={() => lighting.recall(area, scene)}
              className="flex h-[52px] items-center gap-2.5 rounded-[20px] bg-black/28 px-4 text-left text-[15px] font-semibold text-white disabled:opacity-40">
              <Lightbulb className="h-4 w-4 shrink-0" /><span className="truncate">{sceneLabel(scene)}</span>
            </button>
          ))}
        </div>
      )}
      <div className="mt-3 flex min-h-[20px] items-center"><Notice>{notice}</Notice></div>
      <div className="mt-3"><PowerButton on={on} disabled={disabled} label={`${area.display_name}開關`} onClick={toggle} /></div>
    </>
  );
}

/** 名稱與房間只改 Dashboard 的顯示，不動 HA；只有成員能改。 */
export function LightSettings({ area, lighting, rooms, member }: Props & { rooms: string[]; member: boolean }) {
  const [name, setName] = useState(area.custom_name || area.display_name);
  const disabled = !known(area, lighting) || lighting.busy !== null;
  const { others } = splitScenes(area);
  const color = area.color_control;
  const effects = area.effects ?? [];
  const choices = area.room && !rooms.includes(area.room) ? [...rooms, area.room] : rooms;

  function saveName() {
    const next = name.trim();
    if (next === (area.custom_name || area.display_name)) return;
    void lighting.describe(area, { display_name: next });
  }

  return (
    <>
      {lighting.failure?.id === area.id && <p role="alert" className="px-5 pb-3 text-[13px] text-warm">{lighting.failure.message}</p>}
      {member && (
        <Group>
          <Row label="顯示名稱">
            <input aria-label="顯示名稱" value={name} placeholder={area.hue_name} maxLength={40}
              onChange={(e) => setName(e.target.value)} onBlur={saveName}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
              className="min-w-0 flex-1 bg-transparent text-right text-[15px] text-cool" />
          </Row>
          <Row label="所屬房間">
            <select aria-label="所屬房間" value={area.room} disabled={lighting.busy !== null}
              onChange={(e) => lighting.describe(area, { room: e.target.value })}
              className="max-w-[60%] bg-transparent text-right text-[15px] text-cool disabled:opacity-40">
              <option value="">不屬於任何房間</option>
              {choices.map((room) => <option key={room} value={room}>{room}</option>)}
            </select>
          </Row>
        </Group>
      )}
      {others.length > 0 && (
        <Group title="其他場景">
          {others.map((scene) => (
            <Row key={scene.id} label={sceneLabel(scene)} tone="action" onClick={disabled ? undefined : () => { void lighting.recall(area, scene); }} />
          ))}
        </Group>
      )}
      {color && color.color_count > 0 && (
        <Group title="彩色">
          <div className="py-4">
            <LightColorControl name={area.display_name} value={color} total={area.light_count ?? 0}
              disabled={disabled} onSend={async (body) => { await lighting.setState(area, body); }} />
          </div>
        </Group>
      )}
      {effects.length > 0 && (
        <Group title="特效">
          {effects.map((effect) => (
            <Row key={effect.key} label={effect.label} value={effect.partial ? "部分燈具" : undefined} tone="action"
              onClick={disabled ? undefined : () => { void lighting.effect(area, effect.key); }} />
          ))}
        </Group>
      )}
    </>
  );
}
