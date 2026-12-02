"use client";

import { useEffect, useRef } from "react";
import { HB } from "@/lib/api";

/**
 * Refetch a page when its kind of data changed in HomeButler (another family member, LINE, a Google or
 * Notion sync, a background job). HomeButler keeps a number per kind that every change moves
 * (`/v2/revisions`, a few numbers); one shared check for the whole tab asks for them every 15 seconds
 * while the tab is visible and right away when it comes back, and tells each page whose kinds moved.
 * The page then refetches as it always does. Swapping this check for a push later changes nothing here.
 */
export type RevisionKind = "todos" | "food" | "schedules" | "devices" | "lighting";
type Snapshot = Partial<Record<RevisionKind, number>>;

const EVERY_MS = 15_000;
const subscribers = new Set<(changed: Set<RevisionKind>) => void>();
let last: Snapshot | null = null;
let timer: number | undefined;
let asking = false;

async function check() {
  if (document.visibilityState !== "visible" || asking) return;
  asking = true;
  try {
    const response = await fetch(HB("revisions"), { cache: "no-store" });
    if (!response.ok) return;
    const now = (await response.json()) as Snapshot;
    if (last) {
      const changed = new Set((Object.keys(now) as RevisionKind[]).filter((kind) => now[kind] !== last![kind]));
      if (changed.size) subscribers.forEach((notify) => notify(changed));
    }
    last = now;
  } catch {
    // Offline or signed out: the pages show that on their own; try again next time.
  } finally {
    asking = false;
  }
}

function onVisible() {
  if (document.visibilityState === "visible") void check();
}

function start() {
  if (timer !== undefined) return;
  timer = window.setInterval(check, EVERY_MS);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onVisible);
  void check();
}

function stop() {
  window.clearInterval(timer);
  timer = undefined;
  last = null;
  document.removeEventListener("visibilitychange", onVisible);
  window.removeEventListener("focus", onVisible);
}

export function useRevisions(kinds: RevisionKind[], refresh: () => unknown) {
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; }, [refresh]);
  const key = [...kinds].sort().join(",");
  useEffect(() => {
    const wanted = new Set(key.split(",") as RevisionKind[]);
    const notify = (changed: Set<RevisionKind>) => {
      if ([...changed].some((kind) => wanted.has(kind))) void latest.current();
    };
    subscribers.add(notify);
    start();
    return () => {
      subscribers.delete(notify);
      if (!subscribers.size) stop();
    };
  }, [key]);
}
