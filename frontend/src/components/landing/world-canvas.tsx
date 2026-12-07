"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useMotionPrefs } from "@/components/motion/use-motion-prefs";

// three.js is only downloaded when the 3D layer will actually run.
const ForgeScene = dynamic(() => import("./forge-scene"), { ssr: false });

/** Whether this device should run the 3D layer: WebGL2, a few CPU cores, and no data saver. */
function capable() {
  try {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    if (nav.connection?.saveData) return false;
    if ((nav.hardwareConcurrency ?? 4) < 4) return false;
    if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

const subscribeVisibility = (cb: () => void) => {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
};
const subscribeWidth = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};

/**
 * Fixed, full-screen 3D layer behind the landing page's text (equipment, crystals, light ribbons).
 * Starts after the page has settled; never on "reduce motion" or low-power devices, which keep the
 * colour-shifting backdrop instead.
 */
export function WorldCanvas() {
  const { motion, pointer } = useMotionPrefs();
  const [ready, setReady] = useState(false);
  const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible", () => true);
  const compact = useSyncExternalStore(subscribeWidth, () => window.innerWidth < 768, () => false);

  useEffect(() => {
    if (!motion || !capable()) return;
    // Let the hero (and the intro) paint first. Safari has no requestIdleCallback.
    const start = () => setReady(true);
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 600);
    return () => clearTimeout(id);
  }, [motion]);

  if (!ready) return null;
  return (
    <div className="animate-fade-in pointer-events-none fixed inset-0 z-[1]" aria-hidden>
      <ForgeScene compact={compact} followPointer={pointer} running={visible} />
    </div>
  );
}
