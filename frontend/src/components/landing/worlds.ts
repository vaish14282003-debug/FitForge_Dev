// The landing page's "worlds": each full-screen scene has its own environment (backdrop, colour of
// the floating equipment and of the light ribbons). The active world follows scrolling/swiping.

export type World = {
  id: string;
  label: string;
  /** Backdrop gradient stops. */
  bg: [string, string];
  /** Glossy coloured parts of the equipment, the crystals and the light ribbons. */
  accent: string;
  /** Polished metal parts. */
  metal: string;
  /** Ribbon colour. */
  glow: string;
};

export const WORLDS: World[] = [
  { id: "top", label: "FitForge", bg: ["#18200f", "#0e100d"], accent: "#c8f135", metal: "#c9cec4", glow: "#c8f135" },
  { id: "members", label: "Members", bg: ["#10201b", "#0c0f0e"], accent: "#7fd1b9", metal: "#c7d3cf", glow: "#5fc7a8" },
  { id: "trainers", label: "Trainers", bg: ["#111a22", "#0b0d10"], accent: "#9cc2e6", metal: "#aebdca", glow: "#79a9da" },
  { id: "owners", label: "Gym owners", bg: ["#1f1b10", "#0f0e0b"], accent: "#e6c36b", metal: "#d8ccab", glow: "#d9b14f" },
  { id: "muscles", label: "Muscle Intelligence", bg: ["#22140f", "#100d0c"], accent: "#ee9a7a", metal: "#d6bfb4", glow: "#e2876a" },
  { id: "start", label: "Start", bg: ["#18200f", "#0e100d"], accent: "#c8f135", metal: "#d9ddd4", glow: "#c8f135" },
];

// Which world is on screen. A tiny store, read with useSyncExternalStore (backdrop, dots) or
// polled every frame (3D scene).
let active = 0;
const listeners = new Set<() => void>();
export const worldStore = {
  get: () => active,
  set(index: number) {
    if (index === active) return;
    active = index;
    listeners.forEach((l) => l());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
