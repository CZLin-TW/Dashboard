"use client";

import { useEffect, useEffectEvent } from "react";

const stack: symbol[] = [];

/** 蓋住整頁的東西（面板、設定頁）打開期間：Esc 只交給最上面那一層，全部關掉才放開背景的捲動。 */
export function useOverlay(open: boolean, onEscape: () => void) {
  const escape = useEffectEvent(onEscape);
  useEffect(() => {
    if (!open) return;
    const me = Symbol();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && stack.at(-1) === me) { e.stopImmediatePropagation(); escape(); } };
    stack.push(me);
    document.addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      stack.splice(stack.indexOf(me), 1);
      document.removeEventListener("keydown", key);
      if (!stack.length) document.documentElement.style.overflow = "";
    };
  }, [open]);
}
