"use client";

import { animate, useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useMotionPrefs } from "./use-motion-prefs";

/**
 * A number that counts up from zero the first time it scrolls into view, and glides to new values
 * after that. Screen readers get the final number only. With "reduce motion" it's just the number.
 */
export function CountUp({ value, decimals = 0, className }: { value: number; decimals?: number; className?: string }) {
  const { motion } = useMotionPrefs();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!motion || !inView) return;
    const controls = animate(from.current, value, {
      duration: Math.min(1.4, 0.5 + Math.log10(Math.abs(value - from.current) + 1) * 0.3),
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => {
        from.current = v;
        setShown(v);
      },
    });
    return () => controls.stop();
  }, [motion, inView, value]);

  const format = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return (
    <span ref={ref} className={className}>
      <span aria-hidden className="tabular-nums">{format(motion ? shown : value)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}

/** The fill of a progress bar: grows from empty the first time it's seen, then follows `percent`. */
export function FillBar({ percent, className }: { percent: number; className?: string }) {
  const { motion } = useMotionPrefs();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const width = !motion || inView ? percent : 0;
  return <div ref={ref} className={className} style={{ width: `${width}%`, transition: motion ? "width 1s cubic-bezier(0.16, 1, 0.3, 1)" : undefined }} />;
}
