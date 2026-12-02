"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { useMotionPrefs } from "./use-motion-prefs";

/**
 * Content that rises into place in 3D (tilted back, then upright) the first time it scrolls into
 * view. With "reduce motion" it simply fades in.
 */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const { motion: animate } = useMotionPrefs();
  return (
    <motion.div
      className={className}
      initial={animate ? { opacity: 0, rotateX: 16, y: 28 } : { opacity: 0 }}
      whileInView={animate ? { opacity: 1, rotateX: 0, y: 0 } : { opacity: 1 }}
      viewport={{ once: true, margin: "0px 0px -60px 0px" }}
      transition={animate ? { type: "spring", stiffness: 120, damping: 20, delay } : { duration: 0.3, delay }}
      style={animate ? { transformPerspective: 1000, transformOrigin: "50% 100%" } : undefined}
    >
      {children}
    </motion.div>
  );
}
