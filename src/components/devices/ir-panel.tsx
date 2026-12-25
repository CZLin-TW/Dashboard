"use client";

import { useEffect, useRef, useState } from "react";
import { Fan } from "lucide-react";
import { PanelTitle, ScheduleLine } from "@/components/ui/panel";
import type { TileInfo } from "@/components/ui/tile";
import { failureText, Notice, scheduleNote } from "@/components/devices/control";
import { send, type DevicesPage, type Ir } from "@/lib/api";
import { schedulesFor } from "@/lib/schedule";

export function irTile(ir: Ir, page: DevicesPage): TileInfo {
  const note = scheduleNote(schedulesFor(page, ir.name));
  return { icon: Fan, hue: "gray", on: false, title: ir.name, text: "遙控器", note: note?.text, alert: note?.alert };
}

const FAILED_FOR = 4_000;

/** 紅外線是單向的：按鍵只說送出中或失敗，不宣稱設備真的動了。 */
export function IrPanel({ ir, page }: { ir: Ir; page: DevicesPage }) {
  const note = scheduleNote(schedulesFor(page, ir.name));
  const [tap, setTap] = useState<string | null>(null);
  const [failed, setFailed] = useState<{ button: string; message: string } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function press(button: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    clearTimeout(timer.current);
    setFailed(null);
    setTap(button);
    try {
      await send("POST", `devices/ir/${encodeURIComponent(ir.name)}`, { button });
    } catch (error) {
      setFailed({ button, message: failureText(error) });
      timer.current = setTimeout(() => setFailed(null), FAILED_FOR);
    } finally {
      setTap(null);
      inFlight.current = false;
    }
  }

  return (
    <>
      <PanelTitle title={ir.name} sub="遙控器" />
      <div className="mt-8 min-h-0 w-full flex-1 overflow-y-auto">
        <div className="grid min-h-full w-full grid-cols-2 content-center gap-4">
          {ir.buttons.map(({ label, available }) => (
            <button key={label} type="button" data-control disabled={!available || tap !== null} onClick={() => press(label)}
              className={`h-[92px] rounded-[28px] px-3 text-[18px] font-semibold transition active:bg-white active:text-[#22282B] ${
                tap === label ? "bg-[#F2B416] text-[#22282B]"
                  : failed?.button === label ? "bg-[#E0453A] text-white"
                    : `bg-black/28 text-white ${available ? "" : "opacity-40"}`
              }`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-4 flex min-h-[52px] flex-col items-center justify-center px-14">
        <Notice>{failed && `${failed.button}：${failed.message}`}</Notice>
        {note && <ScheduleLine>{note.text}</ScheduleLine>}
      </div>
    </>
  );
}
