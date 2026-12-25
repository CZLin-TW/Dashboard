"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, ListTodo } from "lucide-react";
import { C } from "@/components/ui/tile";

const PAGES = [
  { href: "/devices", label: "裝置", icon: LayoutGrid },
  { href: "/lists", label: "清單", icon: ListTodo },
] as const;

/** 手機在底部中間、電腦在最上面中間，同一顆膠囊。兩頁都預先載好（prefetch），點了不必等伺服器。 */
export function Nav() {
  const pathname = usePathname();
  const current = PAGES.findIndex(({ href }) => pathname.startsWith(href));
  return (
    <div className="nav-dock pointer-events-none fixed inset-x-0 z-50 flex justify-center">
      <nav aria-label="主選單" className="glass pointer-events-auto relative grid grid-cols-2 rounded-full border border-white/70 p-1 shadow-[0_12px_32px_-12px_rgba(30,35,32,0.45)]">
        {/* 兩格一樣寬，底色只左右平移。不要用 motion 的 layoutId：它用整頁座標算，捲動後換頁會從畫面下方飛上來。 */}
        {current >= 0 && <span aria-hidden className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-black/[0.07] transition-transform duration-300 ease-out motion-reduce:transition-none" style={{ transform: `translateX(${current * 100}%)` }} />}
        {PAGES.map(({ href, label, icon: Icon }, i) => {
          const active = i === current;
          return (
            <Link key={href} href={href} prefetch aria-current={active ? "page" : undefined} style={{ color: active ? C.blue : "#5F6965" }}
              className="relative flex w-[104px] flex-col items-center gap-0.5 rounded-full py-2 text-[12px] font-semibold sm:w-auto sm:flex-row sm:gap-2 sm:px-6 sm:py-2.5 sm:text-[15px]">
              <Icon className="relative h-6 w-6 sm:h-5 sm:w-5" strokeWidth={2.1} /><span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
