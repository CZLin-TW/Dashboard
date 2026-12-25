"use client";

import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";

export const C = {
  blue: "#1F87F0", orange: "#F2871C", teal: "#14A89A", yellow: "#F2B416", red: "#E0453A", green: "#33AD59", gray: "#8B918C",
} as const;
export type Hue = keyof typeof C;

export interface Rect { left: number; top: number; width: number; height: number }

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
