"use client";

import { createContext, useEffect } from "react";
import { animate } from "motion/react";

/** 疊層打開時狀態列要跟著變的顏色：各是那一層最上緣看起來的顏色。 */
export const STATUS = { panel: "#4A5B6B", panelSettings: "#34404B", sheet: "#9E9D99", sheetOnPanel: "#222A31" } as const;

/** 變色的秒數，和疊層背景變暗的時間一致。 */
export const STATUS_FADE = 0.28;

/** 詳細頁是不是從面板裡打開的：底下是深色的面板，不是淺色的頁面。 */
export const OnPanel = createContext(false);

const stack: { color: string }[] = [];
let page: string | undefined;
let now: string | undefined;
let strip: HTMLDivElement | null = null;
let fade: { stop: () => void } | undefined;

// 換頁時 Next 會換掉整個標籤，中間可能有一瞬間不在，所以每次現找，不要留著。
const tag = () => document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

function paint(color: string) {
  now = color;
  const meta = tag();
  if (meta) meta.content = color;
  if (strip) strip.style.backgroundColor = color;
}

function apply() {
  page ??= now = tag()?.content;
  if (!page || !now) return;
  const target = stack.at(-1)?.color ?? page;
  if (!strip) {
    strip = document.createElement("div");
    strip.ariaHidden = "true";
    strip.dataset.statusBar = "";
    strip.className = "pointer-events-none fixed inset-x-0 top-0 z-[70] h-3 sm:hidden";
    document.body.append(strip);
  }
  // 從目前的顏色接著變，展開到一半就關掉也不會跳。
  fade?.stop();
  fade = animate(now, target, {
    duration: STATUS_FADE, ease: "easeInOut",
    onUpdate: paint,
    onComplete: () => {
      paint(target);
      if (!stack.length) { strip?.remove(); strip = null; }
    },
  });
}

/**
 * 手機最上面的狀態列（時間、電量）不屬於網頁，疊層蓋不到，要請系統換色；顏色跟著背景一起漸變，不要一下子跳過去。
 * iOS 看 theme-color，新版也可能看貼著上緣的不透明 fixed 元素，所以兩樣都給。疊層打開時給顏色，關著給 null。
 */
export function useStatusBar(color: string | null) {
  useEffect(() => {
    if (!color || !window.matchMedia("(max-width: 639px)").matches) return;
    const me = { color };
    stack.push(me);
    apply();
    return () => { stack.splice(stack.indexOf(me), 1); apply(); };
  }, [color]);
}
