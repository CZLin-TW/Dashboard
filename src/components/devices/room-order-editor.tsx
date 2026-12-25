"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { DetailSheet, Group } from "@/components/ui/sheet";
import { send } from "@/lib/api";

/** The household's room order, shared by the whole family. Up/down buttons rather than dragging:
 *  dragging inside a scrolling page is easy to set off by accident on a phone. */
export function RoomOrderEditor({ open, rooms, onSaved, onClose }: {
  open: boolean; rooms: string[]; onSaved: () => Promise<unknown>; onClose: () => void;
}) {
  const [edited, setEdited] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const order = edited ?? rooms;

  const close = () => { setEdited(null); setError(null); onClose(); };
  const move = (i: number, by: -1 | 1) => {
    const next = [...order];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setEdited(next);
  };
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await send("PUT", "rooms/order", { rooms: order });
      await onSaved();
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "儲存失敗，請稍後重試。");
    } finally {
      setSaving(false);
    }
  };

  const arrow = "grid h-11 w-11 place-items-center rounded-full text-cool disabled:opacity-25";
  return (
    <DetailSheet open={open} title="房間順序" onCancel={close} onSave={save} saveDisabled={saving || edited === null}>
      <Group foot="全家共用同一個順序。">
        {order.map((room, i) => (
          <div key={room} className="flex min-h-[52px] items-center">
            <span className="min-w-0 flex-1 truncate text-[16px]">{room}</span>
            <button type="button" className={arrow} disabled={saving || i === 0} onClick={() => move(i, -1)} aria-label={`${room}往上`}>
              <ArrowUp className="h-5 w-5" />
            </button>
            <button type="button" className={arrow} disabled={saving || i === order.length - 1} onClick={() => move(i, 1)} aria-label={`${room}往下`}>
              <ArrowDown className="h-5 w-5" />
            </button>
          </div>
        ))}
      </Group>
      {error && <p role="alert" className="px-4 text-[13px] text-warm">{error}</p>}
    </DetailSheet>
  );
}
