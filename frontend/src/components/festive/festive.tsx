"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { PartyPopper, Snowflake, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { activeFestival, FESTIVALS, isFestivalId, isOff, toggleOff, type Effect, type Festival } from "@/lib/festivals";
import { cn } from "@/lib/utils";

// Festive themes: decoration shown around festivals, on this device only.
// Choices live in localStorage; `?festival=diwali` previews a festival (`?festival=none` ends it).
const OFF_KEY = "ff-festive-off";
const GREETED_KEY = "ff-festive-greeted";
const PREVIEW_KEY = "ff-festival-preview";

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const notify = () => listeners.forEach((cb) => cb());

function readList(key: string): string[] {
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
const useReducedMotion = () => useSyncExternalStore(subscribeMotion, () => window.matchMedia(reducedMotionQuery).matches, () => true);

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

const ICON = { snow: Snowflake, confetti: PartyPopper, embers: Sparkles, colours: Sparkles, stars: Sparkles } satisfies Record<Effect, unknown>;

/** Header button: switch today's decorations on or off. */
export function FestiveToggle() {
  const fest = useFestival();
  const toast = useToast();
  if (!fest || fest.allOff) return null;
  const { festival, key, on } = fest;
  const Icon = ICON[festival.effect];
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `Turn off ${festival.thing}` : `Turn on ${festival.thing}`}
      title={on ? `Turn off ${festival.thing}` : `Turn on ${festival.thing}`}
      onClick={() => {
        festiveStore.toggle(key);
        toast({
          title: on ? `${festival.name} ${festival.thing} off` : `${festival.name} ${festival.thing} on`,
          description: on ? "Tap the same button to bring it back. Profile has a switch for all festivals." : festival.greeting,
        });
      }}
      className={cn(
        "relative grid size-10 place-items-center rounded-full transition hover:bg-ink/10",
        on ? "text-accent-text" : "text-ink/45",
      )}
    >
      <Icon className={cn("size-5", on && festival.effect === "snow" && "festive-spin")} aria-hidden />
      {!on && <span className="absolute h-0.5 w-6 rotate-45 rounded-full bg-current" aria-hidden />}
    </button>
  );
}

/** A dismissible greeting at the top of the page, once per festival. */
export function FestiveGreeting() {
  const fest = useFestival();
  if (!fest || !fest.on || fest.greeted) return null;
  const { festival, key } = fest;
  return (
    <div className="festive-pop relative mb-6 flex items-center gap-4 overflow-hidden rounded-3xl border border-ink/10 bg-surface/80 p-4 pr-12 shadow-lg backdrop-blur sm:p-5 sm:pr-14" role="status">
      <FestiveBadge id={festival.id} />
      <div className="min-w-0">
        <p className="font-display text-lg font-semibold sm:text-xl">{festival.greeting}</p>
        <p className="text-sm text-muted-foreground">{festival.message}</p>
      </div>
      <Button variant="ghost" size="icon" aria-label="Close greeting" className="absolute top-2 right-2" onClick={() => festiveStore.dismissGreeting(key)}>
        <X className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

/** Profile switch for every festival. */
export function FestiveSettings() {
  const fest = useFestival();
  const allOff = useSyncExternalStore(subscribe, () => readList(OFF_KEY).includes("all"), () => false);
  return (
    <div className="mt-5 flex items-center justify-between gap-4 rounded-2xl bg-ink/[0.04] p-3">
      <div>
        <p className="text-sm font-medium">Festive themes</p>
        <p className="text-xs text-muted-foreground">
          Snow at Christmas, diya sparks at Diwali, colours at Holi.{fest && !allOff ? ` ${fest.festival.name} is on now.` : ""}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={!allOff}
        aria-label="Festive themes"
        onClick={() => festiveStore.setAll(allOff)}
        className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", allOff ? "bg-ink/20" : "bg-primary")}
      >
        <span className={cn("absolute top-1 left-1 size-5 rounded-full bg-paper shadow transition-transform", !allOff && "translate-x-5")} />
      </button>
    </div>
  );
}

/** Fairy lights hanging under the header. */
export function FestiveLights() {
  const fest = useFestival();
  if (!fest?.on) return null;
  const colours = fest.festival.lights;
  const bulbs = 24;
  // A gently drooping wire in a 1000 × 40 box, with bulbs along it.
  const y = (x: number) => 6 + 14 * Math.sin((x / 1000) * Math.PI * 4) ** 2;
  const wire = Array.from({ length: 101 }, (_, i) => `${i === 0 ? "M" : "L"}${i * 10} ${y(i * 10).toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 1000 40" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-6 top-full h-6 w-[calc(100%-3rem)] overflow-visible sm:inset-x-10 sm:w-[calc(100%-5rem)]" aria-hidden>
      <path d={wire} fill="none" stroke="currentColor" strokeOpacity={0.25} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      {Array.from({ length: bulbs }, (_, i) => {
        const x = ((i + 0.5) / bulbs) * 1000;
        const colour = colours[i % colours.length];
        return (
          <ellipse
            key={i}
            cx={x}
            cy={y(x) + 6}
            rx={5}
            ry={6}
            fill={colour}
            className="festive-bulb"
            style={{ animationDelay: `${(i % 5) * 0.4}s`, filter: `drop-shadow(0 0 4px ${colour})` }}
          />
        );
      })}
    </svg>
  );
}

/** A small hat or mark on the logo during the festival. */
export function LogoTopper() {
  const fest = useFestival();
  if (!fest?.on || fest.festival.id !== "christmas") return null;
  return (
    <svg viewBox="0 0 40 32" className="festive-hat pointer-events-none absolute -top-3.5 -left-1.5 w-8 -rotate-[18deg]" aria-hidden>
      <path d="M4 24 C 10 6, 26 0, 34 10 C 30 12, 28 16, 30 22 Z" fill="#dc2626" />
      <rect x="1" y="21" width="32" height="8" rx="4" fill="#f8fafc" />
      <circle cx="34" cy="10" r="4.5" fill="#f8fafc" />
    </svg>
  );
}

function FestiveBadge({ id }: { id: Festival["id"] }) {
  const common = "festive-wiggle size-12 shrink-0 sm:size-14";
  if (id === "christmas")
    return (
      // A little snowman.
      <svg viewBox="0 0 48 56" className={common} aria-hidden>
        <circle cx="24" cy="38" r="14" fill="#f8fafc" />
        <circle cx="24" cy="18" r="10" fill="#f8fafc" />
        <path d="M14 26 h20 v4 h-20z" fill="#dc2626" />
        <path d="M30 28 l6 8 h-4z" fill="#dc2626" />
        <path d="M15 10 h18 v-8 h-18z M12 10 h24 v3 h-24z" fill="#1f2937" />
        <circle cx="20" cy="17" r="1.4" fill="#1f2937" />
        <circle cx="28" cy="17" r="1.4" fill="#1f2937" />
        <path d="M24 20 l7 2 l-7 1z" fill="#f97316" />
        <circle cx="24" cy="35" r="1.4" fill="#1f2937" />
        <circle cx="24" cy="41" r="1.4" fill="#1f2937" />
      </svg>
    );
  if (id === "diwali")
    return (
      // A diya with its flame.
      <svg viewBox="0 0 48 48" className={common} aria-hidden>
        <path d="M24 8 C 30 16, 29 22, 24 24 C 19 22, 18 16, 24 8Z" fill="#fbbf24" className="festive-flame" />
        <path d="M6 28 h36 C 40 38, 32 42, 24 42 C 16 42, 8 38, 6 28Z" fill="#c2410c" />
        <path d="M6 28 h36" stroke="#fdba74" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  if (id === "eid")
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden>
        <path d="M30 8 A 16 16 0 1 0 30 40 A 13 13 0 1 1 30 8Z" fill="#fde68a" />
        <path d="M36 18 l1.5 3.5 l3.5 .5 l-2.6 2.4 l.7 3.6 l-3.1 -1.8 l-3.1 1.8 l.7 -3.6 l-2.6 -2.4 l3.5 -.5z" fill="#fde68a" />
      </svg>
    );
  const colours = FESTIVALS[id].lights;
  return (
    // A burst of colour for Holi, New Year and national days.
    <svg viewBox="0 0 48 48" className={common} aria-hidden>
      {colours.map((c, i) => {
        const a = (i / colours.length) * Math.PI * 2;
        return <circle key={c + i} cx={24 + Math.cos(a) * 12} cy={24 + Math.sin(a) * 12} r={7} fill={c} fillOpacity={0.9} />;
      })}
      <circle cx="24" cy="24" r="6" fill="#f8fafc" />
    </svg>
  );
}

type Particle = { x: number; y: number; r: number; vx: number; vy: number; phase: number; spin: number; colour: string; life: number };

/** Falling snow, confetti, colours or rising sparks over the page. Off for reduced motion and when hidden. */
export function FestiveLayer() {
  const fest = useFestival();
  const reduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const effect = fest?.on && !reduced ? fest.festival.effect : null;
  const colours = fest?.festival.lights;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!effect || !canvas || !ctx || !colours) return;
    const palette = colours;
    let w = 0;
    let h = 0;
    let particles: Particle[] = [];
    let frame = 0;
    let last = performance.now();

    const pick = () => palette[Math.floor(Math.random() * palette.length)];
    const spawn = (anywhere: boolean): Particle => {
      const base = { x: Math.random() * w, phase: Math.random() * Math.PI * 2, spin: (Math.random() - 0.5) * 0.2, colour: pick(), life: Math.random() };
      switch (effect) {
        case "snow":
          return { ...base, y: anywhere ? Math.random() * h : -10, r: 1 + Math.random() ** 2 * 3.2, vx: 0, vy: 0.35 + Math.random() * 0.6, colour: "#ffffff" };
        case "confetti":
          return { ...base, y: anywhere ? Math.random() * h : -10, r: 3 + Math.random() * 3, vx: (Math.random() - 0.5) * 0.6, vy: 0.9 + Math.random() * 1.1 };
        case "embers":
          return { ...base, y: anywhere ? Math.random() * h : h + 10, r: 1 + Math.random() * 2.2, vx: (Math.random() - 0.5) * 0.3, vy: -(0.3 + Math.random() * 0.6) };
        case "colours":
          return { ...base, y: anywhere ? Math.random() * h : -20, r: 2 + Math.random() * 5, vx: (Math.random() - 0.5) * 0.5, vy: 0.3 + Math.random() * 0.5 };
        case "stars":
          return { ...base, y: Math.random() * h, r: 0.8 + Math.random() * 1.8, vx: 0, vy: 0.04 + Math.random() * 0.08, colour: Math.random() < 0.7 ? "#fde68a" : "#ffffff" };
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Fewer pieces on phones; light enough not to get in the way of reading.
      const count = Math.round(Math.min(effect === "stars" ? 60 : 90, Math.max(24, (w * h) / 16000)));
      particles = Array.from({ length: count }, () => spawn(true));
    };

    const draw = (p: Particle, t: number) => {
      switch (effect) {
        case "snow": {
          ctx.globalAlpha = 0.45 + p.r / 8;
          ctx.fillStyle = p.colour;
          if (p.r > 3) {
            // The bigger ones are proper six-armed flakes.
            ctx.strokeStyle = p.colour;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let i = 0; i < 6; i++) {
              const a = p.phase + (i * Math.PI) / 3;
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(p.x + Math.cos(a) * p.r * 1.6, p.y + Math.sin(a) * p.r * 1.6);
            }
            ctx.stroke();
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
          break;
        }
        case "confetti": {
          ctx.globalAlpha = 0.85;
          ctx.fillStyle = p.colour;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.phase);
          ctx.scale(Math.cos(t / 300 + p.phase), 1);
          ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25);
          ctx.restore();
          break;
        }
        case "embers": {
          ctx.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(t / 400 + p.phase));
          ctx.fillStyle = p.colour;
          ctx.shadowColor = p.colour;
          ctx.shadowBlur = 8;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          break;
        }
        case "colours": {
          ctx.globalAlpha = 0.5;
          ctx.fillStyle = p.colour;
          ctx.shadowColor = p.colour;
          ctx.shadowBlur = p.r * 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          break;
        }
        case "stars": {
          const twinkle = Math.abs(Math.sin(t / 700 + p.phase));
          ctx.globalAlpha = 0.2 + 0.7 * twinkle;
          ctx.strokeStyle = p.colour;
          ctx.lineWidth = 1;
          const s = p.r * (1.5 + twinkle * 1.5);
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y);
          ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s);
          ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
          break;
        }
      }
    };

    const tick = (t: number) => {
      // Frame-rate independent: one step is a 60 fps frame; long gaps (a background tab) are capped.
      const step = Math.min((t - last) / 16.7, 3);
      last = t;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += p.spin * 0.1 * step;
        const sway = effect === "snow" || effect === "colours" ? Math.sin(t / 1200 + p.phase) * 0.4 : 0;
        p.x += (p.vx + sway) * step;
        p.y += p.vy * step;
        if (p.y > h + 20 || p.y < -30 || p.x < -30 || p.x > w + 30) particles[i] = spawn(false);
        draw(particles[i], t);
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      cancelAnimationFrame(frame);
      if (!document.hidden) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    resize();
    frame = requestAnimationFrame(tick);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      ctx.clearRect(0, 0, w, h);
    };
  }, [effect, colours]);

  if (!effect) return null;
  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-30 h-full w-full" aria-hidden data-festive={effect} />;
}
