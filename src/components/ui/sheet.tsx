"use client";

import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronRight, ChevronsUpDown, X } from "lucide-react";
import { C } from "./tile";

export const SPRING = { type: "spring", stiffness: 330, damping: 34, mass: 0.9 } as const;

export function SheetTitle({ title, sub, onClose }: { title: string; sub?: string; onClose: () => void }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0 pt-0.5"><p className="truncate text-[20px] font-bold leading-tight">{title}</p>{sub && <p className="mt-0.5 text-[14px] text-mute">{sub}</p>}</div>
      <button type="button" onClick={onClose} aria-label="關閉" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.3)]"><X className="h-5 w-5" strokeWidth={2.4} /></button>
    </div>
  );
}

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

/** iOS 設定列上的下拉選單：值在右邊，點整個值都會打開系統的選單。 */
export function SelectRow({ label, value, options, onChange, disabled }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean;
}) {
  // 目前的值不在選項裡（例如後端存了別的數字）時照樣列出來，不能讓畫面顯示成別的值。
  const listed = options.some((o) => o.value === value) ? options : [{ value, label: value || "—" }, ...options];
  return (
    <Row label={label}>
      <span className={`relative -my-2 flex min-w-0 items-center gap-1 py-2 text-[15px] text-cool ${disabled ? "opacity-40" : ""}`}>
        <span className="truncate">{listed.find((o) => o.value === value)?.label}</span>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-faint" />
        <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer text-[16px] text-black opacity-0">
          {listed.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </span>
    </Row>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} className="relative h-[31px] w-[56px] rounded-full transition-colors disabled:opacity-40" style={{ background: on ? C.green : "#CFCDC5" }}>
      <span className="absolute left-[3px] top-[3px] h-[25px] w-[31px] rounded-full bg-white shadow transition-transform" style={{ transform: on ? "translateX(19px)" : undefined }} />
    </button>
  );
}

/** 可以疊兩層，全部關掉才放開背景的捲動。 */
let openSheets = 0;

export function DetailSheet({ open, title, onCancel, onSave, saveDisabled, children }: { open: boolean; title: string; onCancel: () => void; onSave?: () => void;
  saveDisabled?: boolean; children: ReactNode }) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    document.addEventListener("keydown", key);
    openSheets++;
    document.documentElement.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", key); if (!--openSheets) document.documentElement.style.overflow = ""; };
  }, [open, onCancel]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/35 sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={(e) => { if (e.target === e.currentTarget) onCancel(); }} role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="h-[calc(100%-56px)] w-full overflow-y-auto rounded-t-[34px] bg-background px-5 pb-10 pt-5 sm:h-auto sm:max-h-[86vh] sm:w-[480px] sm:rounded-[34px]"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={reduce ? { duration: 0 } : SPRING}>
            <div className="mb-5 flex items-center justify-between">
              <button type="button" onClick={onCancel} aria-label="取消" className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-[0_2px_10px_-4px_rgba(0,0,0,0.3)]"><X className="h-5 w-5" strokeWidth={2.4} /></button>
              <p className="text-[17px] font-bold">{title}</p>
              {onSave ? <button type="button" onClick={onSave} disabled={saveDisabled} aria-label="儲存" className="grid h-11 w-11 place-items-center rounded-full text-white disabled:opacity-40" style={{ background: C.blue }}><Check className="h-5 w-5" strokeWidth={2.8} /></button> : <span className="h-11 w-11" />}
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
