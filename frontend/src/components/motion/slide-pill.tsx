"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useMotionPrefs } from "./use-motion-prefs";

/**
 * The highlight behind the selected item of a menu or segmented control. Render it inside the
 * active item only (which needs `relative`; give the list `isolate` so the pill slides behind every item): when the selection changes, the same `group`
 * pill glides over to the new item instead of jumping. With "reduce motion" it moves instantly.
 */
export function SlidePill({ group, className }: { group: string; className?: string }) {
  const { motion: animate } = useMotionPrefs();
  return (
    <motion.span
      aria-hidden
      layoutId={`pill-${group}`}
      className={cn("absolute inset-0 -z-10 rounded-full", className)}
      transition={animate ? { type: "spring", stiffness: 420, damping: 34 } : { duration: 0 }}
    />
  );
}
