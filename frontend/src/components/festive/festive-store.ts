"use client";

import { useSyncExternalStore } from "react";
import { activeFestival, FESTIVALS, isFestivalId, isOff, toggleOff, type Festival } from "@/lib/festivals";

// Festive themes: decoration shown around festivals, on this device only.
// Choices live in localStorage; `?festival=diwali` previews a festival (`?festival=none` ends it).
export const OFF_KEY = "ff-festive-off";
const GREETED_KEY = "ff-festive-greeted";
const PREVIEW_KEY = "ff-festival-preview";

const listeners = new Set<() => void>();
export const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const notify = () => listeners.forEach((cb) => cb());

export function readList(key: string): string[] {
  try {
    const v = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function writeList(key: string, list: string[]) {
  window.localStorage.setItem(key, JSON.stringify(list.slice(-20)));
  notify();
}

function previewId() {
  const param = new URLSearchParams(window.location.search).get("festival");
  if (param === "none") window.sessionStorage.removeItem(PREVIEW_KEY);
  else if (isFestivalId(param)) window.sessionStorage.setItem(PREVIEW_KEY, param);
  const stored = window.sessionStorage.getItem(PREVIEW_KEY);
  return isFestivalId(stored) ? stored : null;
}

// One string snapshot so useSyncExternalStore sees a stable value between changes.
function snapshot() {
  const preview = previewId();
  const found = preview ? { festival: FESTIVALS[preview], key: `${preview}-preview` } : activeFestival(new Date());
  if (!found) return "";
  const off = readList(OFF_KEY);
  return JSON.stringify({
    id: found.festival.id,
    key: found.key,
    on: !isOff(off, found.key),
    allOff: off.includes("all"),
    greeted: readList(GREETED_KEY).includes(found.key),
  });
}

type FestiveState = { festival: Festival; key: string; on: boolean; allOff: boolean; greeted: boolean };

/** The festival on today (or being previewed), with this device's choices. Null on the server and on ordinary days. */
export function useFestival(): FestiveState | null {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "");
  if (!raw) return null;
  const s = JSON.parse(raw) as Omit<FestiveState, "festival"> & { id: keyof typeof FESTIVALS };
  return { ...s, festival: FESTIVALS[s.id] };
}

const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (cb: () => void) => {
  const mq = window.matchMedia(reducedMotionQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
export const useReducedMotion = () => useSyncExternalStore(subscribeMotion, () => window.matchMedia(reducedMotionQuery).matches, () => true);

export const festiveStore = {
  /** Turn this festival's decorations off or back on. */
  toggle(key: string) {
    writeList(OFF_KEY, toggleOff(readList(OFF_KEY), key));
  },
  /** Every festival, now and later. */
  setAll(on: boolean) {
    const off = readList(OFF_KEY).filter((k) => k !== "all");
    writeList(OFF_KEY, on ? off : [...off, "all"]);
  },
  dismissGreeting(key: string) {
    writeList(GREETED_KEY, [...readList(GREETED_KEY), key]);
  },
};

/** Today's festival for code outside React (the success burst). Null when off or on ordinary days. */
export function currentFestival(): Festival | null {
  const raw = snapshot();
  if (!raw) return null;
  const s = JSON.parse(raw) as { id: keyof typeof FESTIVALS; on: boolean };
  return s.on ? FESTIVALS[s.id] : null;
}
