"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useMotionTemplate, useScroll, useSpring, useTransform } from "framer-motion";
import { Logo } from "@/components/logo";
import { useMotionPrefs } from "@/components/motion/use-motion-prefs";
import { ArrowUpRight, ChartLine, Dumbbell, Leaf, Users, X } from "lucide-react";

// Optional looping clip you own the rights to, e.g. "/hero.mp4" in public/. Without one the hero
// shows the gym photo, which also sits underneath while a video loads or if it fails.
const HERO_VIDEO = process.env.NEXT_PUBLIC_HERO_VIDEO_URL;

const NAV_LINKS = [
  { label: "Members", href: "#members" },
  { label: "Trainers", href: "#trainers" },
  { label: "Owners", href: "#owners" },
  { label: "Log in", href: "/login" },
];

// Facts about the product rather than usage numbers we don't have yet.
const STATS = [
  { value: "3", label: "Roles, One App", icon: Users },
  { value: "24/7", label: "Progress Tracking", icon: ChartLine },
  { value: "1", label: "Home For Your Gym", icon: Dumbbell },
];

const FEATURES = [
  { title: "Guided Training", body: "Plans from your trainer", icon: Dumbbell },
  { title: "Real Progress", body: "Lifts, weight & streaks", icon: ChartLine },
  { title: "One Gym Home", body: "Classes, plans & check-ins", icon: Leaf },
];

// An organic, pebble-like outline for the hero photo (and the soft shape behind it).
const BLOB = "62% 38% 46% 54% / 46% 42% 58% 54%";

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
    light: useMotionTemplate`radial-gradient(520px circle at ${lightX}% ${lightY}%, rgba(255,244,222,0.55), transparent 60%)`,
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
      {camera.pointer && <motion.div className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: camera.light }} aria-hidden />}

      <nav className="relative z-10 mx-4 mt-4 flex items-center justify-between rounded-full border border-ink/10 bg-paper/70 py-2 pr-2 pl-4 shadow-[0_10px_30px_-20px_rgba(29,51,38,0.35)] backdrop-blur-xl sm:mx-10 sm:pl-5 lg:mx-16 lg:mt-6">
        <Logo className="text-ink sm:text-3xl" />

        <div className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ label, href }) => (
            <Link
              key={label}
              href={href}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink/70 transition hover:bg-ink/[0.06] hover:text-ink"
            >
              {label}
            </Link>
          ))}
        </div>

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

      <div className="relative z-10 mx-auto grid w-full max-w-7xl flex-1 items-center gap-12 px-6 pt-10 pb-16 sm:px-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-8 lg:px-16 lg:pt-6">
        <motion.div style={camera.animate ? camera.fade : undefined}>
          <motion.div style={camera.pointer ? camera.content : undefined}>
            <p className="animate-fade-up mb-6 inline-flex w-fit items-center gap-2 rounded-full bg-ink/[0.05] px-4 py-1.5 text-xs font-medium text-ink/75 sm:text-sm lg:mb-8">
              <Leaf className="size-4 text-accent-text" aria-hidden />
              Built for Members, Trainers &amp; Gyms
            </p>

            <h1 className="animate-fade-up-delay-1 font-display leading-[1.02]">
              <span className="block text-[clamp(2.8rem,6.4vw,5.6rem)]">Train.</span>
              <span className="block text-[clamp(2.8rem,6.4vw,5.6rem)]">Track.</span>
              <span className="block text-[clamp(2.8rem,6.4vw,5.6rem)] text-primary">Transform.</span>
            </h1>

            <p className="animate-fade-up-delay-2 mt-6 max-w-md text-base leading-relaxed text-ink/70 lg:mt-8">
              Workouts, progress and gym management in one calm place. Built for people who don&apos;t just show up &mdash;{" "}
              <span className="font-semibold text-ink">they level up.</span>
            </p>

            <div className="animate-fade-up-delay-3 mt-8 flex flex-wrap items-center gap-3 sm:gap-4 lg:mt-10">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-[0_14px_30px_-14px_var(--primary)] transition hover:bg-primary-deep sm:px-7"
              >
                Start Training
                <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
              </Link>
              <Link
                href="#members"
                className="inline-flex items-center rounded-full border border-ink/30 px-6 py-3.5 text-sm font-semibold text-ink transition hover:border-ink/60 hover:bg-ink/[0.04] sm:px-7"
              >
                Explore Features
              </Link>
            </div>

            <ul className="animate-fade-up-delay-4 mt-12 grid max-w-lg grid-cols-3 gap-4 lg:mt-14">
              {FEATURES.map(({ title, body, icon: Icon }) => (
                <li key={title} className="text-center">
                  <span className="mx-auto grid size-12 place-items-center rounded-full bg-primary-soft/20 text-accent-text ring-1 ring-primary-soft/40">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <p className="mt-3 text-sm font-semibold">{title}</p>
                  <p className="mt-0.5 text-xs leading-snug text-ink/55">{body}</p>
                </li>
              ))}
            </ul>
          </motion.div>
        </motion.div>

        {/* The photo in an organic frame: it settles from a soft close-up (focus pull), drifts against
            the pointer, and pulls back as you scroll. */}
        <div className="animate-fade-in relative mx-auto aspect-[1/1.02] w-full max-w-[600px]">
          <div aria-hidden className="absolute -bottom-6 -left-8 h-[62%] w-[55%] bg-primary-soft/35" style={{ borderRadius: BLOB }} />
          <div aria-hidden className="absolute -top-2 -right-2 grid grid-cols-5 gap-3.5 opacity-60">
            {Array.from({ length: 20 }, (_, i) => (
              <span key={i} className="size-1.5 rounded-full bg-primary-soft" />
            ))}
          </div>
          <motion.div className="absolute inset-[4%] overflow-hidden shadow-[0_40px_80px_-40px_rgba(29,51,38,0.45)]" style={{ borderRadius: BLOB, ...(camera.animate ? camera.pullBack : {}) }} aria-hidden>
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
                  sizes="(min-width: 1024px) 600px, 100vw"
                  className="object-cover [filter:brightness(1.18)_saturate(0.75)_sepia(0.18)]"
                  aria-hidden
                />
                {HERO_VIDEO && <video className="absolute inset-0 h-full w-full object-cover" src={HERO_VIDEO} autoPlay muted loop playsInline aria-hidden />}
                {/* A wash of warm daylight so the photo sits in the cream page. */}
                <div className="absolute inset-0 bg-linear-to-tr from-[#f5e9d4]/35 via-transparent to-[#ffffff]/20" />
              </motion.div>
            </motion.div>
          </motion.div>

          <dl className="animate-fade-up-delay-4 absolute right-[4%] -bottom-4 left-[18%] grid grid-cols-3 divide-x divide-ink/10 rounded-3xl bg-surface/90 px-2 py-5 shadow-[0_24px_50px_-24px_rgba(29,51,38,0.4)] backdrop-blur-xl sm:-bottom-2">
            {STATS.map(({ value, label, icon: Icon }) => (
              <div key={label} className="flex flex-col items-center px-2 text-center">
                <Icon className="size-5 text-ink/70" aria-hidden />
                <dt className="sr-only">{label}</dt>
                <dd className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">{value}</dd>
                <dd className="mt-0.5 text-[11px] leading-tight text-ink/55 sm:text-xs">{label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
