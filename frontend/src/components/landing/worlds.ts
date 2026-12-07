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
  { id: "top", label: "FitForge", bg: ["#1a0605", "#050202"], accent: "#ff2d1f", metal: "#d9d4d2", glow: "#ff3b24" },
  { id: "members", label: "Members", bg: ["#2a0a03", "#090302"], accent: "#ff5a1f", metal: "#e8c9b5", glow: "#ff7a2e" },
  { id: "trainers", label: "Trainers", bg: ["#0b1218", "#030507"], accent: "#c9d6e3", metal: "#9fb3c4", glow: "#7fb4ff" },
  { id: "owners", label: "Gym owners", bg: ["#1d1405", "#070502"], accent: "#ffb703", metal: "#e9d39a", glow: "#ffc93c" },
  { id: "muscles", label: "Muscle Intelligence", bg: ["#1f0508", "#060203"], accent: "#e2382b", metal: "#d99a3a", glow: "#ff4d6d" },
  { id: "start", label: "Start", bg: ["#240504", "#050202"], accent: "#ff2d1f", metal: "#f2f2f2", glow: "#ff2d1f" },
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
