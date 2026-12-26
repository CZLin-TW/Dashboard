"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { ChevronRight, ChevronsUpDown, Settings, type LucideIcon } from "lucide-react";
import { useOverlay } from "@/hooks/use-overlay";
import { SheetTitle, SPRING } from "./sheet";
import { OnPanel, STATUS, STATUS_FADE, useStatusBar, useStatusCover } from "./status-bar";
import { TileFace, type Rect, type TileInfo } from "./tile";

function useViewport() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const update = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

/** 量內容的高度；還沒量到是 null。 */
function useHeight() {
  const [height, setHeight] = useState<number | null>(null);
  const ref = useCallback((box: HTMLDivElement | null) => {
    if (!box) return;
    const watch = new ResizeObserver(() => setHeight(box.offsetHeight));
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  return [ref, height] as const;
}

/** 設定頁上緣露出的面板高度（電腦）。 */
const SHEET_TOP = 32;

export interface OpenPanel { id: string; from: Rect; face: TileInfo; body: ReactNode; settings?: (close: () => void) => ReactNode; tint: string;
  /** 畫面類的面板（監視器）在電腦上用寬一點的尺寸。 */ wide?: boolean;
  /** 電腦上的寬度；高度一律由內容決定。圖表用寬一點的。 */ width?: number;
  /** 不是從方塊、而是從沒有底色的小按鈕展開時，那顆按鈕的樣子。 */ cover?: ReactNode }

export function PanelHost({ panel, onClose, onClosed }: { panel: OpenPanel | null; onClose: () => void; onClosed: () => void }) {
  return <AnimatePresence onExitComplete={onClosed}>{panel && <Panel key={panel.id} panel={panel} onClose={onClose} />}</AnimatePresence>;
}

const OpenSettings = createContext<() => void>(() => {});

function Panel({ panel, onClose }: { panel: OpenPanel; onClose: () => void }) {
  const { w, h } = useViewport();
  const reduce = useReducedMotion();
  const present = useIsPresent();
  const [settings, setSettings] = useState(false);
  const phone = w < 640;
  const width = phone ? w : Math.min(panel.wide ? 1040 : panel.width ?? 460, w - 64);
  // 手機是整個畫面；電腦上監視器照畫面比例，其他的內容多高就多高，到上限才在裡面捲動；設定頁比面板高時跟著長高。
  const limit = phone ? h : Math.min(panel.wide ? width * 0.5625 + 170 : 740, h - 64);
  const fit = !phone && !panel.wide;
  const [inner, content] = useHeight();
  const [sheet, sheetContent] = useHeight();
  const wanted = settings ? Math.max(content ?? 0, (sheetContent ?? 0) + SHEET_TOP) : content;
  const height = fit && wanted !== null ? Math.min(wanted, limit) : limit;
  const to = { left: (w - width) / 2, top: (h - height) / 2, width, height, borderRadius: phone ? 0 : 40 };
  const from = { ...panel.from, borderRadius: 22 };
  const [opening, closing] = panel.cover ? ["rgba(255,255,255,0)", "rgba(255,255,255,0)"] : ["rgba(255,255,255,1)", panel.face.on ? "rgba(255,255,255,1)" : "rgba(231,228,220,1)"];
  const move = reduce ? { duration: 0 } : SPRING;

  useOverlay(present, () => { if (settings) setSettings(false); else onClose(); });
  useStatusBar(present ? STATUS.behind : null);
  const cover = useStatusCover(STATUS.panel);
  useStatusBar(present && settings ? STATUS.panelSettings : null);
  // 面板上緣離頂端 20 點時狀態列開始變成面板的顏色，剩 6 點就完全一樣；原本就在頂端的方塊當作從 60 點開始，不然一打開就變色。
  const follow = (now: number) => {
    const top = Math.max(from.top, 60) * (to.width - now) / (to.width - from.width || 1);
    cover(Math.min(1, Math.max(0, (20 - top) / 14)));
  };

  const root = useRef<HTMLDivElement>(null);
  useEffect(() => { root.current?.focus({ preventScroll: true }); }, []);

  // 點到不是控制項的地方就關掉（面板內外都算）。
  const blank = (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-control]")) onClose(); };

  return (
    <div ref={root} tabIndex={-1} className="fixed inset-0 z-[60]" style={{ pointerEvents: present ? undefined : "none", outline: "none" }} onClick={blank} role="dialog" aria-modal="true" aria-label={panel.face.title}>
      <motion.div className="absolute inset-0" style={{ background: "rgba(38,42,44,0.42)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: STATUS_FADE, ease: "easeInOut" }} />
      <motion.div data-panel className="absolute overflow-hidden text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)]"
        initial={{ ...from, backgroundColor: opening }}
        animate={{ ...to, backgroundColor: "rgba(62,68,72,0.86)" }}
        exit={{ ...from, backgroundColor: closing }}
        transition={{ ...move, backgroundColor: { duration: 0.24 } }} onUpdate={(v) => follow(Number(v.width))}>
        <motion.div className="absolute inset-0" style={{ background: panel.tint }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          {phone && <div className="h-40" style={{ background: `linear-gradient(${STATUS.panel}, transparent)` }} />}
        </motion.div>
        <motion.div className="absolute left-0 top-0 flex items-center text-left" style={{ width: panel.from.width, height: panel.from.height }}
          initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 1 }} transition={{ duration: 0.16 }}>
          {panel.cover ?? <TileFace {...panel.face} />}
        </motion.div>
        <motion.div ref={inner} className="absolute flex flex-col items-center px-6"
          style={{ width, height: fit ? undefined : limit, maxHeight: limit, left: "50%", marginLeft: -width / 2, top: 0, paddingTop: phone ? 48 : 36, paddingBottom: phone ? 44 : 28 }}
          initial={{ opacity: 0, scale: 0.86 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.86, transition: { duration: 0.12 } }}
          transition={{ duration: 0.26, delay: reduce ? 0 : 0.1 }}>
          <OpenSettings.Provider value={() => setSettings(true)}>{panel.body}</OpenSettings.Provider>
          {panel.settings && (
            <button type="button" data-control data-gear onClick={() => setSettings(true)} aria-label="設定"
              className="absolute right-6 grid h-[52px] w-[52px] place-items-center rounded-full border border-white/25 bg-white/15"
              style={{ bottom: phone ? 44 : 28 }}>
              <Settings className="h-6 w-6" strokeWidth={2} />
            </button>
          )}
        </motion.div>
        <AnimatePresence>
          {settings && panel.settings && (
            <SettingsLayer phone={phone} sheet={sheet} onClose={() => setSettings(false)}>
              <SheetTitle title={panel.face.title} sub={[panel.face.value, panel.face.text].filter(Boolean).join(" ")} onClose={() => setSettings(false)} />
              <OnPanel value>{panel.settings(() => setSettings(false))}</OnPanel>
            </SettingsLayer>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

/** 收合途中不擋點擊，才能馬上再點空白處關掉面板。 */
function SettingsLayer({ phone, sheet, onClose, children }: { phone: boolean; sheet: Ref<HTMLDivElement>; onClose: () => void; children: ReactNode }) {
  const present = useIsPresent();
  const reduce = useReducedMotion();
  return (
    <motion.div data-control className="absolute inset-0 z-10 bg-black/30" style={{ pointerEvents: present ? undefined : "none" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`absolute inset-x-0 bottom-0 overflow-y-auto rounded-t-[34px] bg-background text-foreground ${phone ? "top-14" : ""}`} style={phone ? undefined : { top: SHEET_TOP }}
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={reduce ? { duration: 0 } : SPRING}><div ref={sheet} className="px-5 pb-10 pt-5">{children}</div></motion.div>
    </motion.div>
  );
}

export function PanelTitle({ title, sub }: { title: string; sub?: string }) {
  return <div className="text-center"><p className="text-[26px] font-bold leading-tight">{title}</p><p className="mt-1 min-h-[24px] text-[17px] text-white/70">{sub}</p></div>;
}

/** 主面板上的一行摘要（下一個排程、背景服務）；點了進齒輪頁。 */
export function SettingsLine({ children }: { children: ReactNode }) {
  const open = useContext(OpenSettings);
  return <button type="button" data-control data-settings-line onClick={open} className="flex items-center gap-1 rounded-full px-4 py-2 text-[15px] text-white/80">{children}<ChevronRight className="h-4 w-4" /></button>;
}

/** 並排的現在值，例如 CPU、GPU、溫度。`color` 是它在圖上的線色。 */
export function Stat({ label, value, sub, color }: { label: string; value: string; sub?: string; color?: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <p className="num text-[36px] font-semibold leading-none tracking-tight sm:text-[46px]">{value}</p>
      <p className="mt-2.5 flex items-center gap-1.5 text-[15px] text-white/75">
        {color && <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />}{label}{sub && <span className="num">{sub}</span>}
      </p>
    </div>
  );
}

const START = 135, SWEEP = 270;
const polar = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)]; };
function arc(r: number, a: number, b: number) {
  const [x1, y1] = polar(r, a), [x2, y2] = polar(r, b);
  return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

export function Ring({ min, max, step = 1, value, current, color, off, label, center, sub, onChange, onCommit }: { min: number; max: number; step?: number; value: number;
  current?: number; color: string; off?: boolean; label: string; center: string; sub?: string; onChange: (v: number) => void;
  /** 放開手指或按方向鍵時；要立刻送出的才用。 */ onCommit?: (v: number) => void }) {
  const last = useRef(value);
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const at = (v: number) => START + (SWEEP * (v - min)) / (max - min);
  const pick = (e: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const deg = (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
    let rel = (deg - START + 720) % 360;
    if (rel > SWEEP) rel = rel > SWEEP + 45 ? 0 : SWEEP;
    last.current = Math.round((min + (rel / SWEEP) * (max - min)) / step) * step;
    onChange(last.current);
  };
  const [kx, ky] = polar(122, at(value));
  return (
    <div data-control className="relative aspect-square w-full max-w-[310px]">
      <svg ref={ref} viewBox="0 0 300 300" className="h-full w-full touch-none select-none rounded-full" style={{ outline: "none" }} role="slider" tabIndex={off ? -1 : 0} aria-label={label}
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
        onKeyDown={(e) => { const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[e.key]; if (d && !off) { e.preventDefault(); const next = Math.min(max, Math.max(min, value + d)); onChange(next); onCommit?.(next); } }}
        onPointerDown={(e) => {
          if (off) return;
          // 只有碰到環本身才調整；中間的數字點了沒有反應。
          const b = e.currentTarget.getBoundingClientRect();
          if (Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < b.width * 0.3) return;
          dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); pick(e);
        }}
        onPointerUp={() => { if (dragging.current) onCommit?.(last.current); dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
        onPointerMove={(e) => { if (dragging.current) pick(e); }}>
        <path d={arc(122, START, START + SWEEP)} fill="none" stroke="rgba(0,0,0,0.28)" strokeWidth={34} strokeLinecap="round" />
        {!off && <path d={arc(122, START, Math.max(at(value), START + 0.1))} fill="none" stroke={color} strokeWidth={34} strokeLinecap="round" />}
        {current !== undefined && (off || Math.abs(at(current) - at(value)) > 14) && (() => { const [x, y] = polar(122, at(Math.min(max, Math.max(min, current)))); return <circle cx={x} cy={y} r={4} fill="#fff" opacity={0.9} />; })()}
        {!off && <circle cx={kx} cy={ky} r={13} fill="#fff" />}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className={`num font-semibold leading-none tracking-tight ${off ? "text-[54px]" : "text-[76px]"}`}>{center}</span>
        {sub && <span className="mt-2 text-[17px] text-white/75">{sub}</span>}
      </div>
    </div>
  );
}

export function VSlider({ value, onChange, onCommit, disabled, label, text, icon: Icon, gradient, off }: { value: number; onChange: (v: number) => void;
  /** 放開才送出，拖動中只改畫面。 */ onCommit: (v: number) => void; disabled?: boolean; label: string; text: string;
  icon: LucideIcon; gradient?: string; off?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<number | null>(null);
  const pick = (e: PointerEvent) => {
    const b = ref.current!.getBoundingClientRect();
    last.current = Math.round(Math.min(100, Math.max(1, (1 - (e.clientY - b.top) / b.height) * 100)));
    onChange(last.current);
  };
  return (
    <div data-control className="flex flex-col items-center justify-center gap-3">
      <span className="num text-[17px] font-semibold">{text}</span>
      <div ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={1} aria-valuemax={100} aria-valuenow={value} aria-orientation="vertical"
        onKeyDown={(e) => { const d = { ArrowUp: 5, ArrowDown: -5 }[e.key]; if (d && !disabled) { e.preventDefault(); const next = Math.min(100, Math.max(1, value + d)); onChange(next); onCommit(next); } }}
        onPointerDown={(e) => { if (disabled) return; e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
        onPointerMove={(e) => { if (last.current !== null) pick(e); }}
        onPointerUp={() => { if (last.current !== null) onCommit(last.current); last.current = null; }} onPointerCancel={() => { last.current = null; }}
        className="relative max-h-[270px] w-[112px] flex-1 touch-none overflow-hidden rounded-[36px]" style={{ background: gradient ?? "rgba(0,0,0,0.28)", opacity: off ? 0.45 : 1 }}>
        {!gradient && <div className="absolute inset-x-0 bottom-0 bg-white" style={{ height: off ? 0 : `${value}%` }} />}
        {gradient && !off && <div className="absolute inset-x-4 h-[10px] rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.35)]" style={{ bottom: `calc(${value}% * 0.9 + 3%)` }} />}
        <Icon className={`absolute bottom-5 left-1/2 h-7 w-7 -translate-x-1/2 ${gradient ? "text-black/45" : off ? "text-white/60" : "text-[#E0A20C]"}`} strokeWidth={2} />
      </div>
      <span className="text-[14px] text-white/70">{label}</span>
    </div>
  );
}

export function SelectPill({ label, value, options, onChange, disabled }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <label data-control className="relative flex h-14 min-w-0 flex-1 items-center justify-between rounded-full bg-black/28 pl-5 pr-4">
      <span className="flex min-w-0 flex-col leading-tight"><span className="text-[12px] text-white/60">{label}</span><span className="truncate text-[16px] font-semibold">{options.find((o) => o.value === value)?.label ?? value}</span></span>
      <ChevronsUpDown className="h-[18px] w-[18px] shrink-0 text-white/80" />
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer text-[16px] text-black opacity-0">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
