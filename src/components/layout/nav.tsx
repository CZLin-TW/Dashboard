"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { LayoutGrid, ListTodo } from "lucide-react";
import { C } from "@/components/ui/tile";

const PAGES = [
  { href: "/devices", label: "裝置", icon: LayoutGrid },
  { href: "/lists", label: "清單", icon: ListTodo },
] as const;

/** 手機在底部中間、電腦在最上面中間，同一顆膠囊。兩頁都預先載好（prefetch），點了不必等伺服器。 */
export function Nav() {
  const pathname = usePathname();
  return (
    <div className="nav-dock pointer-events-none fixed inset-x-0 z-50 flex justify-center">
      <nav aria-label="主選單" className="glass pointer-events-auto flex rounded-full border border-white/70 p-1 shadow-[0_12px_32px_-12px_rgba(30,35,32,0.45)]">
        {PAGES.map(({ href, label, icon: Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link key={href} href={href} prefetch aria-current={active ? "page" : undefined} style={{ color: active ? C.blue : "#5F6965" }}
              className="relative flex w-[104px] flex-col items-center gap-0.5 rounded-full py-2 text-[12px] font-semibold sm:w-auto sm:flex-row sm:gap-2 sm:px-6 sm:py-2.5 sm:text-[15px]">
              {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-full bg-black/[0.07]" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              <Icon className="relative h-6 w-6 sm:h-5 sm:w-5" strokeWidth={2.1} /><span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
