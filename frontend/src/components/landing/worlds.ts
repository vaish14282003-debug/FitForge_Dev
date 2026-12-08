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
  { id: "top", label: "FitForge", bg: ["#e4ead9", "#f5f1e8"], accent: "#2d4a37", metal: "#cfc6b4", glow: "#93a873" },
  { id: "members", label: "Members", bg: ["#f1e0ca", "#f7f1e6"], accent: "#b8724f", metal: "#dcc9b0", glow: "#d9a27a" },
  { id: "trainers", label: "Trainers", bg: ["#dde7d6", "#f2f3ea"], accent: "#4f6e3f", metal: "#bcc5b2", glow: "#8fae86" },
  { id: "owners", label: "Gym owners", bg: ["#efe2c4", "#f6f1e4"], accent: "#a98336", metal: "#e2d1a4", glow: "#d6b261" },
  { id: "muscles", label: "Muscle Intelligence", bg: ["#f0dbd1", "#f7efe9"], accent: "#a5533f", metal: "#dcbca8", glow: "#d38a73" },
  { id: "start", label: "Start", bg: ["#dbe4d1", "#f5f1e8"], accent: "#2d4a37", metal: "#d3cbbb", glow: "#93a873" },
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
