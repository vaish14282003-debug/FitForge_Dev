import { currentFestival } from "./festive-store";

// A short festive burst when something is saved (a meal logged, a workout finished, a class booked).
// Fired from success toasts; does nothing on ordinary days, when festive themes are off, or for
// people who ask for reduced motion.

let running = 0;

/**
 * Without options it bursts above the toast. `at` bursts from a point (a tapped button) with
 * `count` pieces; a few can run at once.
 */
export function festiveBurst({ at, count = 46, spread = 1 }: { at?: { x: number; y: number }; count?: number; spread?: number } = {}) {
  if (running >= 3 || typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const festival = currentFestival();
  if (!festival) return;

  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.dataset.festiveBurst = festival.effect;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  Object.assign(canvas.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "59" });
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(dpr, dpr);
  document.body.appendChild(canvas);
  running++;

  // Toasts sit bottom-centre on phones and bottom-right on larger screens; burst from just above them.
  const ox = at?.x ?? (w < 640 ? w / 2 : w - 190);
  const oy = at?.y ?? (w < 640 ? h - 150 : h - 110);
  const effect = festival.effect;
  const colours = effect === "snow" ? ["#ffffff", "#e0f2fe", "#fecaca"] : festival.lights;
  const parts = Array.from({ length: count }, (_, i) => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = (4 + Math.random() * 6) * spread;
    return {
      x: ox,
      y: oy,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      r: effect === "colours" ? 3 + Math.random() * 4 : 2 + Math.random() * 3,
      spin: Math.random() * Math.PI,
      colour: colours[i % colours.length],
    };
  });
  const gravity = effect === "snow" || effect === "embers" ? 0.07 : 0.16;
  const drag = effect === "snow" ? 0.95 : 0.975;
  const duration = at ? 900 : 1700;
  const start = performance.now();
  let last = start;

  const frame = (t: number) => {
    const step = Math.min((t - last) / 16.7, 3);
    last = t;
    const life = (t - start) / duration;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = Math.max(0, 1 - life ** 2);
    for (const p of parts) {
      p.vx *= drag ** step;
      p.vy = p.vy * drag ** step + gravity * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.spin += 0.15 * step;
      ctx.fillStyle = p.colour;
      ctx.strokeStyle = p.colour;
      if (effect === "confetti") {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.spin);
        ctx.scale(Math.cos(p.spin * 2), 1);
        ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25);
        ctx.restore();
      } else if (effect === "snow" || effect === "stars") {
        // Little six-armed flakes, or four-pointed sparkles.
        const arms = effect === "snow" ? 6 : 4;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let i = 0; i < arms; i++) {
          const a = p.spin + (i * Math.PI * 2) / arms;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.cos(a) * p.r * 1.7, p.y + Math.sin(a) * p.r * 1.7);
        }
        ctx.stroke();
      } else {
        ctx.shadowColor = p.colour;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    if (life < 1) requestAnimationFrame(frame);
    else {
      canvas.remove();
      running--;
    }
  };
  requestAnimationFrame(frame);
}
