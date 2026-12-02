"use client";

import { motion, useReducedMotion } from "framer-motion";

// A template remounts on every navigation. Each signed-in page arrives with a short "focus pull":
// a touch of depth and blur settling into place. With "reduce motion" it's a plain fade.
export default function Template({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.985, filter: "blur(6px)" }}
      animate={
        reduce
          ? { opacity: 1 }
          : {
              opacity: 1,
              y: 0,
              scale: 1,
              filter: "blur(0px)",
              // Clear the filter afterwards: a leftover filter or transform would pin fixed-position
              // children (e.g. the rest timer) to this box instead of the screen.
              transitionEnd: { filter: "none" },
            }
      }
      transition={{ duration: reduce ? 0.2 : 0.38, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: "50% 0%" }}
    >
      {children}
    </motion.div>
  );
}
