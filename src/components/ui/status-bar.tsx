"use client";

import { createContext, useEffect } from "react";

/** 疊層打開時狀態列要跟著變的顏色：各是那一層最上緣看起來的顏色。 */
export const STATUS = { panel: "#4A5B6B", panelSettings: "#34404B", sheet: "#9E9D99", sheetOnPanel: "#222A31" } as const;

/** 詳細頁是不是從面板裡打開的：底下是深色的面板，不是淺色的頁面。 */
export const OnPanel = createContext(false);

const stack: { color: string }[] = [];
let page: string | undefined;

function apply() {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  page ??= meta.content;
  meta.content = stack.at(-1)?.color ?? page;
}

/**
 * 手機最上面的狀態列（時間、電量）不屬於網頁，疊層蓋不到，要請系統換色。
 * iOS 看 theme-color，新版也可能看貼著上緣的不透明 fixed 元素，所以兩樣都給；放在疊層裡面，打開時才掛上。
 */
export function StatusBar({ color }: { color: string }) {
  useEffect(() => {
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    const me = { color };
    stack.push(me);
    apply();
    return () => { stack.splice(stack.indexOf(me), 1); apply(); };
  }, [color]);
  return <div aria-hidden data-status-bar className="fixed inset-x-0 top-0 z-[70] h-3 sm:hidden" style={{ backgroundColor: color }} />;
}
