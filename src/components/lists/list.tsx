"use client";

import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Info, type LucideIcon } from "lucide-react";
import { C } from "@/components/ui/tile";

/** 送出一個變更：失敗顯示後端的話，成敗都重讀一次（結果不明時看得到實際狀態，不自動重送）。 */
export function useAction(refetch: () => void | Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const running = useRef(false);
  const run = useCallback(async (action: () => Promise<unknown>, after?: () => void) => {
    if (running.current) return;
    running.current = true; setBusy(true); setError("");
    try { await action(); await refetch(); after?.(); }
    catch (e) { setError(e instanceof Error ? e.message : "操作失敗，請稍後重試。"); void refetch(); }
    finally { running.current = false; setBusy(false); }
  }, [refetch]);
  return { busy, error, run, clearError: useCallback(() => setError(""), []) };
}

/** 點圓圈：先打勾變淡，等重讀完才從清單拿掉。可以連著點好幾個，各自送出。 */
export function useFinish(refetch: () => void | Promise<void>, onError: (message: string) => void) {
  const [leaving, setLeaving] = useState<ReadonlySet<number>>(new Set());
  const finish = useCallback(async (id: number, title: string, action: () => Promise<unknown>) => {
    setLeaving((v) => new Set(v).add(id));
    try { await Promise.all([action(), new Promise((r) => setTimeout(r, 550))]); }
    catch (e) { onError(`${title}：${e instanceof Error ? e.message : "操作失敗，請稍後重試。"}`); }
    await refetch();
    setLeaving((v) => { const next = new Set(v); next.delete(id); return next; });
  }, [refetch, onError]);
  return { leaving, finish };
}

export function ListTile({ label, sub, count, late, active, icon: Icon, from, to, onClick }: { label: string; sub?: string; count: number | null; late: string | null; active: boolean; icon: LucideIcon; from: string; to: string; onClick: () => void }) {
  return (
    <button type="button" role="tab" onClick={onClick} aria-selected={active}
      className="relative flex min-h-[104px] flex-col justify-between rounded-[26px] p-4 text-left transition-colors duration-200"
      style={active ? { background: `linear-gradient(160deg, ${from}, ${to})`, color: "#fff", boxShadow: `0 10px 22px -12px ${to}` } : { background: "#fff", color: "var(--color-foreground)" }}>
      <span className="flex items-start justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-full text-white" style={{ background: active ? "rgba(255,255,255,0.25)" : to }}><Icon className="h-5 w-5" strokeWidth={2.2} /></span>
        <span className="num text-[32px] font-bold leading-none">{count ?? "–"}</span>
      </span>
      <span className="flex items-end justify-between gap-2">
        <span className="min-w-0"><span className="block text-[17px] font-bold">{label}</span>{sub && <span className="block truncate text-[13px] opacity-80">{sub}</span>}</span>
        {late && <span className="num shrink-0 rounded-full px-2 py-0.5 text-[12px] font-bold" style={active ? { background: "#fff", color: C.red } : { background: C.red, color: "#fff" }}>{late}</span>}
      </span>
    </button>
  );
}

export function ListBox({ children }: { children: ReactNode }) {
  return <div className="overflow-hidden rounded-[26px] bg-white [&>ul:last-child>li:last-child>*]:border-b-0 shadow-[0_6px_18px_-14px_rgba(40,45,40,0.35)]">{children}</div>;
}

export function ListError({ children }: { children: string }) {
  return children ? <p role="alert" className="mb-3 px-1 text-[15px]" style={{ color: C.red }}>{children}</p> : null;
}

/** 清單上的一行：圓圈是完成（用完），點其他地方開詳細頁。 */
export function ItemRow({ title, circle, accent, leaving, onCircle, onOpen, line, late, right }: { title: string; circle: string; accent: string; leaving: boolean; onCircle: () => void; onOpen?: () => void; line: ReactNode; late: boolean; right: ReactNode }) {
  const body = <>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[17px] leading-snug">{title}</span>
      <span className="mt-0.5 flex items-center gap-1.5 text-[14px]" style={{ color: late ? C.red : "var(--color-mute)" }}>{line}</span>
    </span>
    {right}
  </>;
  const shape = "flex min-h-[64px] min-w-0 flex-1 items-center gap-3 border-b border-line/70 py-2.5 pr-4 text-left";
  return (
    <li className="flex items-stretch pl-4 transition-opacity duration-300" style={{ opacity: leaving ? 0.45 : 1 }}>
      <button type="button" onClick={onCircle} disabled={leaving} aria-label={circle} className="flex shrink-0 items-center pr-3">
        <span className="grid h-[26px] w-[26px] place-items-center rounded-full border-2" style={leaving ? { background: accent, borderColor: accent, color: "#fff" } : { borderColor: "#BFC4BB" }}>
          {leaving && <Check className="h-4 w-4" strokeWidth={3} />}
        </span>
      </button>
      {onOpen ? <button type="button" onClick={onOpen} disabled={leaving} className={shape}>{body}</button> : <div className={shape}>{body}</div>}
    </li>
  );
}

/** 清單最上面直接打字的那一行。Enter 存了接著下一行；空白時 Enter 或點別處就收起來，打了字會留著。 */
export function AddRow({ accent, placeholder, maxLength, input, value, busy, onChange, onSubmit, onClose, onDetail, children }: { accent: string; placeholder: string; maxLength: number; input: RefObject<HTMLInputElement | null>; value: string; busy: boolean;
  onChange: (v: string) => void; onSubmit: () => void; onClose: () => void; onDetail: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const blank = !value.trim();
  useEffect(() => {
    if (!blank) return;
    const outside = (e: PointerEvent) => {
      const at = e.target as Element;
      if (!box.current?.contains(at) && !at.closest("[data-add]")) onClose();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [blank, onClose]);
  return (
    <div ref={box} className="border-b border-line/70 px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="h-[26px] w-[26px] shrink-0 rounded-full border-2 border-dashed border-line-strong" />
        <input ref={input} autoFocus value={value} maxLength={maxLength} enterKeyHint="done" aria-busy={busy} onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.nativeEvent.isComposing || e.keyCode === 229) return; if (e.key === "Enter") { if (blank) onClose(); else onSubmit(); } if (e.key === "Escape") onClose(); }}
          placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 bg-transparent text-[17px] placeholder:text-faint" style={{ caretColor: accent, outline: "none", opacity: busy ? 0.5 : 1 }} />
        <button type="button" aria-label="詳細設定" onClick={onDetail} className="-m-2 grid h-11 w-11 place-items-center" style={{ color: accent }}><Info className="h-6 w-6" /></button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 pl-[38px]">{children}</div>
    </div>
  );
}

/** 最近七天完成（用完）的，可以改回來。 */
export function Recent({ label, items, accent, busy, onBack }: { label: string; items: { id: number; title: string }[]; accent: string; busy: boolean; onBack: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between px-4 py-4 text-[15px] text-mute">
        <span>{label} <span className="num">{items.length}</span></span><ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && items.map((item) => (
        <div key={item.id} className="flex items-center gap-3 border-t border-line/70 py-1.5 pl-4 pr-2 text-[16px] text-mute">
          <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-white" style={{ background: "#B9BDB6" }}><Check className="h-4 w-4" strokeWidth={3} /></span>
          <span className="min-w-0 flex-1 truncate line-through">{item.title}</span>
          <button type="button" disabled={busy} className="h-11 shrink-0 px-2 font-semibold disabled:opacity-40" style={{ color: accent }} onClick={() => onBack(item.id)}>改回來</button>
        </div>
      ))}
    </>
  );
}

export function Empty({ children }: { children: string }) {
  return <p className="px-4 py-8 text-center text-[15px] text-mute">{children}</p>;
}
