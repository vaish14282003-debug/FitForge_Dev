"use client";

import { useSyncExternalStore } from "react";
import { WORLDS, worldStore } from "./worlds";

/**
 * The landing page's fixed background: one layer per world, cross-fading as the active world
 * changes. Works without WebGL, so every device gets the changing environments.
 */
export function WorldBackdrop() {
  const active = useSyncExternalStore(worldStore.subscribe, worldStore.get, () => 0);
  return (
    <div className="pointer-events-none fixed inset-0 z-0 bg-background" aria-hidden>
      {WORLDS.map((w, i) => (
        <div
          key={w.id}
          className="absolute inset-0 transition-opacity duration-[1100ms] ease-out"
          style={{
            opacity: i === active ? 1 : 0,
            background: `radial-gradient(ellipse 80% 60% at 70% 30%, ${w.bg[0]}, transparent 70%), radial-gradient(ellipse 70% 60% at 15% 85%, ${w.glow}33, transparent 65%), linear-gradient(180deg, ${w.bg[1]}, var(--background))`,
          }}
        />
      ))}
      {/* Fine grain so the gradients don't band. */}
      <div className="absolute inset-0 opacity-[0.03] mix-blend-multiply [background-image:radial-gradient(#1d3326_1px,transparent_1px)] [background-size:3px_3px]" />
    </div>
  );
}
