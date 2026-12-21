// Festive themes: which festival (if any) is on around a date, and the member's choice to turn them off.
// Everything here is decoration; it never changes data or layout.

export type FestivalId = "christmas" | "newyear" | "diwali" | "holi" | "eid" | "india";
export type Effect = "snow" | "confetti" | "embers" | "colours" | "stars";

export type Festival = {
  id: FestivalId;
  name: string;
  greeting: string;
  message: string;
  /** One line for the public landing page. */
  landing: string;
  effect: Effect;
  /** Fairy-light colours strung under the header. */
  lights: string[];
  /** Label for the on/off button, e.g. "snowfall". */
  thing: string;
};

export const FESTIVALS: Record<FestivalId, Festival> = {
  christmas: {
    id: "christmas",
    name: "Christmas",
    greeting: "Merry Christmas!",
    message: "Keep your streak warm this week. Even a short session counts.",
    landing: "Start the new year stronger. Join this week.",
    effect: "snow",
    lights: ["#ef4444", "#22c55e", "#facc15", "#38bdf8"],
    thing: "snowfall",
  },
  newyear: {
    id: "newyear",
    name: "New Year",
    greeting: "Happy New Year!",
    message: "New year, new personal bests. Set a goal on your profile.",
    landing: "New year, new personal bests. Start today.",
    effect: "confetti",
    lights: ["#facc15", "#e5e7eb", "#d4f04a", "#f472b6"],
    thing: "confetti",
  },
  diwali: {
    id: "diwali",
    name: "Diwali",
    greeting: "Happy Diwali!",
    message: "Enjoy the sweets. A brisk walk after dinner helps too.",
    landing: "Light up your training this festive season.",
    effect: "embers",
    lights: ["#f59e0b", "#fbbf24", "#fb923c", "#fde68a"],
    thing: "diya sparks",
  },
  holi: {
    id: "holi",
    name: "Holi",
    greeting: "Happy Holi!",
    message: "Play safe, stay hydrated, and rinse those colours off before the gym.",
    landing: "Bring some colour to your training.",
    effect: "colours",
    lights: ["#ec4899", "#22d3ee", "#facc15", "#a3e635", "#a78bfa"],
    thing: "colours",
  },
  eid: {
    id: "eid",
    name: "Eid",
    greeting: "Eid Mubarak!",
    message: "Wishing you a joyful Eid. Ease back into training after the fast.",
    landing: "Ease back into training with a plan that fits.",
    effect: "stars",
    lights: ["#fde68a", "#34d399", "#e5e7eb"],
    thing: "starlight",
  },
  india: {
    id: "india",
    name: "India celebrates",
    greeting: "Jai Hind!",
    message: "Celebrate with a strong session today.",
    landing: "Strong people, strong nation. Train today.",
    effect: "confetti",
    lights: ["#ff9933", "#ffffff", "#138808"],
    thing: "confetti",
  },
};

type Window = { id: FestivalId; from: string; to: string };

// Moving festivals, from published calendars. Eid depends on the moon sighting, so its window
// is a few days wide. Extend this table each year; past its last year those festivals simply
// don't appear.
const MOVING: Window[] = [
  { id: "eid", from: "2027-03-09", to: "2027-03-12" },
  { id: "holi", from: "2027-03-21", to: "2027-03-23" },
  { id: "diwali", from: "2027-10-26", to: "2027-10-31" },
  { id: "eid", from: "2028-02-26", to: "2028-02-29" },
  { id: "holi", from: "2028-03-10", to: "2028-03-12" },
  { id: "diwali", from: "2028-10-14", to: "2028-10-19" },
  { id: "eid", from: "2029-02-14", to: "2029-02-17" },
  { id: "holi", from: "2029-02-28", to: "2029-03-02" },
  { id: "diwali", from: "2029-11-02", to: "2029-11-07" },
  { id: "eid", from: "2030-02-04", to: "2030-02-07" },
  { id: "holi", from: "2030-03-19", to: "2030-03-21" },
  { id: "diwali", from: "2030-10-23", to: "2030-10-28" },
];

// Same dates every year, as month-day.
const FIXED: { id: FestivalId; from: string; to: string }[] = [
  { id: "india", from: "01-25", to: "01-26" }, // Republic Day
  { id: "india", from: "08-14", to: "08-15" }, // Independence Day
  { id: "christmas", from: "12-18", to: "12-26" },
  { id: "newyear", from: "12-30", to: "12-31" },
  { id: "newyear", from: "01-01", to: "01-02" },
];

const pad = (n: number) => String(n).padStart(2, "0");
/** The local calendar day, as YYYY-MM-DD. */
export const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The festival on around this date, or null. `key` names this year's occurrence, e.g. "christmas-2026". */
export function activeFestival(date: Date): { festival: Festival; key: string } | null {
  const day = dayKey(date);
  const md = day.slice(5);
  const moving = MOVING.find((w) => day >= w.from && day <= w.to);
  if (moving) return { festival: FESTIVALS[moving.id], key: `${moving.id}-${moving.from.slice(0, 4)}` };
  const fixed = FIXED.find((w) => md >= w.from && md <= w.to);
  if (!fixed) return null;
  // New Year on Jan 1–2 belongs to the celebration that began on Dec 30 of the year before.
  const year = fixed.id === "newyear" && md < "06-01" ? date.getFullYear() - 1 : date.getFullYear();
  return { festival: FESTIVALS[fixed.id], key: `${fixed.id}-${year}` };
}

export const isFestivalId = (v: string | null): v is FestivalId => !!v && v in FESTIVALS;

/**
 * Turned-off list: "all" switches every festival off; a festival key (e.g. "christmas-2026")
 * switches off just that occurrence, so next festival still shows.
 */
export function isOff(off: readonly string[], key: string) {
  return off.includes("all") || off.includes(key);
}

export function toggleOff(off: readonly string[], key: string): string[] {
  return off.includes(key) ? off.filter((k) => k !== key) : [...off, key];
}
