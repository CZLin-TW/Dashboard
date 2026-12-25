// The devices page's data, shaped for the cards and charts. HomeButler sends one page (DevicesPage)
// and the history separately (History); this turns them into one list of devices and the chart series.

import type { Ac, Computer, Dehumidifier, DevicesPage, History, Ir } from "./api";
import { DAY_MS, type SensorHistoryRaw } from "./sensor";
import type { AcSegment } from "./ac";
import type { DehumOnSegment } from "./dehumidifier";
import type { ComputerHistoryRaw, ComputerPC } from "./computer";
import type { HaAutomationLog } from "./home-assistant";

export type DeviceKind = "ac" | "ir" | "dehumidifier";

export type UiDevice =
  | { kind: "ac"; name: string; location: string; ac: Ac }
  | { kind: "ir"; name: string; location: string; ir: Ir }
  | { kind: "dehumidifier"; name: string; location: string; dehumidifier: Dehumidifier };

/** Devices without a room are listed under this, after every room. */
export const NO_ROOM = "其他";

/** Sorts by the household's room order (the page's `rooms`); the order within a room is kept. */
export function byRoom<T extends { location: string }>(page: DevicesPage | null, items: T[]): T[] {
  const order = new Map((page?.rooms ?? []).map((room, i) => [room, i]));
  const rank = (location: string) => order.get(location) ?? (location ? order.size : order.size + 1);
  return items.map((item, i) => ({ item, i })).sort((a, b) => rank(a.item.location) - rank(b.item.location) || a.i - b.i).map((x) => x.item);
}

export function devicesOf(page: DevicesPage | null): UiDevice[] {
  if (!page) return [];
  return byRoom(page, [
    ...page.acs.map((ac) => ({ kind: "ac" as const, name: ac.name, location: ac.location, ac })),
    ...(page.dehumidifiers ?? []).map((d) => ({ kind: "dehumidifier" as const, name: d.name, location: d.location, dehumidifier: d })),
    ...page.irs.map((ir) => ({ kind: "ir" as const, name: ir.name, location: ir.location, ir })),
  ]);
}

/** Devices grouped by room, rooms in the household's order, devices without a room last. */
export function roomGroups(devices: UiDevice[]): [string, UiDevice[]][] {
  const groups = new Map<string, UiDevice[]>();
  for (const d of devices) {
    const room = d.location || NO_ROOM;
    groups.set(room, [...(groups.get(room) ?? []), d]);
  }
  return [...groups];
}

const seconds = (iso: string) => Date.parse(iso) / 1000;

export function sensorHistory(history: History | null, name: string): SensorHistoryRaw[] {
  return (history?.sensors[name] ?? []).map((p) => ({ t: seconds(p.t), temp: p.temperature, humidity: p.humidity, co2: p.co2 }));
}

export function areaHistory(history: History | null, area: string): SensorHistoryRaw[] {
  return (history?.areas[area] ?? []).map((p) => ({ t: seconds(p.t), temp: p.temperature, humidity: p.humidity, co2: p.co2 }));
}

export interface OccupancySpan { from: number; to: number; occupied: boolean | null }

/** The 24 hours up to `end` as spans without holes; before the first record nothing is known. */
export function occupancySpans(history: History | null, area: string, end: number): OccupancySpan[] {
  const changes = history?.occupancy?.[area] ?? [];
  if (changes.length === 0) return [];
  const start = end - DAY_MS;
  const spans: OccupancySpan[] = [];
  let current: OccupancySpan = { from: start, to: end, occupied: null };
  for (const change of changes) {
    const t = Math.min(Math.max(Date.parse(change.t), start), end);
    if (change.occupied === current.occupied) continue;
    if (t > current.from) spans.push({ ...current, to: t });
    current = { from: t, to: end, occupied: change.occupied };
  }
  if (current.to > current.from) spans.push(current);
  return spans;
}

/** On-periods of every AC in this location, for a sensor chart's background. */
export function acSegments(history: History | null, page: DevicesPage | null, location: string): AcSegment[] {
  if (!history || !page || !location) return [];
  const out: AcSegment[] = [];
  for (const ac of page.acs.filter((a) => a.location === location)) {
    let current: AcSegment | null = null;
    for (const p of history.acs[ac.name] ?? []) {
      const t = Date.parse(p.t);
      if (p.power === "on") {
        if (!current) current = { startT: t, endT: t, mode: p.mode };
        else { current.endT = t; if (p.mode) current.mode = p.mode; }
      } else if (current) { out.push(current); current = null; }
    }
    if (current) out.push(current);
  }
  return out;
}

export function dehumidifierSegments(history: History | null, name: string): DehumOnSegment[] {
  const out: DehumOnSegment[] = [];
  let current: DehumOnSegment | null = null;
  for (const p of history?.dehumidifiers[name] ?? []) {
    const t = Date.parse(p.t);
    if (p.power === "on") {
      if (!current) current = { startT: t, endT: t };
      else current.endT = t;
    } else if (current) { out.push(current); current = null; }
  }
  if (current) out.push(current);
  return out;
}

export function dehumidifierSegmentsAt(history: History | null, page: DevicesPage | null, location: string): DehumOnSegment[] {
  if (!location) return [];
  return (page?.dehumidifiers ?? []).filter((d) => d.location === location).flatMap((d) => dehumidifierSegments(history, d.name));
}

/** A computer as the card expects it: its latest report, and its history. */
export function computerOf(computer: Computer, history: History | null): ComputerPC {
  const points = (history?.computers[String(computer.id)] ?? []).map((p): ComputerHistoryRaw => ({
    t: seconds(String(p.t)), cpu_pct: p.cpu_pct as number | null, ram_pct: p.ram_pct as number | null, gpu_pct: p.gpu_pct as number | null,
    cpu_temp_c: p.cpu_temp as number | null, gpu_temp_c: p.gpu_temp as number | null,
    smc_temperature: p.soc_temp == null ? null : { tcmb_c: p.soc_temp as number, tcmz_c: null },
    memory_pressure: p.mem_pressure_pct == null && p.mem_pressure_level == null ? null
      : { level: (p.mem_pressure_level ?? null) as "normal" | "warning" | "critical" | null, pct: p.mem_pressure_pct as number | null },
    system_power_w: p.power_w as number | null,
  }));
  return {
    ip: computer.ip, hostname: computer.hostname, cpu_model: computer.cpu_model, gpu_model: computer.gpu_model,
    current: computer.current as unknown as ComputerPC["current"], history: points,
    last_heartbeat_at: computer.last_heartbeat_at ? seconds(computer.last_heartbeat_at) : 0, online: computer.online,
  };
}

/** null while the page is not read yet, or when the rules belong to another household. */
export function automationsOf(page: DevicesPage | null): HaAutomationLog | null {
  if (!page?.automations) return null;
  return { configured: true, ...page.automations } as unknown as HaAutomationLog;
}

/** A value from an Ac's label (冷氣) back to the option value (cool) the command takes. */
export function optionValue(options: { value: string; label: string }[], label: string | null): string {
  return options.find((o) => o.label === label || o.value === label)?.value ?? "";
}
