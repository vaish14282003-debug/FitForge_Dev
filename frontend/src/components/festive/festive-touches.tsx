"use client";

import { useEffect } from "react";
import { festiveBurst } from "./burst";
import { FestiveBadge } from "./festive-badge";
import { useFestival } from "./festive-store";
import { cn } from "@/lib/utils";

// Small festive touches for shared pieces of every page. Each renders nothing on ordinary days
// or when the member has turned festive themes off.

/** A little ornament at the end of a page title: a swinging bauble, a diya, a splash of colour… */
export function TitleOrnament() {
  const fest = useFestival();
  if (!fest?.on) return null;
  const id = fest.festival.id;
  const box = "ml-2 inline-block size-[0.8em] align-[0.05em]";

  if (id === "christmas")
    return (
      // A bauble on a ribbon, swinging from the top, with a sprig of holly.
      <svg viewBox="0 0 40 48" className={cn(box, "festive-swing")} aria-hidden>
        <path d="M20 0 v10" stroke="#dc2626" strokeWidth="2" />
        <rect x="16" y="9" width="8" height="5" rx="1.5" fill="#facc15" />
        <circle cx="20" cy="30" r="16" fill="#dc2626" />
        <path d="M6 28 q14 6 28 0" stroke="#fca5a5" strokeWidth="2" fill="none" opacity="0.8" />
        <ellipse cx="14" cy="23" rx="4" ry="2.5" fill="#fff" opacity="0.55" transform="rotate(-35 14 23)" />
        <path d="M24 9 q6 -6 12 -2 q-4 1 -6 5z" fill="#16a34a" />
        <circle cx="25" cy="8" r="2" fill="#ef4444" />
      </svg>
    );
  if (id === "diwali")
    return (
      <svg viewBox="0 0 48 48" className={box} aria-hidden>
        <path d="M24 6 C 30 15, 29 21, 24 23 C 19 21, 18 15, 24 6Z" fill="#fbbf24" className="festive-flame" />
        <path d="M24 13 C 26 17, 26 20, 24 21 C 22 20, 22 17, 24 13Z" fill="#fff7ed" className="festive-flame" />
        <path d="M5 27 h38 C 41 38, 33 42, 24 42 C 15 42, 7 38, 5 27Z" fill="#c2410c" />
        <path d="M5 27 h38" stroke="#fdba74" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  if (id === "eid")
    return (
      <svg viewBox="0 0 48 48" className={cn(box, "festive-bob")} aria-hidden>
        <path d="M30 6 A 18 18 0 1 0 30 42 A 14 14 0 1 1 30 6Z" fill="#fde68a" />
        <path d="M38 16 l1.5 3.5 l3.5 .5 l-2.6 2.4 l.7 3.6 l-3.1 -1.8 l-3.1 1.8 l.7 -3.6 l-2.6 -2.4 l3.5 -.5z" fill="#fde68a" className="festive-twinkle" />
      </svg>
    );
  if (id === "india")
    return (
      // A small tricolour, waving.
      <svg viewBox="0 0 48 40" className={box} aria-hidden>
        <path d="M6 2 v38" stroke="#d6d3d1" strokeWidth="2.5" strokeLinecap="round" />
        <g className="festive-wave">
          <path d="M7 4 h34 v9 h-34z" fill="#ff9933" />
          <path d="M7 13 h34 v9 h-34z" fill="#ffffff" />
          <path d="M7 22 h34 v9 h-34z" fill="#138808" />
          <circle cx="24" cy="17.5" r="3.2" fill="none" stroke="#000080" strokeWidth="1.2" />
        </g>
      </svg>
    );
  // Holi and New Year: a burst that pops and spins slowly.
  const colours = fest.festival.lights;
  return (
    <svg viewBox="0 0 48 48" className={cn(box, "festive-pulse")} aria-hidden>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const c = colours[i % colours.length];
        return id === "holi" ? (
          <circle key={i} cx={24 + Math.cos(a) * 14} cy={24 + Math.sin(a) * 14} r={i % 2 ? 5 : 7} fill={c} fillOpacity={0.9} />
        ) : (
          <path key={i} d={`M24 24 L${24 + Math.cos(a) * 22} ${24 + Math.sin(a) * 22}`} stroke={c} strokeWidth="3" strokeLinecap="round" />
        );
      })}
      <circle cx="24" cy="24" r={id === "holi" ? 7 : 4} fill={id === "holi" ? colours[0] : "#fde68a"} />
    </svg>
  );
}

/** Decoration along the top edge of a stat tile: a drift of snow at Christmas, a garland otherwise. */
export function CardTopper() {
  const fest = useFestival();
  if (!fest?.on) return null;
  const { id, lights } = fest.festival;

  if (id === "christmas")
    return (
      <svg viewBox="0 0 200 16" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-3.5 w-full" aria-hidden>
        <path
          d="M0 0 H200 V6 C190 9 184 5 176 8 C170 14 166 8 160 8 C148 11 140 5 128 8 C122 10 118 15 114 9 C104 5 96 10 86 8 C78 6 72 12 64 9 C58 14 54 9 48 8 C36 6 28 11 18 8 C10 6 6 10 0 7 Z"
          fill="#f8fafc"
          fillOpacity={0.92}
        />
      </svg>
    );

  // A toran-style garland: hanging beads (marigolds at Diwali) between little leaves.
  const beads = 14;
  const marigold = id === "diwali";
  return (
    <svg viewBox="0 0 280 22" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-4 w-full" aria-hidden>
      <path d={`M0 2 ${Array.from({ length: 4 }, (_, i) => `Q${35 + i * 70} 12 ${70 + i * 70} 2`).join(" ")}`} fill="none" stroke={marigold ? "#16a34a" : "currentColor"} strokeOpacity={marigold ? 0.9 : 0.25} strokeWidth="1.5" />
      {Array.from({ length: beads }, (_, i) => {
        const x = ((i + 0.5) / beads) * 280;
        const t = (x % 70) / 70;
        const y = 2 + 10 * 4 * t * (1 - t) * 0.9;
        const c = marigold ? (i % 2 ? "#f59e0b" : "#fb923c") : lights[i % lights.length];
        return <circle key={i} cx={x} cy={y + 3} r={marigold ? 4.2 : 3} fill={c} className={marigold ? undefined : "festive-bulb"} style={{ animationDelay: `${(i % 4) * 0.5}s` }} />;
      })}
    </svg>
  );
}

/** A little cap of snow on the active tab in the phone tab bar (Christmas). */
export function TabCap() {
  const fest = useFestival();
  if (!fest?.on || fest.festival.id !== "christmas") return null;
  return (
    <svg viewBox="0 0 60 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-2 -top-1 h-2.5" aria-hidden>
      <path d="M2 8 C 2 2, 10 1, 18 2 C 24 0, 34 0, 42 2 C 50 1, 58 2, 58 8 C 52 6, 48 10, 42 8 C 36 7, 32 10, 26 8 C 20 7, 14 10, 8 8 C 6 8, 4 9, 2 8Z" fill="#f8fafc" />
    </svg>
  );
}

/** The festival's mascot, peeking in beside an empty state's icon. */
export function EmptyStatePeek() {
  const fest = useFestival();
  if (!fest?.on) return null;
  return (
    <span className="festive-pop pointer-events-none absolute -top-4 -right-6" aria-hidden>
      <FestiveBadge id={fest.festival.id} className="size-9" />
    </span>
  );
}

/** A success toast's icon: the festival's mascot during a festival, otherwise the usual tick. */
export function FestiveToastIcon({ fallback }: { fallback: React.ReactNode }) {
  const fest = useFestival();
  if (!fest?.on) return <>{fallback}</>;
  return <FestiveBadge id={fest.festival.id} className="mt-0.5 size-6" />;
}

/** Bells jingle at Christmas and New Year. */
export function useJingle() {
  const fest = useFestival();
  return !!fest?.on && (fest.festival.id === "christmas" || fest.festival.id === "newyear");
}

/** A tiny burst of the festival's snow, confetti or sparks when a main (lime) button is tapped. */
export function FestiveTaps() {
  const fest = useFestival();
  const on = !!fest?.on;
  useEffect(() => {
    if (!on) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target.closest(".btn-primary, .hero-cta") : null;
      if (!target || (target as HTMLButtonElement).disabled) return;
      festiveBurst({ at: { x: e.clientX, y: e.clientY }, count: 14, spread: 0.45 });
    };
    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onDown);
  }, [on]);
  return null;
}
