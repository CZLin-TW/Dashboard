"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { LayoutGrid, ListTodo, Plus, UserRound } from "lucide-react";
import { DevicesMock } from "./devices";
import { ListsMock } from "./lists";
import { C } from "./ui";

type Page = "devices" | "lists";
const PAGES = [{ id: "devices", label: "裝置", icon: LayoutGrid }, { id: "lists", label: "清單", icon: ListTodo }] as const;

export default function MockPage() {
  const [page, setPage] = useState<Page>("devices");
  const [menu, setMenu] = useState(false);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState<"todo" | "food">("todo");
  return (
    <div data-mock>
      {/* 蓋掉現行的導覽列與測試模式橫條，只看新版 */}
      <style>{`body > aside, body > nav, body > header, main ~ nav { display: none !important } main { padding: 0 !important; overflow: visible !important }`}</style>
      <Nav page={page} onPick={(p) => { setPage(p); setMenu(false); window.scrollTo(0, 0); }} />
      <div className="mx-auto max-w-[1080px] px-4 pb-36 pt-6 sm:px-8 sm:pb-20 sm:pt-24">
        <header data-page-title className={`relative mb-6 flex items-center justify-between ${page === "lists" ? "mx-auto max-w-[720px]" : ""}`}>
          <h1 className="text-[34px] font-bold leading-tight tracking-tight">{page === "devices" ? "裝置" : "清單"}</h1>
          <div className="flex gap-2.5">
            {page === "lists" && <button type="button" aria-label="新增" onClick={() => setAdding(true)} className="grid h-11 w-11 place-items-center rounded-full text-white" style={{ background: tab === "todo" ? C.blue : C.orange }}><Plus className="h-6 w-6" strokeWidth={2.4} /></button>}
            <button type="button" aria-label="帳號" aria-expanded={menu} onClick={() => setMenu(!menu)} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-[0_2px_10px_-5px_rgba(0,0,0,0.35)]"><UserRound className="h-5 w-5" strokeWidth={2.2} /></button>
          </div>
          {menu && (
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="absolute right-0 top-14 z-40 w-56 origin-top-right divide-y divide-line/70 rounded-[24px] bg-white px-4 py-1 text-[16px] shadow-[0_20px_50px_-15px_rgba(0,0,0,0.4)]">
              <p className="py-3 font-semibold">測試成員</p>
              {page === "devices" && <button type="button" className="block w-full py-3 text-left">房間順序</button>}
              <button type="button" className="block w-full py-3 text-left">登出</button>
              <p className="num py-3 text-[13px] text-mute">v1.92.0</p>
            </motion.div>
          )}
        </header>
        {page === "devices" ? <DevicesMock /> : <ListsMock tab={tab} setTab={setTab} adding={adding} setAdding={setAdding} />}
      </div>
    </div>
  );
}

function Nav({ page, onPick }: { page: Page; onPick: (p: Page) => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center sm:bottom-auto sm:top-5">
      <div role="navigation" aria-label="主選單" className="mock-nav pointer-events-auto flex rounded-full border border-white/70 p-1 shadow-[0_12px_32px_-12px_rgba(30,35,32,0.45)]"
        style={{ background: "rgba(255,255,255,0.72)", backdropFilter: "blur(22px) saturate(1.6)", WebkitBackdropFilter: "blur(22px) saturate(1.6)" }}>
        {PAGES.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" data-nav={id} onClick={() => onPick(id)} aria-current={page === id ? "page" : undefined}
            className="relative flex w-[104px] flex-col items-center gap-0.5 rounded-full py-2 text-[12px] font-semibold sm:w-auto sm:flex-row sm:gap-2 sm:px-6 sm:py-2.5 sm:text-[15px]" style={{ color: page === id ? C.blue : "#5F6965" }}>
            {page === id && <motion.span layoutId="mock-nav" className="absolute inset-0 rounded-full bg-black/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
            <Icon className="relative h-6 w-6 sm:h-5 sm:w-5" strokeWidth={2.1} /><span className="relative">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
