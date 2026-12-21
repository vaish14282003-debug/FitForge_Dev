"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useMotionTemplate, useScroll, useSpring, useTransform } from "framer-motion";
import { Logo } from "@/components/logo";
import { FestiveLights, FestiveToggle, LogoTopper } from "@/components/festive/festive";
import { HeroFestiveScene, LandingFestiveChip } from "@/components/festive/landing-festive";
import { cn } from "@/lib/utils";
import { CountUp } from "@/components/motion/count-up";
import { useMotionPrefs } from "@/components/motion/use-motion-prefs";
import { ArrowRight, ArrowUpRight, Brain, ChartLine, Dumbbell, Flame, HeartPulse, Salad, Sparkles, X, Zap } from "lucide-react";

// Optional looping clip you own the rights to, e.g. "/hero.mp4" in public/. Without one the hero
// shows the gym photo, which also sits underneath while a video loads or if it fails.
const HERO_VIDEO = process.env.NEXT_PUBLIC_HERO_VIDEO_URL;

const NAV_LINKS = [
  { label: "Members", href: "#members" },
  { label: "Trainers", href: "#trainers" },
  { label: "Owners", href: "#owners" },
  { label: "Log in", href: "/login" },
];

// What FitForge does, in four words each.
const HEADLINE = ["Train.", "Track.", "Transform."];

const FEATURES = [
  { title: "Guided", body: "Workouts", icon: Dumbbell },
  { title: "Nutrition", body: "Tracking", icon: Salad },
  { title: "AI", body: "Coaching", icon: Brain },
  { title: "Track", body: "Progress", icon: ChartLine },
];

// A glimpse of the member app over the photo. Illustrative numbers, labelled as an example.
const PREVIEW = [
  { label: "Calories burned", value: 2450, note: "+8% from last week", icon: Flame },
  { label: "Workouts", value: 28, note: "Completed this month", icon: Zap },
  { label: "Active streak", value: 14, note: "Days in a row", icon: Sparkles },
];

// Sparks rising from the glow: position, size and timing for each.
const SPARKS = [
  { left: "8%", bottom: "10%", width: 4, height: 4, animationDelay: "0s" },
  { left: "22%", bottom: "30%", width: 3, height: 3, animationDelay: "1.8s" },
  { left: "41%", bottom: "5%", width: 5, height: 5, animationDelay: "3.1s" },
  { left: "63%", bottom: "22%", width: 3, height: 3, animationDelay: "0.9s" },
  { left: "78%", bottom: "12%", width: 4, height: 4, animationDelay: "2.5s" },
  { left: "92%", bottom: "35%", width: 3, height: 3, animationDelay: "4.2s" },
];

// One heartbeat-like trace for the heart-rate card.
const PULSE = "M0 22 L14 22 L20 12 L26 30 L32 6 L38 26 L44 18 L54 18 L60 10 L66 28 L72 16 L80 20 L96 20";

/**
 * The hero's "camera": on arrival the photo settles from a close, soft-focus shot into place (a
 * focus pull); afterwards it drifts against the pointer while the headline drifts with it, giving
 * real depth, and a warm light follows the pointer. Scrolling pulls the camera back and fades the
 * scene. All of it is skipped with "reduce motion"; touch screens get the arrival and scroll only.
 */
function useHeroCamera(section: React.RefObject<HTMLElement | null>) {
  const { motion: animate, pointer } = useMotionPrefs();
  const soft = { stiffness: 60, damping: 20, mass: 0.8 };
  const px = useSpring(0, soft); // pointer position, -1..1
  const py = useSpring(0, soft);
  const lightX = useSpring(50, soft);
  const lightY = useSpring(40, soft);

  useEffect(() => {
    if (!pointer) return;
    const onMove = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth;
      const y = e.clientY / window.innerHeight;
      px.set(x * 2 - 1);
      py.set(y * 2 - 1);
      lightX.set(x * 100);
      lightY.set(y * 100);
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [pointer, px, py, lightX, lightY]);

  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end start"] });
  return {
    animate,
    pointer,
    // Background moves against the pointer, the headline with it: two depths.
    photo: {
      x: useTransform(px, (v) => v * -18),
      y: useTransform(py, (v) => v * -12),
      rotateY: useTransform(px, (v) => v * 1.4),
      rotateX: useTransform(py, (v) => v * -1),
    },
    content: { x: useTransform(px, (v) => v * 10), y: useTransform(py, (v) => v * 6) },
    // Scroll: pull back and fade.
    pullBack: { scale: useTransform(scrollYProgress, [0, 1], [1, 1.12]), y: useTransform(scrollYProgress, [0, 1], [0, 80]) },
    fade: { opacity: useTransform(scrollYProgress, [0, 0.7], [1, 0]), y: useTransform(scrollYProgress, [0, 1], [0, -60]) },
    light: useMotionTemplate`radial-gradient(520px circle at ${lightX}% ${lightY}%, rgba(200, 241, 53,0.12), transparent 60%)`,
  };
}

export function LandingHero() {
  const [menuOpen, setMenuOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const camera = useHeroCamera(sectionRef);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  // Each menu item slides in a little after the one above it.
  const stagger = (i: number) => ({
    transitionDelay: menuOpen ? `${i * 80 + 100}ms` : "0ms",
    opacity: menuOpen ? 1 : 0,
    transform: menuOpen ? "translateY(0)" : "translateY(20px)",
  });

  return (
    <section ref={sectionRef} className="relative flex min-h-svh flex-col overflow-hidden text-ink">
      {/* Warm light that follows the pointer, like sun moving across the room. */}
      {camera.pointer && <motion.div className="pointer-events-none absolute inset-0 mix-blend-screen" style={{ background: camera.light }} aria-hidden />}
      <HeroFestiveScene />

      <nav className="relative z-10 mx-4 mt-4 flex items-center justify-between rounded-full border border-ink/10 bg-paper/70 py-2 pr-2 pl-4 shadow-[0_10px_30px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:mx-10 sm:pl-5 lg:mx-16 lg:mt-6">
        <span className="relative">
          <Logo className="text-ink sm:text-3xl" />
          <LogoTopper />
        </span>

        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              className="rounded-full px-4 py-2 text-sm font-semibold text-ink/80 transition hover:bg-ink/[0.06] hover:text-ink"
            >
              {label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <FestiveToggle />
          <Link
            href="/register"
            className="hidden items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-deep md:inline-flex"
          >
            Get Started
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>

          <button
            type="button"
            className="space-y-1.5 p-2 md:hidden"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen(true)}
          >
            <div className="h-0.5 w-6 bg-ink" />
            <div className="h-0.5 w-6 bg-ink" />
            <div className="ml-auto h-0.5 w-4 bg-ink" />
          </button>
        </div>
        <FestiveLights />
      </nav>

      <div
        id="mobile-menu"
        inert={!menuOpen}
        className={`fixed inset-0 z-50 flex flex-col bg-paper/95 backdrop-blur-sm transition-all duration-500 md:hidden ${
          menuOpen ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <div className="flex items-center justify-between px-6 py-5 sm:px-10">
          <Logo className="text-ink" />
          <button type="button" className="p-2" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
            <X className="size-7" aria-hidden />
          </button>
        </div>
        <div className="flex flex-1 flex-col items-start justify-center gap-6 px-6 sm:px-10">
          {NAV_LINKS.map(({ label, href }, i) => (
            <Link
              key={label}
              href={href}
              onClick={() => setMenuOpen(false)}
              style={stagger(i)}
              className="font-display text-4xl font-semibold text-ink transition-all duration-500 sm:text-5xl"
            >
              {label}
            </Link>
          ))}
          <Link
            href="/register"
            onClick={() => setMenuOpen(false)}
            style={stagger(NAV_LINKS.length)}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-all duration-500 hover:bg-primary-deep"
          >
            Get Started
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-10 px-6 pt-8 pb-14 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6 lg:px-16 lg:pt-4">
        <motion.div style={camera.animate ? camera.fade : undefined}>
          <motion.div style={camera.pointer ? camera.content : undefined}>
            <LandingFestiveChip />
            <p className="animate-fade-up mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-ink/15 bg-ink/[0.05] px-4 py-1.5 text-xs font-bold tracking-[0.18em] text-ink/85 uppercase lg:mb-8">
              <span className="size-1.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" aria-hidden />
              Train smarter
            </p>

            {/* Each line rises out of its own mask, one after another; the lime word catches the light. */}
            <h1 className="font-display leading-[0.92] font-extrabold tracking-[-0.04em] uppercase">
              {HEADLINE.map((line, i) => (
                <span key={line} className="block overflow-hidden pb-[0.06em] text-[clamp(3rem,12vw,5.2rem)] lg:text-[clamp(3rem,5.3vw,5.6rem)]">
                  <motion.span
                    className={i === HEADLINE.length - 1 ? "hero-shine block" : "block"}
                    initial={camera.animate ? { y: "110%", rotate: 4 } : false}
                    animate={{ y: "0%", rotate: 0 }}
                    transition={{ delay: 0.25 + i * 0.14, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>

            <p className="animate-fade-up-delay-2 mt-7 max-w-md text-base leading-relaxed font-semibold text-ink/85 sm:text-lg lg:mt-8">
              Personalised workouts, expert guidance and real results. Built for people who don&apos;t just show up &mdash;{" "}
              <span className="font-extrabold text-ink">they level up.</span>
            </p>

            <div className="animate-fade-up-delay-3 mt-8 flex flex-wrap items-center gap-3 sm:gap-4 lg:mt-10">
              <Link
                href="/register"
                className="hero-cta group inline-flex items-center gap-3 rounded-full bg-primary py-2 pr-2 pl-6 text-sm font-extrabold tracking-wide text-primary-foreground uppercase transition hover:scale-[1.03] hover:bg-primary-soft active:scale-[0.98]"
              >
                Start your journey
                <span className="grid size-9 place-items-center rounded-full bg-primary-foreground text-primary transition-transform duration-300 group-hover:translate-x-1 group-hover:-rotate-45">
                  <ArrowRight className="size-4" aria-hidden />
                </span>
              </Link>
              <Link
                href="#members"
                className="inline-flex items-center rounded-full border border-ink/25 px-6 py-3.5 text-sm font-bold text-ink transition hover:border-ink/60 hover:bg-ink/[0.05]"
              >
                Explore features
              </Link>
            </div>

            <ul className="mt-12 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:mt-14">
              {FEATURES.map(({ title, body, icon: Icon }, i) => (
                <motion.li
                  key={title}
                  className="group flex items-center gap-3"
                  initial={camera.animate ? { opacity: 0, y: 18 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1 + i * 0.1, type: "spring", stiffness: 140, damping: 16 }}
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 ring-1 ring-primary/20 transition duration-300 group-hover:-translate-y-1 group-hover:rotate-[-8deg] group-hover:bg-primary/20 group-hover:shadow-[0_0_20px_-4px_var(--primary)]">
                    <Icon className="size-5 text-primary" aria-hidden />
                  </span>
                  <p className="text-sm leading-tight font-bold">
                    {title}
                    <span className="block font-semibold text-ink/75">{body}</span>
                  </p>
                </motion.li>
              ))}
            </ul>
          </motion.div>
        </motion.div>

        {/* The photo panel: a lime glow behind, the photo settling from a soft close-up (focus pull),
            drifting against the pointer and pulling back on scroll, with the app's cards floating over it. */}
        <div className="w-full">
        <div className="animate-fade-in relative mx-auto h-[460px] w-full max-w-[640px] sm:h-[560px] lg:h-[640px]">
          <div aria-hidden className="absolute top-1/2 left-1/2 size-[78%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/25 blur-[90px]" />
          <div aria-hidden className="absolute top-1/2 left-1/2 size-[62%] -translate-x-1/2 -translate-y-1/2">
            <div className="hero-orbit relative size-full rounded-full border border-dashed border-primary/30">
              <span className="absolute -top-1.5 left-1/2 size-3 rounded-full bg-primary shadow-[0_0_16px_4px_rgba(200,241,53,0.7)]" />
            </div>
          </div>
          <div aria-hidden className="absolute top-1/2 left-1/2 size-[96%] -translate-x-1/2 -translate-y-1/2">
            <div className="hero-orbit hero-orbit--reverse relative size-full rounded-full border border-ink/[0.06]">
              <span className="absolute top-1/2 -right-1 size-2 rounded-full bg-primary/80 shadow-[0_0_12px_3px_rgba(200,241,53,0.6)]" />
            </div>
          </div>
          <div aria-hidden className="pointer-events-none absolute inset-x-[10%] bottom-[10%] h-1/2">
            {SPARKS.map((spark, i) => (
              <span key={i} className="hero-spark" style={spark} />
            ))}
          </div>
          <motion.div
            className="absolute inset-y-[4%] right-[10%] left-[4%] overflow-hidden rounded-[36px] border border-ink/10 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.9)] sm:right-[16%]"
            style={camera.animate ? camera.pullBack : undefined}
            aria-hidden
          >
            <motion.div className="absolute -inset-[6%]" style={camera.pointer ? { ...camera.photo, transformPerspective: 1200 } : undefined}>
              <motion.div
                className="absolute inset-0"
                initial={camera.animate ? { scale: 1.16, filter: "blur(10px)" } : false}
                animate={{ scale: 1.04, filter: "blur(0px)", transitionEnd: { filter: "none" } }}
                transition={{ duration: 2.2, ease: [0.22, 1, 0.36, 1] }}
              >
                <Image
                  src="/hero-gym.webp"
                  alt=""
                  fill
                  loading="eager"
                  fetchPriority="high"
                  quality={90}
                  sizes="(min-width: 1024px) 640px, 100vw"
                  className="object-cover [filter:contrast(1.08)_saturate(0.9)]"
                  aria-hidden
                />
                {HERO_VIDEO && <video className="absolute inset-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay muted loop playsInline aria-hidden />}
                {/* Lime rim light and a dark floor, so the floating cards read clearly. */}
                <div className="absolute inset-0 bg-linear-to-t from-paper via-paper/10 to-transparent" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(200,241,53,0.25),transparent_55%)] mix-blend-screen" />
              </motion.div>
            </motion.div>
          </motion.div>

          {/* The member app, floating over the photo. */}
          <div className="absolute top-[8%] right-0 flex w-[44%] max-w-[210px] flex-col gap-3 sm:gap-4">
            {PREVIEW.map(({ label, value, note, icon: Icon }, i) => (
              <motion.div
                key={label}
                className="rounded-2xl border border-ink/12 bg-paper/70 p-3.5 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-4"
                initial={camera.animate ? { opacity: 0, x: 30 } : false}
                animate={camera.animate ? { opacity: 1, x: 0, y: [0, -6, 0] } : { opacity: 1 }}
                transition={{
                  opacity: { delay: 0.9 + i * 0.15, duration: 0.6 },
                  x: { delay: 0.9 + i * 0.15, type: "spring", stiffness: 120, damping: 18 },
                  y: { delay: 2 + i * 0.4, duration: 5 + i, repeat: Infinity, ease: "easeInOut" },
                }}
              >
                <p className="flex items-center justify-between text-[12px] font-bold tracking-[0.14em] text-ink/75 uppercase sm:text-[13px]">
                  {label}
                  <Icon className="size-3.5 text-primary" aria-hidden />
                </p>
                <p className="font-display mt-1 text-2xl text-primary sm:text-3xl">
                  <CountUp value={value} />
                </p>
                <p className="text-[13px] font-semibold text-ink/75 sm:text-xs">{note}</p>
              </motion.div>
            ))}
          </div>

          <motion.div
            className="absolute bottom-[6%] left-0 w-[52%] max-w-[240px] rounded-2xl border border-ink/12 bg-paper/70 p-4 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl"
            initial={camera.animate ? { opacity: 0, y: 30 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.4, type: "spring", stiffness: 110, damping: 18 }}
          >
            <p className="flex items-center gap-2 text-[13px] font-bold tracking-[0.14em] text-ink/75 uppercase">
              <HeartPulse className={cn("size-3.5 text-primary", camera.animate && "hero-beat")} aria-hidden />
              Heart rate
            </p>
            <p className="font-display mt-1 text-3xl">
              <LiveBpm animate={camera.animate} /> <span className="text-sm font-bold text-ink/75">BPM</span>
            </p>
            <svg viewBox="0 0 96 34" className="mt-1 h-9 w-full" aria-hidden>
              <motion.path
                d={PULSE}
                fill="none"
                stroke="var(--primary)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={camera.animate ? { pathLength: 0 } : false}
                animate={{ pathLength: 1 }}
                transition={{ delay: 1.7, duration: 1.4, ease: "easeInOut" }}
                style={{ filter: "drop-shadow(0 0 6px rgba(200,241,53,0.7))" }}
              />
              {/* A bright pulse running along the trace, like a live monitor. */}
              {camera.animate && (
                <motion.path
                  d={PULSE}
                  fill="none"
                  stroke="#f6ffd9"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="0.12 1"
                  initial={{ strokeDashoffset: 0.12 }}
                  animate={{ strokeDashoffset: -1 }}
                  transition={{ delay: 3.1, duration: 1.6, repeat: Infinity, ease: "linear" }}
                  style={{ filter: "drop-shadow(0 0 5px rgba(246,255,217,0.9))" }}
                />
              )}
            </svg>
            <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-ink/75">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden />
              Optimal zone
            </p>
          </motion.div>
        </div>
        {/* Below the panel, clear of the photo even when scrolling zooms it. */}
        <p className="relative z-10 mx-auto mt-10 max-w-[640px] text-right text-[12px] font-semibold tracking-wide text-ink/60 uppercase">App preview · example numbers</p>
        </div>
      </div>

      {/* Scroll cue: the worlds below are the rest of the story. */}
      <a
        href="#members"
        className="absolute bottom-6 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-[12px] font-bold tracking-[0.3em] text-ink/70 uppercase transition hover:text-ink lg:flex"
      >
        <span className="flex h-9 w-5 justify-center rounded-full border-2 border-current pt-1.5">
          <span className="hero-scroll-dot size-1.5 rounded-full bg-primary" />
        </span>
        Scroll
      </a>
    </section>
  );
}

/** The preview's heart rate, ticking like a live reading. Fixed at 128 with "reduce motion". */
function LiveBpm({ animate }: { animate: boolean }) {
  const [bpm, setBpm] = useState(128);
  useEffect(() => {
    if (!animate) return;
    const timer = setInterval(() => setBpm(126 + Math.round(Math.random() * 5)), 1400);
    return () => clearInterval(timer);
  }, [animate]);
  return <span className="tabular-nums">{bpm}</span>;
}
