"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, UserRound } from "lucide-react";
import { QueryStatus } from "@/components/ui/query-status";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { useUser } from "@/hooks/use-user";
import { HB, type Households } from "@/lib/api";
import { clearQueryCache } from "@/lib/query-store";

const NONE: Households = { current: 0, households: [] };

/** 每一頁共用的頁框：大字標題，右邊是這頁的按鈕、戶別、帳號。 */
export function PageFrame({ title, actions, menu, narrow, children }: { title: string; actions?: ReactNode;
  /** 帳號選單裡這一頁才有的項目。 */ menu?: { label: string; onSelect: () => void }[]; narrow?: boolean; children: ReactNode }) {
  const { currentUser } = useUser();
  const remote = currentUser?.role === "remote";
  return (
    <div className={`mx-auto w-full px-4 pt-6 sm:px-8 ${narrow ? "max-w-[784px]" : "max-w-[1080px]"} ${remote ? "pb-10" : "pb-36 sm:pb-20 sm:pt-24"}`}>
      <header className="mb-6 flex items-center justify-between gap-3">
        <h1 className="shrink-0 text-[34px] font-bold leading-tight tracking-tight">{title}</h1>
        <div className="flex min-w-0 items-center gap-2.5">
          {actions}
          <HouseholdSwitch remote={remote} />
          <AccountMenu items={menu ?? []} />
        </div>
      </header>
      <QueryStatus />
      {children}
    </div>
  );
}

const BUTTON = "h-11 rounded-full bg-white shadow-[0_2px_10px_-5px_rgba(0,0,0,0.35)]";

/** 只有一戶時整顆不出現；遙控器只看得到戶名，不能選（伺服器也擋）。 */
function HouseholdSwitch({ remote }: { remote: boolean }) {
  const { currentUser } = useUser();
  const { data } = useCachedFetch<Households>(HB("households"), NONE, !!currentUser);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (data.households.length < 2) return null;
  const name = data.households.find((h) => h.id === data.current)?.name ?? "";
  if (remote) return <span className="truncate px-1 text-[15px] font-semibold text-mute">{name}</span>;

  const choose = async (id: number) => {
    if (id === data.current || busy) return;
    setBusy(true); setFailed(false);
    try {
      const response = await fetch("/api/household", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error();
      // 每一份快取都是上一戶的內容，整頁重來最不會混到。
      clearQueryCache();
      window.location.reload();
    } catch { setBusy(false); setFailed(true); }
  };
  return (
    <Popover label="戶別" trigger={<><span className="truncate">{busy ? "切換中…" : failed ? "切換失敗" : name}</span><ChevronDown className="h-4 w-4 shrink-0 opacity-60" /></>}
      className={`${BUTTON} flex min-w-0 max-w-[132px] items-center gap-1 pl-4 pr-3 text-[15px] font-semibold`}>
      {(close) => data.households.map((home) => (
        <button key={home.id} type="button" role="menuitemradio" aria-checked={home.id === data.current} onClick={() => { close(); void choose(home.id); }}
          className="flex w-full items-center justify-between gap-3 py-3 text-left">
          <span className="truncate">{home.name}</span>{home.id === data.current && <Check className="h-5 w-5 shrink-0" strokeWidth={2.4} />}
        </button>
      ))}
    </Popover>
  );
}

function AccountMenu({ items }: { items: { label: string; onSelect: () => void }[] }) {
  const { currentUser, logout } = useUser();
  if (!currentUser) return null;
  return (
    <Popover label="帳號" className={`${BUTTON} grid w-11 shrink-0 place-items-center overflow-hidden`}
      trigger={currentUser.picture
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={currentUser.picture} alt="" className="h-11 w-11 object-cover" />
        : <UserRound className="h-5 w-5" strokeWidth={2.2} />}>
      {(close) => <>
        <p className="truncate py-3 font-semibold">{currentUser.name}</p>
        {items.map((item) => <button key={item.label} type="button" role="menuitem" onClick={() => { close(); item.onSelect(); }} className="block w-full py-3 text-left">{item.label}</button>)}
        <button type="button" role="menuitem" onClick={logout} className="block w-full py-3 text-left">登出</button>
        <p className="num py-3 text-[13px] text-mute">v{process.env.APP_VERSION}</p>
      </>}
    </Popover>
  );
}

function Popover({ label, trigger, className, children }: { label: string; trigger: ReactNode; className: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: globalThis.PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={root} className="relative min-w-0">
      <button type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className={className}>{trigger}</button>
      <AnimatePresence>
        {open && (
          <motion.div role="menu" aria-label={label} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.12 } }}
            className="absolute right-0 top-14 z-40 w-56 origin-top-right divide-y divide-line/70 rounded-[24px] bg-white px-4 py-1 text-[16px] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.4)]">
            {children(() => setOpen(false))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
