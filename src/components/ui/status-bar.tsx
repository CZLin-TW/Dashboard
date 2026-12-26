"use client";

import { createContext, useCallback, useEffect, useRef } from "react";
import { animate } from "motion/react";

/** 疊層打開時狀態列要跟著變的顏色：各是那一層最上緣看起來的顏色。`behind` 是面板後面變暗的頁面。 */
export const STATUS = { behind: "#9D9D9B", panel: "#4A5B6B", panelSettings: "#34404B", sheet: "#9E9D99", sheetOnPanel: "#222A31" } as const;

/** 變色的秒數，和疊層背景變暗的時間一致。 */
export const STATUS_FADE = 0.28;

/** 詳細頁是不是從面板裡打開的：底下是深色的面板，不是淺色的頁面。 */
export const OnPanel = createContext(false);

/** 由下往上疊的顏色，`amount` 是蓋住多少（0～1），和畫面上半透明的疊層同樣算法。 */
interface Layer { color: string; amount: number; fade?: { stop: () => void } }
const layers: Layer[] = [];
let page: string | undefined;
let strip: HTMLDivElement | null = null;

// 換頁時 Next 會換掉整個標籤，中間可能有一瞬間不在，所以每次現找，不要留著。
const tag = () => document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const phone = () => window.matchMedia("(max-width: 639px)").matches;

function paint() {
  page ??= tag()?.content;
  if (!page) return;
  const shown = layers.filter((l) => l.amount > 0);
  const mixed = shown.reduce((under, l) => channels(l.color).map((c, i) => under[i] + (c - under[i]) * l.amount), channels(page));
  const color = `#${mixed.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
  const meta = tag();
  if (meta) meta.content = shown.length ? color : page;
  if (!shown.length) { strip?.remove(); strip = null; return; }
  if (!strip) {
    strip = document.createElement("div");
    strip.ariaHidden = "true";
    strip.dataset.statusBar = "";
    strip.className = "pointer-events-none fixed inset-x-0 top-0 z-[70] h-3 sm:hidden";
    document.body.append(strip);
  }
  strip.style.backgroundColor = color;
}

function remove(layer: Layer) {
  const at = layers.indexOf(layer);
  if (at >= 0) layers.splice(at, 1);
  paint();
}

function fadeTo(layer: Layer, amount: number, done?: () => void) {
  layer.fade?.stop();
  layer.fade = animate(layer.amount, amount, {
    duration: STATUS_FADE, ease: "easeInOut",
    onUpdate: (v) => { layer.amount = v; paint(); },
    onComplete: () => { layer.amount = amount; paint(); done?.(); },
  });
}

/**
 * 手機最上面的狀態列（時間、電量）不屬於網頁，疊層蓋不到，要請系統換色；顏色跟著背景一起漸變，不要一下子跳過去。
 * iOS 看 theme-color，新版也可能看貼著上緣的不透明 fixed 元素，所以兩樣都給。疊層打開時給顏色，關著給 null。
 */
export function useStatusBar(color: string | null) {
  useEffect(() => {
    if (!color || !phone()) return;
    const layer: Layer = { color, amount: 0 };
    layers.push(layer);
    fadeTo(layer, 1);
    return () => fadeTo(layer, 0, () => remove(layer));
  }, [color]);
}

/** 會移動的疊層用：狀態列照它蓋到頂端多少變色，不照時間。回傳的函式每一格呼叫一次。 */
export function useStatusCover(color: string) {
  const ref = useRef<Layer | null>(null);
  useEffect(() => {
    if (!phone()) return;
    const layer: Layer = { color, amount: 0 };
    ref.current = layer;
    layers.push(layer);
    return () => { ref.current = null; remove(layer); };
  }, [color]);
  return useCallback((amount: number) => {
    const layer = ref.current;
    if (!layer || layer.amount === amount) return;
    layer.amount = amount;
    paint();
  }, []);
}
