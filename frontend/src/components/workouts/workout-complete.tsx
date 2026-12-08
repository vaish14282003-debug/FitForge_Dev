"use client";

import { useEffect } from "react";
import Link from "next/link";
import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { Clock, CloudUpload, Flame, Layers, Trophy, Weight } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { confettiBurst } from "@/components/motion/confetti";
import { useTrainingSummary } from "@/hooks/use-sessions";
import type { WorkoutSession } from "@/lib/types";
import { formatDuration, formatVolume } from "@/lib/workout";

function CountUp({ to }: { to: number }) {
  const value = useMotionValue(Math.max(0, to - 1));
  const rounded = useTransform(value, (v) => Math.round(v));
  useEffect(() => {
    const controls = animate(value, to, { duration: 1.2, delay: 0.6, ease: "easeOut" });
    return () => controls.stop();
  }, [to, value]);
  return <motion.span>{rounded}</motion.span>;
}

/** Shown after saving: celebrates the streak, then the numbers, then any PRs. */
export function WorkoutComplete({ session }: { session: WorkoutSession }) {
  const { data: summary } = useTrainingSummary();
  // Celebrate once as the flame lands; a second, bigger burst for personal records.
  const hasPrs = session.prs.length > 0;
  useEffect(() => {
    const first = setTimeout(() => confettiBurst({ y: 0.28 }), 450);
    const second = hasPrs ? setTimeout(() => confettiBurst({ y: 0.6, count: 180 }), 1300) : undefined;
    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
  }, [hasPrs]);
  const stats = [
    { icon: Clock, label: "Time", value: formatDuration(session.durationSeconds) },
    { icon: Weight, label: "Volume", value: formatVolume(session.totalVolume) },
    { icon: Layers, label: "Sets", value: String(session.completedSets) },
  ];

  return (
    <div className="relative mx-auto max-w-2xl py-6 text-center">
      <motion.div
        initial={{ scale: 0.3, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
        className="relative mx-auto grid size-32 place-items-center"
      >
        <motion.span
          className="absolute inset-0 rounded-full bg-primary/40 blur-2xl"
          animate={{ scale: [1, 1.25, 1], opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          aria-hidden
        />
        <span className="relative grid size-28 place-items-center rounded-full bg-linear-to-br from-primary to-primary-deep shadow-[0_20px_60px_-10px_var(--primary)]">
          <Flame className="size-14 text-primary-foreground" aria-hidden />
        </span>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35 }}
        className="mt-8 text-sm font-semibold text-accent-text"
      >
        Workout complete
      </motion.p>
      <motion.h1
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.45 }}
        className="font-display mt-2 text-5xl font-semibold sm:text-6xl"
      >
        {summary ? (
          <>
            <span className="text-primary">
              <CountUp to={summary.streak} />
            </span>{" "}
            day streak
          </>
        ) : (
          "Nice work"
        )}
      </motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mt-3 text-muted-foreground">
        {session.dayName} · {session.planName}
        {summary ? ` · workout #${summary.totalWorkouts}` : ""}
      </motion.p>

      <div className="mt-10 grid grid-cols-3 gap-3">
        {stats.map(({ icon: Icon, label, value }, i) => (
          <motion.div
            key={label}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 + i * 0.1 }}
            className="rounded-3xl border border-ink/10 bg-ink/[0.04] px-3 py-5"
          >
            <Icon className="mx-auto size-5 text-accent-text" aria-hidden />
            <p className="font-display mt-2 text-2xl font-semibold sm:text-3xl">{value}</p>
            <p className="text-sm text-muted-foreground">{label}</p>
          </motion.div>
        ))}
      </div>

      {session.prs.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.15 }}
          className="mt-6 rounded-3xl border border-amber-400/30 bg-amber-400/10 p-5 text-left"
        >
          <p className="flex items-center gap-2 font-semibold text-amber-300">
            <Trophy className="size-5" aria-hidden />
            New personal {session.prs.length === 1 ? "record" : "records"}
          </p>
          {/* Each record flips up into place like a card being turned over. */}
          <ul className="mt-3 space-y-2 [perspective:700px]">
            {session.prs.map((pr, i) => (
              <motion.li
                key={pr.exercise}
                initial={{ rotateX: -95, opacity: 0 }}
                animate={{ rotateX: 0, opacity: 1 }}
                transition={{ delay: 1.35 + i * 0.12, type: "spring", stiffness: 160, damping: 16 }}
                style={{ transformOrigin: "50% 0%" }}
                className="flex justify-between gap-4 rounded-xl bg-amber-400/10 px-3 py-2 text-sm"
              >
                <span>{pr.exerciseName}</span>
                <span className="font-semibold">
                  {pr.weight} kg × {pr.reps}
                </span>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.3 }}
        className="mt-10 flex flex-wrap justify-center gap-3"
      >
        <Link href="/member" className={buttonClass({ size: "lg" })}>
          Back to dashboard
        </Link>
        <Link href="/history" className={buttonClass({ variant: "outline", size: "lg" })}>
          See history
        </Link>
      </motion.div>
    </div>
  );
}

/** Shown when a workout finished without signal: it's safe on this phone and uploads by itself. */
export function WorkoutSavedOffline() {
  return (
    <div className="mx-auto max-w-xl py-10 text-center" role="status">
      <motion.span
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        className="mx-auto grid size-24 place-items-center rounded-full border border-ink/10 bg-ink/[0.06]"
      >
        <CloudUpload className="size-10 text-accent-text" aria-hidden />
      </motion.span>
      <p className="mt-8 text-sm font-semibold text-accent-text">Workout saved on this phone</p>
      <h1 className="font-display mt-2 text-4xl font-semibold sm:text-5xl">No signal? No problem.</h1>
      <p className="mt-4 text-muted-foreground">
        It uploads automatically as soon as you&apos;re back online, with the time you actually finished. Your streak and
        personal records update then.
      </p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <Link href="/member" className={buttonClass({ size: "lg" })}>
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
