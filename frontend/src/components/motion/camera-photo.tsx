"use client";

import { useEffect } from "react";
import Image from "next/image";
import { motion, useSpring, useTransform } from "framer-motion";
import { useMotionPrefs } from "./use-motion-prefs";

/**
 * A full-bleed photo filmed like a camera shot: it arrives close and soft, settles into focus, then
 * drifts against the pointer for depth. Fills its positioned parent. Still with "reduce motion";
 * no pointer drift on touch screens.
 */
export function CameraPhoto({ src, sizes = "100vw", priority = true }: { src: string; sizes?: string; priority?: boolean }) {
  const { motion: animate, pointer } = useMotionPrefs();
  const soft = { stiffness: 60, damping: 20, mass: 0.8 };
  const px = useSpring(0, soft);
  const py = useSpring(0, soft);
  const x = useTransform(px, (v) => v * -16);
  const y = useTransform(py, (v) => v * -10);
  const rotateY = useTransform(px, (v) => v * 1.2);
  const rotateX = useTransform(py, (v) => v * -0.8);

  useEffect(() => {
    if (!pointer) return;
    const onMove = (e: PointerEvent) => {
      px.set((e.clientX / window.innerWidth) * 2 - 1);
      py.set((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [pointer, px, py]);

  return (
    <div className="absolute inset-0 overflow-hidden [perspective:1200px]" aria-hidden>
      <motion.div className="absolute -inset-[4%]" style={pointer ? { x, y, rotateX, rotateY } : undefined}>
        <motion.div
          className="absolute inset-0"
          initial={animate ? { scale: 1.16, filter: "blur(10px)" } : false}
          animate={{ scale: 1.04, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
          transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Image src={src} alt="" fill loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} quality={90} sizes={sizes} className="object-cover" />
        </motion.div>
      </motion.div>
    </div>
  );
}
