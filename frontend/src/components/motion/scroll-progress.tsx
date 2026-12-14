"use client";

import { useEffect } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useMotionPrefs } from "./use-motion-prefs";

/**
 * A thin lime line along the top of the screen showing how far down the page you are. Measured
 * here rather than with useScroll, so a page shorter than the screen reads as 0%, not 100%.
 */
export function ScrollProgress() {
  const { motion: animate } = useMotionPrefs();
  const progress = useMotionValue(0);
  const smooth = useSpring(progress, { stiffness: 140, damping: 28, mass: 0.4 });

  useEffect(() => {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.set(max > 4 ? Math.min(1, window.scrollY / max) : 0);
    };
    update();
    // Page height changes as content loads, so re-measure on resize of the document too.
    const observer = new ResizeObserver(update);
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [progress]);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] origin-left bg-linear-to-r from-primary-deep via-primary to-primary-soft shadow-[0_0_12px_rgba(200,241,53,0.6)]"
      style={{ scaleX: animate ? smooth : progress }}
    />
  );
}
