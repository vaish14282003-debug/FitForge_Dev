"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check, Dumbbell, QrCode, Trophy, Users } from "lucide-react";
import { WORLDS, worldStore } from "./worlds";

/*
 * Full-screen "worlds" below the hero. Scrolling (or swiping) to one changes the whole environment:
 * the backdrop, the 3D equipment's colours and arrangement, and the light ribbons. Each scene's
 * content arrives with a 3D entrance; dots on the side jump between scenes.
 */

const ease = [0.22, 1, 0.36, 1] as const;

function Chips({ items, accent }: { items: string[]; accent: string }) {
  return (
    <ul className="mt-8 flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item} className="rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-white/80 backdrop-blur sm:text-sm">
          <span className="mr-2 inline-block size-1.5 rounded-full align-middle" style={{ background: accent }} aria-hidden />
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * Glass panel that swings in from the side in 3D. The visibility trigger sits on an unclipped
 * wrapper: the panel starts fully clipped, which browsers report as zero visible area.
 */
function Panel({ children, label }: { children: ReactNode; label: string }) {
  const reduce = useReducedMotion();
  const variants = reduce
    ? { hidden: { opacity: 0 }, shown: { opacity: 1 } }
    : {
        hidden: { opacity: 0, rotateY: -28, rotateX: 8, x: 60, clipPath: "inset(0 0 0 100% round 28px)" },
        shown: { opacity: 1, rotateY: 0, rotateX: 0, x: 0, clipPath: "inset(0 0 0 0% round 28px)" },
      };
  return (
    <motion.div
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.35 }}
      className="w-full max-w-md justify-self-center lg:justify-self-end"
    >
      <motion.figure
        aria-label={label}
        variants={variants}
        transition={{ duration: 1.1, ease, delay: 0.15 }}
        style={reduce ? undefined : { transformPerspective: 1200 }}
        className="rounded-[28px] border border-white/12 bg-black/45 p-5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-6"
      >
        {children}
      </motion.figure>
    </motion.div>
  );
}

function Scene({ index, eyebrow, title, body, chips, panel }: { index: number; eyebrow: string; title: ReactNode; body: string; chips: string[]; panel: ReactNode }) {
  const world = WORLDS[index];
  const reduce = useReducedMotion();
  const rise = (i: number) =>
    reduce
      ? { initial: { opacity: 0 }, whileInView: { opacity: 1 } }
      : { initial: { opacity: 0, y: 36, filter: "blur(10px)" }, whileInView: { opacity: 1, y: 0, filter: "blur(0px)" }, transition: { duration: 0.9, ease, delay: i * 0.1 } };
  return (
    <section
      id={world.id}
      data-world={index}
      aria-labelledby={`${world.id}-title`}
      className="relative z-10 flex min-h-svh snap-start items-center px-6 py-24 sm:px-10 lg:px-16"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        {/* On small screens the floating 3D objects pass behind the copy: a soft glass backing keeps it readable. */}
        <div className="max-lg:-mx-2 max-lg:rounded-3xl max-lg:bg-black/35 max-lg:p-5 max-lg:backdrop-blur-md">
          <motion.p {...rise(0)} viewport={{ once: true, amount: 0.5 }} className="text-xs font-semibold tracking-[0.3em] uppercase" style={{ color: world.glow }}>
            {String(index).padStart(2, "0")} · {eyebrow}
          </motion.p>
          <motion.h2
            {...rise(1)}
            viewport={{ once: true, amount: 0.5 }}
            id={`${world.id}-title`}
            className="font-display mt-5 text-[clamp(2.8rem,7vw,6rem)] leading-[0.98] font-semibold tracking-tight"
          >
            {title}
          </motion.h2>
          <motion.p {...rise(2)} viewport={{ once: true, amount: 0.5 }} className="mt-6 max-w-lg text-base leading-relaxed text-white/70 sm:text-lg">
            {body}
          </motion.p>
          <motion.div {...rise(3)} viewport={{ once: true, amount: 0.5 }}>
            <Chips items={chips} accent={world.glow} />
          </motion.div>
        </div>
        {panel}
      </div>
    </section>
  );
}

function SetRow({ n, weight, reps, delay, pr }: { n: number; weight: string; reps: number; delay: number; pr?: boolean }) {
  return (
    <motion.li
      initial={{ opacity: 0, x: 20 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.5, ease }}
      className="flex items-center gap-3 rounded-2xl bg-white/[0.05] px-4 py-3"
    >
      <span className="w-5 text-sm text-white/50">{n}</span>
      <span className="flex-1 text-sm font-semibold tabular-nums">
        {weight} kg × {reps}
      </span>
      {pr && <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">PR</span>}
      <motion.span
        initial={{ scale: 0 }}
        whileInView={{ scale: 1 }}
        viewport={{ once: true }}
        transition={{ delay: delay + 0.35, type: "spring", stiffness: 400, damping: 15 }}
        className="grid size-7 place-items-center rounded-full bg-primary text-white"
      >
        <Check className="size-4" aria-hidden />
      </motion.span>
    </motion.li>
  );
}

const PANELS = {
  members: (
    <Panel label="Example of the workout logger">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <Dumbbell className="size-4 text-primary" aria-hidden /> Barbell Bench Press
        </p>
        <span className="rounded-full bg-white/[0.06] px-2.5 py-1 text-xs text-white/60">Rest 2:00</span>
      </div>
      <ul className="mt-4 space-y-2">
        <SetRow n={1} weight="60" reps={8} delay={0.5} />
        <SetRow n={2} weight="62.5" reps={8} delay={0.75} />
        <SetRow n={3} weight="65" reps={6} delay={1} pr />
      </ul>
      <p className="mt-4 flex items-center gap-2 text-xs text-white/50">
        <Trophy className="size-3.5 text-amber-300" aria-hidden /> Example: a new personal record
      </p>
    </Panel>
  ),
  trainers: (
    <Panel label="Example of a training plan">
      <p className="text-xs text-white/50">Example plan</p>
      <p className="font-display mt-1 text-2xl font-semibold">Push · Pull · Legs</p>
      <div className="mt-4 flex gap-2">
        {["Push", "Pull", "Legs"].map((d, i) => (
          <span key={d} className={`rounded-full px-3 py-1 text-xs font-semibold ${i === 0 ? "bg-white text-black" : "bg-white/[0.07] text-white/60"}`}>
            Day {i + 1} {d}
          </span>
        ))}
      </div>
      <ol className="mt-4 space-y-2">
        {[
          ["Barbell Bench Press", "4 × 6–8"],
          ["Overhead Press", "3 × 8–10"],
          ["Incline Dumbbell Press", "3 × 10–12"],
          ["Triceps Pushdown", "3 × 12"],
        ].map(([name, sets], i) => (
          <motion.li
            key={name}
            initial={{ opacity: 0, rotateX: -60 }}
            whileInView={{ opacity: 1, rotateX: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.55 + i * 0.12, duration: 0.6, ease }}
            style={{ transformPerspective: 600, transformOrigin: "50% 0%" }}
            className="flex justify-between rounded-2xl bg-white/[0.05] px-4 py-3 text-sm"
          >
            <span>{name}</span>
            <span className="text-white/60 tabular-nums">{sets}</span>
          </motion.li>
        ))}
      </ol>
    </Panel>
  ),
  owners: (
    <Panel label="Example of the owner dashboard">
      <p className="text-xs text-white/50">Example gym · today</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {[
          { icon: Users, label: "Active members", value: "248" },
          { icon: QrCode, label: "Check-ins today", value: "63" },
          { icon: Trophy, label: "Renewals due", value: "12" },
          { icon: Dumbbell, label: "Trainers", value: "6" },
        ].map(({ icon: Icon, label, value }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 20, rotateX: 30 }}
            whileInView={{ opacity: 1, y: 0, rotateX: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.5 + i * 0.1, duration: 0.6, ease }}
            style={{ transformPerspective: 700 }}
            className="rounded-2xl bg-white/[0.05] p-4"
          >
            <Icon className="size-4 text-amber-300" aria-hidden />
            <p className="font-display mt-3 text-3xl font-semibold">{value}</p>
            <p className="text-xs text-white/55">{label}</p>
          </motion.div>
        ))}
      </div>
    </Panel>
  ),
  muscles: (
    <Panel label="Example of Muscle Intelligence">
      <p className="text-xs text-white/50">Example · Barbell Bench Press trains</p>
      <ul className="mt-4 space-y-3">
        {[
          { name: "Chest (pectoralis major)", level: 1, tag: "Primary" },
          { name: "Front shoulders", level: 0.65, tag: "Secondary" },
          { name: "Triceps", level: 0.55, tag: "Secondary" },
        ].map((m, i) => (
          <li key={m.name}>
            <div className="flex justify-between text-sm">
              <span>{m.name}</span>
              <span className={m.tag === "Primary" ? "text-primary" : "text-amber-300"}>{m.tag}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: `${m.level * 100}%` }}
                viewport={{ once: true }}
                transition={{ delay: 0.6 + i * 0.15, duration: 0.9, ease }}
                className={`h-full rounded-full ${m.tag === "Primary" ? "bg-primary" : "bg-amber-400"}`}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs text-white/50">In the app: rotate a 3D anatomy model and tap any muscle.</p>
    </Panel>
  ),
};

/** Side dots: where you are among the worlds, and a quick jump. */
function WorldDots() {
  const active = useSyncExternalStore(worldStore.subscribe, worldStore.get, () => 0);
  return (
    <nav aria-label="Page sections" className="fixed top-1/2 right-4 z-40 hidden -translate-y-1/2 flex-col gap-3 sm:flex lg:right-6">
      {WORLDS.map((w, i) => (
        <button
          key={w.id}
          type="button"
          aria-label={`Go to ${w.label}`}
          aria-current={i === active ? "true" : undefined}
          onClick={() => document.querySelector(`[data-world="${i}"]`)?.scrollIntoView({ behavior: "smooth" })}
          className="group flex items-center justify-end gap-2"
        >
          <span className="text-xs text-white/0 transition group-hover:text-white/70">{w.label}</span>
          <span
            className="block h-2 rounded-full transition-all duration-500"
            style={{ width: i === active ? 22 : 8, background: i === active ? w.glow : "rgba(255,255,255,0.35)" }}
          />
        </button>
      ))}
    </nav>
  );
}

export function Scenes() {
  const ref = useRef<HTMLDivElement>(null);

  // The world whose section fills most of the screen is the active one.
  useEffect(() => {
    const sections = [...document.querySelectorAll<HTMLElement>("[data-world]")];
    const ratios = new Map<Element, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => ratios.set(e.target, e.intersectionRatio));
        let best: Element | null = null;
        let bestRatio = 0;
        ratios.forEach((r, el) => {
          if (r > bestRatio) {
            bestRatio = r;
            best = el;
          }
        });
        if (best) worldStore.set(Number((best as HTMLElement).dataset.world));
      },
      { threshold: [0, 0.25, 0.5, 0.75, 1] },
    );
    sections.forEach((s) => observer.observe(s));
    document.documentElement.classList.add("ff-snap");
    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("ff-snap");
      worldStore.set(0);
    };
  }, []);

  return (
    <div ref={ref} className="relative overflow-x-clip text-white">
      <WorldDots />
      <Scene
        index={1}
        eyebrow="Members"
        title={
          <>
            Log every
            <br />
            <span style={{ color: WORLDS[1].glow }}>set.</span>
          </>
        }
        body="Your trainer's plan is ready when you walk in. Tick off sets, let the rest timer count you down, and watch personal records light up, even with no signal."
        chips={["Plans from your trainer", "Rest timers", "Personal records", "Works offline"]}
        panel={PANELS.members}
      />
      <Scene
        index={2}
        eyebrow="Trainers"
        title={
          <>
            Build the
            <br />
            <span style={{ color: WORLDS[2].glow }}>plan.</span>
          </>
        }
        body="Create programmes from the exercise library, assign them to clients and review every session they log. Run 1-on-1s and group classes from one schedule."
        chips={["Plan builder", "Session reviews", "Classes & 1-on-1s", "Shared resources"]}
        panel={PANELS.trainers}
      />
      <Scene
        index={3}
        eyebrow="Gym owners"
        title={
          <>
            Run the
            <br />
            <span style={{ color: WORLDS[3].glow }}>gym.</span>
          </>
        }
        body="Members, trainers and staff in one place. Memberships and renewals, QR check-in at the front desk, and reports you can export."
        chips={["Memberships & payments", "QR front desk", "Team & roles", "CSV reports"]}
        panel={PANELS.owners}
      />
      <Scene
        index={4}
        eyebrow="Muscle Intelligence"
        title={
          <>
            See every
            <br />
            <span style={{ color: WORLDS[4].glow }}>muscle.</span>
          </>
        }
        body="A 3D anatomy model shows exactly what each exercise trains. Tap a muscle and get the moves that build it."
        chips={["3D anatomy", "24 muscles mapped", "Exercise finder"]}
        panel={PANELS.muscles}
      />
      <section
        id="start"
        data-world={5}
        aria-labelledby="start-title"
        className="relative z-10 flex min-h-svh snap-start flex-col items-center justify-center px-6 py-24 text-center"
      >
        <motion.h2
          id="start-title"
          initial={{ opacity: 0, scale: 0.92, filter: "blur(12px)" }}
          whileInView={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 1, ease }}
          className="font-display text-[clamp(3rem,9vw,8rem)] leading-[0.95] font-semibold tracking-tight"
        >
          Your first rep
          <br />
          <span className="text-primary">starts here.</span>
        </motion.h2>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.35, duration: 0.7, ease }}
          className="mt-10 flex flex-wrap justify-center gap-3"
        >
          <Link
            href="/register"
            className="group inline-flex items-center gap-2 rounded-full bg-primary px-8 py-4 text-base font-semibold shadow-[0_10px_40px_-10px_var(--primary)] transition hover:brightness-110"
          >
            Create your account
            <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
          </Link>
          <Link href="/login" className="inline-flex items-center rounded-full border border-white/20 bg-white/[0.05] px-8 py-4 text-base font-semibold backdrop-blur transition hover:bg-white/10">
            Log in
          </Link>
        </motion.div>
      </section>
    </div>
  );
}
