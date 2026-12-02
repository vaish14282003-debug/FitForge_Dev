"use client";

import { motion, useMotionTemplate, useSpring } from "framer-motion";
import type { PointerEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useMotionPrefs } from "./use-motion-prefs";

const spring = { stiffness: 220, damping: 22, mass: 0.6 };

/**
 * A card that tilts toward the pointer in 3D, with a soft light sweeping across it. Mouse and
 * trackpad only; on touch screens and with "reduce motion" it renders as a plain wrapper.
 */
export function Tilt({ children, className, max = 7, radius = "1.5rem" }: { children: ReactNode; className?: string; max?: number; radius?: string }) {
  const { pointer } = useMotionPrefs();
  const rotateX = useSpring(0, spring);
  const rotateY = useSpring(0, spring);
  const glareX = useSpring(50, spring);
  const glareY = useSpring(50, spring);
  const glare = useSpring(0, spring);
  const background = useMotionTemplate`radial-gradient(420px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.14), transparent 55%)`;

  if (!pointer) return <div className={className}>{children}</div>;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    rotateY.set((x - 0.5) * 2 * max);
    rotateX.set(-(y - 0.5) * 2 * max);
    glareX.set(x * 100);
    glareY.set(y * 100);
    glare.set(1);
  };
  const onLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    glare.set(0);
  };

  return (
    <motion.div
      className={cn("relative [transform-style:preserve-3d]", className)}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background, opacity: glare, borderRadius: radius }} />
    </motion.div>
  );
}
