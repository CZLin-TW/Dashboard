"use client";

import { Power } from "lucide-react";
import type { Schedule } from "@/lib/api";
import { isAttention, scheduleText } from "@/lib/schedule";

/** Backdrop of the device panels: cool above, warm below, so white controls read on both ends. */
export const TINT =
  "linear-gradient(170deg, rgba(70,104,132,0.55) 0%, rgba(88,96,98,0.25) 48%, rgba(132,104,74,0.45) 100%)";

/** What to tell the person when a command did not come back confirmed. Nothing is ever sent again by itself. */
export function failureText(error: unknown): string {
  if ((error as { status?: number } | null)?.status === 504) {
    return "指令結果未確認，請先查看設備；系統不會自動重送。";
  }
  return error instanceof Error && error.message ? error.message : "送出失敗，請稍後重試。";
}

export function PowerButton({ on, onClick, disabled, label = "電源" }: {
  on: boolean; onClick: () => void; disabled?: boolean; label?: string;
}) {
  return (
    <button
      type="button"
      data-control
      aria-label={label}
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-[60px] w-[60px] shrink-0 place-items-center rounded-full transition disabled:opacity-40 ${
        on ? "bg-white text-[#22282B]" : "bg-black/28 text-white"
      }`}
    >
      <Power className="h-7 w-7" strokeWidth={2.2} />
    </button>
  );
}

/** One or two lines on the dark panel: why it cannot be controlled, or what went wrong. */
export function Notice({ children }: { children: React.ReactNode }) {
  if (!children) return null;
  return <p role="status" className="max-w-[320px] text-center text-[14px] leading-snug text-white/85">{children}</p>;
}

/** The next schedule in a few words, for the tile and the panel. Within a day only the time is shown. */
export function scheduleNote(schedules: Schedule[], now = Date.now()): { text: string; alert: boolean } | null {
  if (schedules.some(isAttention)) return { text: "排程待確認", alert: true };
  const next = schedules[0];
  if (!next) return null;
  const [date = "", time = ""] = next.due_local.split(" ");
  const [, month, day] = date.split("-").map(Number);
  const soon = Date.parse(next.due_at) - now < 86_400_000;
  const what = next.source === "auto_off" ? "自動關閉" : scheduleText(next.params);
  return { text: `${soon ? "" : `${month}/${day} `}${time.slice(0, 5)} ${what}`, alert: false };
}
