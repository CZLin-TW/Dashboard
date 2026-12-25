"use client";
// 試樣專用：Apple 家庭／提醒事項風格的模擬畫面。只有假資料，不接任何 API；正式版做好後整個資料夾刪掉。

import { createContext, useCallback, useContext, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import { ChevronRight, ChevronsUpDown, Settings, X, Check, type LucideIcon } from "lucide-react";

export const C = {
  blue: "#1F87F0", orange: "#F2871C", teal: "#14A89A", yellow: "#F2B416", red: "#E0453A", green: "#33AD59", gray: "#8B918C",
} as const;
export type Hue = keyof typeof C;

export interface Rect { left: number; top: number; width: number; height: number }

const SPRING = { type: "spring", stiffness: 330, damping: 34, mass: 0.9 } as const;

// ───────────── 方塊 ─────────────

export interface TileInfo {
  icon: LucideIcon; hue: Hue; on: boolean; title: string; value?: string; text?: string; note?: string; alert?: boolean;
}

export function TileFace({ icon: Icon, hue, on, title, value, text, note, alert }: TileInfo) {
  return (
    <span className="flex w-full min-w-0 items-center gap-3 px-3 py-2.5">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full"
        style={alert ? { background: C.red, color: "#fff" } : on ? { background: C[hue], color: "#fff" } : { background: "#D6D3CA", color: "#777D78" }}>
        <Icon className="h-[21px] w-[21px]" strokeWidth={2} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate text-[15px] font-semibold leading-tight ${on ? "text-foreground" : "text-[#4C5450]"}`}>{title}</span>
        <span className="mt-0.5 truncate text-[13px] leading-snug text-mute">
          {value && <span className={`num font-semibold ${on ? "text-foreground" : ""}`}>{value}</span>}{value && text ? " " : ""}{text}
        </span>
        {note && <span className={`truncate text-[12px] leading-snug ${alert ? "font-semibold" : "text-mute"}`} style={alert ? { color: C.red } : undefined}>{note}</span>}
      </span>
    </span>
  );
}

const TILE_ON = "#FFFFFF";
const TILE_OFF = "#E7E4DC";

export function Tile({ info, id, onOpen, hidden }: { info: TileInfo; id: string; onOpen?: (id: string, rect: Rect) => void; hidden?: boolean }) {
  return (
    <motion.button type="button" data-tile={id} whileTap={{ scale: 0.96 }}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); onOpen?.(id, { left: r.left, top: r.top, width: r.width, height: r.height }); }}
      className={`flex min-h-[72px] w-full min-w-0 items-center rounded-[22px] text-left ${info.on ? "shadow-[0_6px_18px_-10px_rgba(40,45,40,0.35)]" : ""}`}
      style={{ background: info.on ? TILE_ON : TILE_OFF, visibility: hidden ? "hidden" : undefined }}>
      <TileFace {...info} />
    </motion.button>
  );
}

// ───────────── 方塊放大成的面板 ─────────────

function useViewport() {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const update = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return size;
}

export interface OpenPanel { id: string; from: Rect; face: TileInfo; body: ReactNode; settings?: (close: () => void) => ReactNode; tint: string }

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
  const width = phone ? w : 460;
  const height = phone ? h : Math.min(740, h - 64);
  const to = { left: (w - width) / 2, top: (h - height) / 2, width, height, borderRadius: phone ? 0 : 40 };
  const from = { ...panel.from, borderRadius: 22 };
  const move = reduce ? { duration: 0 } : SPRING;

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { if (settings) setSettings(false); else onClose(); } };
    document.addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); document.documentElement.style.overflow = ""; };
  }, [settings, onClose]);

  // 點到不是控制項的地方就關掉（面板內外都算）。
  const blank = (e: React.MouseEvent) => { if (!(e.target as HTMLElement).closest("[data-control]")) onClose(); };

  return (
    <div className="fixed inset-0 z-[60]" style={{ pointerEvents: present ? undefined : "none" }} onClick={blank} role="dialog" aria-modal="true" aria-label={panel.face.title}>
      <motion.div className="absolute inset-0" style={{ background: "rgba(38,42,44,0.42)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.28 }} />
      <motion.div data-panel className="absolute overflow-hidden text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)]"
        initial={{ ...from, backgroundColor: "rgba(255,255,255,1)" }}
        animate={{ ...to, backgroundColor: "rgba(62,68,72,0.86)" }}
        exit={{ ...from, backgroundColor: panel.face.on ? "rgba(255,255,255,1)" : "rgba(231,228,220,1)" }}
        transition={{ ...move, backgroundColor: { duration: 0.24 } }}>
        <motion.div className="absolute inset-0" style={{ background: panel.tint }}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} />
        <motion.div className="absolute left-0 top-0 flex items-center text-left" style={{ width: panel.from.width, height: panel.from.height }}
          initial={{ opacity: 1 }} animate={{ opacity: 0 }} exit={{ opacity: 1 }} transition={{ duration: 0.16 }}>
          <TileFace {...panel.face} />
        </motion.div>
        <motion.div className="absolute flex flex-col items-center px-6"
          style={{ width, height, left: "50%", marginLeft: -width / 2, top: 0, paddingTop: phone ? 72 : 36, paddingBottom: phone ? 44 : 28 }}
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
            <SettingsLayer phone={phone} onClose={() => setSettings(false)}>
              <SheetTitle title={panel.face.title} sub={[panel.face.value, panel.face.text].filter(Boolean).join(" ")} onClose={() => setSettings(false)} />
              {panel.settings(() => setSettings(false))}
            </SettingsLayer>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

/** 收合途中不擋點擊，才能馬上再點空白處關掉面板。 */
function SettingsLayer({ phone, onClose, children }: { phone: boolean; onClose: () => void; children: ReactNode }) {
  const present = useIsPresent();
  const reduce = useReducedMotion();
  return (
    <motion.div data-control className="absolute inset-0 z-10 bg-black/30" style={{ pointerEvents: present ? undefined : "none" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className={`absolute inset-x-0 bottom-0 overflow-y-auto rounded-t-[34px] bg-background px-5 pb-10 pt-5 text-foreground ${phone ? "top-14" : "top-8"}`}
        initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={reduce ? { duration: 0 } : SPRING}>{children}</motion.div>
    </motion.div>
  );
}

function SheetTitle({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0 pt-0.5"><p className="truncate text-[20px] font-bold leading-tight">{title}</p>{sub && <p className="mt-0.5 text-[14px] text-mute">{sub}</p>}</div>
      <button type="button" onClick={onClose} aria-label="關閉" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.3)]"><X className="h-5 w-5" strokeWidth={2.4} /></button>
    </div>
  );
}

export function PanelTitle({ title, sub }: { title: string; sub?: string }) {
  return <div className="text-center"><p className="text-[26px] font-bold leading-tight">{title}</p><p className="mt-1 min-h-[24px] text-[17px] text-white/70">{sub}</p></div>;
}

/** 主面板上的一行排程；點了進齒輪頁。 */
export function ScheduleLine({ children }: { children: ReactNode }) {
  const open = useContext(OpenSettings);
  return <button type="button" data-control data-schedule onClick={open} className="flex items-center gap-1 rounded-full px-4 py-2 text-[15px] text-white/80">{children}<ChevronRight className="h-4 w-4" /></button>;
}

// ───────────── 溫度環 ─────────────

const START = 135, SWEEP = 270;
const polar = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [150 + r * Math.cos(a), 150 + r * Math.sin(a)]; };
function arc(r: number, a: number, b: number) {
  const [x1, y1] = polar(r, a), [x2, y2] = polar(r, b);
  return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`;
}

export function Ring({ min, max, step = 1, value, current, color, off, label, center, sub, onChange }: { min: number; max: number; step?: number; value: number;
  current?: number; color: string; off?: boolean; label: string; center: string; sub?: string; onChange: (v: number) => void }) {
  const ref = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const at = (v: number) => START + (SWEEP * (v - min)) / (max - min);
  const pick = (e: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    const deg = (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
    let rel = (deg - START + 720) % 360;
    if (rel > SWEEP) rel = rel > SWEEP + 45 ? 0 : SWEEP;
    onChange(Math.round((min + (rel / SWEEP) * (max - min)) / step) * step);
  };
  const [kx, ky] = polar(122, at(value));
  return (
    <div data-control className="relative aspect-square w-full max-w-[310px]">
      <svg ref={ref} viewBox="0 0 300 300" className="h-full w-full touch-none select-none rounded-full" style={{ outline: "none" }} role="slider" tabIndex={off ? -1 : 0} aria-label={label}
        aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
        onKeyDown={(e) => { const d = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[e.key]; if (d && !off) { e.preventDefault(); onChange(Math.min(max, Math.max(min, value + d))); } }}
        onPointerDown={(e) => {
          if (off) return;
          // 只有碰到環本身才調整；中間的數字點了沒有反應。
          const b = e.currentTarget.getBoundingClientRect();
          if (Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) < b.width * 0.3) return;
          dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); pick(e);
        }}
        onPointerUp={() => { dragging.current = false; }} onPointerCancel={() => { dragging.current = false; }}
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

// ───────────── 直立滑桿 ─────────────

export function VSlider({ value, onChange, label, text, icon: Icon, gradient, off }: { value: number; onChange: (v: number) => void; label: string; text: string;
  icon: LucideIcon; gradient?: string; off?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const pick = (e: PointerEvent) => { const b = ref.current!.getBoundingClientRect(); onChange(Math.round(Math.min(100, Math.max(1, (1 - (e.clientY - b.top) / b.height) * 100)))); };
  return (
    <div data-control className="flex flex-col items-center gap-3">
      <span className="num text-[17px] font-semibold">{text}</span>
      <div ref={ref} role="slider" tabIndex={0} aria-label={label} aria-valuemin={1} aria-valuemax={100} aria-valuenow={value} aria-orientation="vertical"
        onKeyDown={(e) => { const d = { ArrowUp: 5, ArrowDown: -5 }[e.key]; if (d) { e.preventDefault(); onChange(Math.min(100, Math.max(1, value + d))); } }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }} onPointerMove={(e) => { if (e.buttons) pick(e); }}
        className="relative h-[270px] w-[112px] touch-none overflow-hidden rounded-[36px]" style={{ background: gradient ?? "rgba(0,0,0,0.28)", opacity: off ? 0.45 : 1 }}>
        {!gradient && <div className="absolute inset-x-0 bottom-0 bg-white" style={{ height: off ? 0 : `${value}%` }} />}
        {gradient && !off && <div className="absolute inset-x-4 h-[10px] rounded-full bg-white shadow-[0_1px_6px_rgba(0,0,0,0.35)]" style={{ bottom: `calc(${value}% * 0.9 + 3%)` }} />}
        <Icon className={`absolute bottom-5 left-1/2 h-7 w-7 -translate-x-1/2 ${gradient ? "text-black/45" : off ? "text-white/60" : "text-[#E0A20C]"}`} strokeWidth={2} />
      </div>
      <span className="text-[14px] text-white/70">{label}</span>
    </div>
  );
}

// ───────────── 膠囊選單（用系統自己的選單） ─────────────

export function SelectPill({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label data-control className="relative flex h-14 min-w-0 flex-1 items-center justify-between rounded-full bg-black/28 pl-5 pr-4">
      <span className="flex min-w-0 flex-col leading-tight"><span className="text-[12px] text-white/60">{label}</span><span className="truncate text-[16px] font-semibold">{value}</span></span>
      <ChevronsUpDown className="h-[18px] w-[18px] shrink-0 text-white/80" />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer text-[16px] text-black opacity-0">
        {options.map((o) => <option key={o}>{o}</option>)}
      </select>
    </label>
  );
}

// ───────────── 白色圓角分組 ─────────────

export function Group({ title, children, foot }: { title?: string; children: ReactNode; foot?: string }) {
  return (
    <section className="mb-6">
      {title && <h3 className="mb-2 px-4 text-[14px] font-semibold text-mute">{title}</h3>}
      <div className="divide-y divide-line/70 overflow-hidden rounded-[24px] bg-white [&>*]:mx-4">{children}</div>
      {foot && <p className="mt-2 px-4 text-[13px] text-mute">{foot}</p>}
    </section>
  );
}

export function Row({ label, value, tone, chevron, children, onClick }: { label: string; value?: string; tone?: "action" | "danger"; chevron?: boolean; children?: ReactNode; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className="flex min-h-[52px] items-center justify-between gap-3 py-2.5 text-left text-[16px]" style={onClick ? { width: "calc(100% - 2rem)" } : undefined}>
      <span className="min-w-0 truncate" style={tone === "action" ? { color: C.blue } : tone === "danger" ? { color: C.red } : undefined}>{label}</span>
      <span className="flex shrink-0 items-center gap-1 text-mute">{value && <span className="num">{value}</span>}{children}{chevron && <ChevronRight className="h-4 w-4 opacity-60" />}</span>
    </Tag>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className="relative h-[31px] w-[56px] rounded-full transition-colors" style={{ background: on ? C.green : "#CFCDC5" }}>
      <span className="absolute left-[3px] top-[3px] h-[25px] w-[31px] rounded-full bg-white shadow transition-transform" style={{ transform: on ? "translateX(19px)" : undefined }} />
    </button>
  );
}

// ───────────── 詳細頁（✕ 取消、✓ 儲存） ─────────────

export function DetailSheet({ open, title, onCancel, onSave, children }: { open: boolean; title: string; onCancel: () => void; onSave: () => void; children: ReactNode }) {
  const reduce = useReducedMotion();
  const cancel = useCallback(() => onCancel(), [onCancel]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") cancel(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open, cancel]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/35 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) cancel(); }} role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="h-[calc(100%-56px)] w-full overflow-y-auto rounded-t-[34px] bg-background px-5 pb-10 pt-5 sm:h-auto sm:max-h-[86vh] sm:w-[480px] sm:rounded-[34px]"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={reduce ? { duration: 0 } : SPRING}>
            <div className="mb-5 flex items-center justify-between">
              <button type="button" onClick={cancel} aria-label="取消" className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.3)]"><X className="h-5 w-5" strokeWidth={2.4} /></button>
              <p className="text-[17px] font-bold">{title}</p>
              <button type="button" onClick={onSave} aria-label="儲存" className="grid h-11 w-11 place-items-center rounded-full text-white" style={{ background: C.blue }}><Check className="h-5 w-5" strokeWidth={2.8} /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
