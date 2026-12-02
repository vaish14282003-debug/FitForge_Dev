"use client";

import { useSyncExternalStore } from "react";
import { useReducedMotion } from "framer-motion";

function useMedia(query: string, fallback: boolean) {
  return useSyncExternalStore(
    (callback) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", callback);
      return () => list.removeEventListener("change", callback);
    },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

/**
 * When the decorative motion (tilt, parallax, confetti) should run: not for people who asked their
 * device to reduce motion. `pointer` says whether there's a mouse/trackpad to follow (not touch).
 */
export function useMotionPrefs() {
  const reduce = useReducedMotion() ?? false;
  const finePointer = useMedia("(hover: hover) and (pointer: fine)", false);
  return { motion: !reduce, pointer: !reduce && finePointer };
}
