"use client";

import { motion, type Variants } from "framer-motion";
import type { ReactNode } from "react";
import { useMotionPrefs } from "./use-motion-prefs";

// Items rise into place one after another, tipping up from slightly back in 3D. Items that arrive
// later (data loading, a new post) join the same entrance. With "reduce motion" they just fade in.
const list: Variants = { hidden: {}, shown: { transition: { staggerChildren: 0.06, delayChildren: 0.04 } } };
const item3d: Variants = {
  hidden: { opacity: 0, y: 22, rotateX: 14, scale: 0.98 },
  shown: { opacity: 1, y: 0, rotateX: 0, scale: 1, transition: { type: "spring", stiffness: 140, damping: 20 } },
};
const itemFade: Variants = { hidden: { opacity: 0 }, shown: { opacity: 1, transition: { duration: 0.25 } } };

type ListProps = { children: ReactNode; className?: string; as?: "ul" | "ol" | "div" };

/** A list or grid whose children (`StaggerItem`) cascade in when it scrolls into view. */
export function Stagger({ children, className, as = "div" }: ListProps) {
  const Tag = motion[as];
  return (
    <Tag className={className} variants={list} initial="hidden" whileInView="shown" viewport={{ once: true, margin: "0px 0px -40px 0px" }}>
      {children}
    </Tag>
  );
}

/** One entry of a `Stagger` list. */
export function StaggerItem({ children, className, as = "div" }: { children: ReactNode; className?: string; as?: "li" | "div" }) {
  const { motion: animate } = useMotionPrefs();
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      variants={animate ? item3d : itemFade}
      style={animate ? { transformPerspective: 900, transformOrigin: "50% 100%" } : undefined}
    >
      {children}
    </Tag>
  );
}
