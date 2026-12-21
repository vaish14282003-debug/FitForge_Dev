"use client";

import type { CSSProperties } from "react";
import { FestiveBadge } from "./festive";
import { useFestival } from "./festive-store";
import { cn } from "@/lib/utils";

// Festive dressing for the public landing page. Nothing renders on ordinary days or once the
// visitor turns festive themes off; every animation stops for "reduce motion" (globals.css).

/** A greeting chip above the hero headline. */
export function LandingFestiveChip() {
  const fest = useFestival();
  if (!fest?.on) return null;
  const { festival } = fest;
  return (
    <p className="festive-pop mb-4 flex w-fit items-center gap-2.5 rounded-full border border-ink/15 bg-paper/60 py-1.5 pr-4 pl-1.5 text-sm backdrop-blur" role="status">
      <FestiveBadge id={festival.id} className="size-8" />
      <span>
        <span className="font-bold">{festival.greeting}</span> <span className="text-ink/75">{festival.landing}</span>
      </span>
    </p>
  );
}

/** One line in the footer. */
export function LandingFestiveFooter() {
  const fest = useFestival();
  if (!fest?.on) return null;
  return (
    <p className="flex items-center gap-2 text-sm text-ink/70">
      <FestiveBadge id={fest.festival.id} className="size-6" />
      {fest.festival.greeting} From all of us at FitForge.
    </p>
  );
}

const delay = (s: number): CSSProperties => ({ animationDelay: `${s}s` });

/** The festival's scene in the hero: snowy ground, diyas, fireworks, colour clouds, lanterns or bunting. */
export function HeroFestiveScene() {
  const fest = useFestival();
  if (!fest?.on) return null;
  const id = fest.festival.id;
  const wrap = "pointer-events-none absolute inset-0 z-0 overflow-hidden";

  if (id === "christmas")
    return (
      <div className={wrap} aria-hidden>
        <svg viewBox="0 0 1440 140" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full sm:h-16">
          <path d="M0 70 C 160 30, 300 95, 480 60 S 820 20, 1000 62 S 1300 40, 1440 58 V140 H0Z" fill="#f8fafc" fillOpacity="0.14" />
          <path d="M0 95 C 200 60, 380 120, 620 88 S 1040 60, 1220 92 S 1380 80, 1440 86 V140 H0Z" fill="#f8fafc" fillOpacity="0.9" />
        </svg>
        {/* Pine trees with twinkling lights, and a snowman, standing on the snow. */}
        <div className="absolute bottom-3 left-1 flex items-end sm:bottom-5 sm:left-3">
          <Pine className="h-14 sm:h-24" />
          <Pine className="h-10 max-xl:hidden sm:h-16" />
        </div>
        <div className="absolute right-1 bottom-3 flex items-end gap-1 sm:right-3 sm:bottom-5">
          <Snowman className="festive-wiggle h-9 sm:h-16" />
          <Pine className="h-12 sm:h-24" />
        </div>
      </div>
    );

  if (id === "diwali")
    return (
      <div className={wrap} aria-hidden>
        <div className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-amber-500/15 to-transparent" />
        {/* Two rows of diyas at the very bottom, leaving the middle free for the scroll hint. */}
        {(["left-0 justify-start", "right-0 justify-end"] as const).map((side, s) => (
          <div key={side} className={cn("absolute bottom-1 flex w-[42%] gap-[4%] px-2 sm:px-4", side)}>
            {Array.from({ length: 4 }, (_, i) => (
              <Diya key={i} className={cn("h-8 sm:h-11", i > 1 && "max-sm:hidden")} flameDelay={((i + s) % 3) * 0.3} />
            ))}
          </div>
        ))}
      </div>
    );

  if (id === "newyear")
    return (
      <div className={wrap} aria-hidden>
        {[
          { left: "12%", top: "18%", size: 120, d: 0, c: "#facc15" },
          { left: "78%", top: "12%", size: 150, d: 0.9, c: "#f472b6" },
          { left: "55%", top: "30%", size: 90, d: 1.7, c: "#d4f04a" },
          { left: "30%", top: "8%", size: 100, d: 2.4, c: "#e5e7eb" },
          { left: "88%", top: "45%", size: 80, d: 3.1, c: "#38bdf8" },
        ].map((f, i) => (
          <svg key={i} viewBox="-50 -50 100 100" className="festive-firework absolute" style={{ left: f.left, top: f.top, width: f.size, height: f.size, ...delay(f.d) }}>
            {Array.from({ length: 14 }, (_, k) => {
              const a = (k / 14) * Math.PI * 2;
              return <line key={k} x1={Math.cos(a) * 14} y1={Math.sin(a) * 14} x2={Math.cos(a) * 46} y2={Math.sin(a) * 46} stroke={f.c} strokeWidth="3" strokeLinecap="round" />;
            })}
            <circle r="5" fill="#fff" />
          </svg>
        ))}
      </div>
    );

  if (id === "holi")
    return (
      <div className={wrap} aria-hidden>
        {[
          { c: "#ec4899", x: "-4%", s: "18rem", d: 0 },
          { c: "#22d3ee", x: "20%", s: "14rem", d: 1.2 },
          { c: "#facc15", x: "48%", s: "16rem", d: 0.6 },
          { c: "#a3e635", x: "70%", s: "13rem", d: 1.8 },
          { c: "#a78bfa", x: "86%", s: "17rem", d: 0.3 },
        ].map((p, i) => (
          <span key={i} className="festive-cloud absolute -bottom-24 rounded-full blur-3xl" style={{ left: p.x, width: p.s, height: p.s, background: p.c, ...delay(p.d) }} />
        ))}
      </div>
    );

  if (id === "eid")
    return (
      <div className={wrap} aria-hidden>
        {[
          { pos: "left-1 sm:left-3", h: "h-20 sm:h-32", d: 0, wide: false },
          { pos: "left-12 sm:left-14", h: "h-14 sm:h-20", d: 0.7, wide: true },
          { pos: "right-12 sm:right-14", h: "h-16 sm:h-24", d: 0.3, wide: true },
          { pos: "right-1 sm:right-3", h: "h-24 sm:h-36", d: 1, wide: false },
        ].map((l, i) => (
          <Lantern key={i} className={cn("festive-swing absolute top-16 sm:top-20", l.pos, l.h, l.wide && "hidden 2xl:block")} style={delay(l.d)} />
        ))}
      </div>
    );

  // National days: tricolour bunting under the menu.
  const flags = ["#ff9933", "#ffffff", "#138808"];
  return (
    <div className={wrap} aria-hidden>
      <svg viewBox="0 0 1000 60" preserveAspectRatio="none" className="absolute inset-x-0 top-20 h-10 w-full sm:top-24 sm:h-12">
        <path d="M0 6 Q 250 34 500 8 T 1000 6" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        {Array.from({ length: 24 }, (_, i) => {
          const x = 10 + i * 41.5;
          const t = (x % 500) / 500;
          const y = 6 + 26 * 4 * t * (1 - t) * 0.95;
          return <path key={i} d={`M${x - 12} ${y} L${x + 12} ${y} L${x} ${y + 26}Z`} fill={flags[i % 3]} className="festive-bulb" style={delay((i % 3) * 0.6)} />;
        })}
      </svg>
    </div>
  );
}

function Pine({ className }: { className?: string }) {
  const lights = ["#ef4444", "#facc15", "#38bdf8", "#22c55e"];
  return (
    <svg viewBox="0 0 60 90" className={className}>
      <path d="M30 2 L52 40 H40 L58 68 H2 L20 40 H8Z" fill="#14532d" />
      <path d="M30 2 L44 26 C 36 30, 24 30, 16 26Z" fill="#f8fafc" fillOpacity="0.85" />
      <rect x="25" y="68" width="10" height="16" fill="#713f12" />
      <path d="M30 0 l2 4 l4 .5 l-3 2.8 l.8 4 l-3.8 -2 l-3.8 2 l.8 -4 l-3 -2.8 l4 -.5z" fill="#facc15" className="festive-twinkle" />
      {[
        [24, 34],
        [36, 38],
        [18, 56],
        [30, 52],
        [42, 60],
        [26, 64],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="2.4" fill={lights[i % 4]} className="festive-bulb" style={delay(i * 0.35)} />
      ))}
    </svg>
  );
}

function Snowman({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 64" className={className} style={{ transformOrigin: "50% 100%" }}>
      <circle cx="24" cy="46" r="16" fill="#f8fafc" />
      <circle cx="24" cy="22" r="11" fill="#f8fafc" />
      <path d="M13 30 h22 v4 h-22z M31 32 l6 9 h-5z" fill="#dc2626" />
      <path d="M14 13 h20 v-10 h-20z M10 13 h28 v3 h-28z" fill="#1f2937" />
      <circle cx="20" cy="21" r="1.5" fill="#1f2937" />
      <circle cx="28" cy="21" r="1.5" fill="#1f2937" />
      <path d="M24 24 l8 2 l-8 1.4z" fill="#f97316" />
      <path d="M9 42 l-8 -8 M39 42 l8 -8" stroke="#78350f" strokeWidth="2" strokeLinecap="round" />
      <circle cx="24" cy="42" r="1.5" fill="#1f2937" />
      <circle cx="24" cy="49" r="1.5" fill="#1f2937" />
    </svg>
  );
}

function Diya({ className, flameDelay }: { className?: string; flameDelay: number }) {
  return (
    <svg viewBox="0 0 48 48" className={className} style={{ filter: "drop-shadow(0 0 10px rgba(251,191,36,0.55))" }}>
      <path d="M24 4 C 31 14, 30 21, 24 23 C 18 21, 17 14, 24 4Z" fill="#fbbf24" className="festive-flame" style={delay(flameDelay)} />
      <path d="M24 12 C 26.5 16, 26.5 20, 24 21 C 21.5 20, 21.5 16, 24 12Z" fill="#fff7ed" className="festive-flame" style={delay(flameDelay)} />
      <path d="M4 26 h40 C 42 38, 34 43, 24 43 C 14 43, 6 38, 4 26Z" fill="#c2410c" />
      <path d="M4 26 h40" stroke="#fdba74" strokeWidth="3" strokeLinecap="round" />
      <path d="M12 33 h24" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="2 3" />
    </svg>
  );
}

function Lantern({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 40 110" className={className} style={{ transformOrigin: "50% 0", ...style }}>
      <path d="M20 0 v34" stroke="#d6d3d1" strokeOpacity="0.6" strokeWidth="1.2" />
      <path d="M12 34 h16 l4 8 h-24z" fill="#b45309" />
      <path d="M8 42 h24 l-3 40 h-18z" fill="#fde68a" fillOpacity="0.85" style={{ filter: "drop-shadow(0 0 12px rgba(253,230,138,0.7))" }} />
      <path d="M14 42 v40 M20 42 v40 M26 42 v40" stroke="#b45309" strokeWidth="1.2" />
      <path d="M11 82 h18 l-4 8 h-10z" fill="#b45309" />
      <path d="M20 90 v10" stroke="#b45309" strokeWidth="2" />
      <circle cx="20" cy="102" r="2.5" fill="#34d399" />
    </svg>
  );
}
