"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BatteryMedium,
  ChevronRight,
  Dumbbell,
  Info,
  Minus,
  Moon,
  Ruler,
  Salad,
  Scale,
  Target,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { BodyMap, type BodySide } from "@/components/explorer/body-map";
import { FillBar } from "@/components/motion/count-up";
import { Stagger, StaggerItem } from "@/components/motion/stagger";
import { Card } from "@/components/ui/card";
import { useIntelligence } from "@/hooks/use-extras";
import type { GroupRecovery, Intelligence, MuscleGroup, NutritionTrends, ProgressScorecard, Recovery, RecoveryStatus, ScoreSection, TodayPick, TrendStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export const GROUP_LABEL: Record<string, string> = {
  CHEST: "Chest",
  BACK: "Back",
  SHOULDERS: "Shoulders",
  BICEPS: "Biceps",
  TRICEPS: "Triceps",
  LEGS: "Legs",
  GLUTES: "Glutes",
  CORE: "Core",
};

/** The same message wherever these numbers appear: estimates and trends, never a diagnosis. */
export function Disclaimer({ text, className }: { text: string; className?: string }) {
  return (
    <p className={cn("flex gap-2 text-xs text-muted-foreground", className)}>
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      {text}
    </p>
  );
}

const PICK_ICON: Record<TodayPick["kind"], LucideIcon> = { train: Dumbbell, recover: Moon, nutrition: Salad, habit: Target };
const SOURCE_LABEL = { recovery: "Recovery", progress: "Progress", nutrition: "Nutrition" };
const PICK_LINK: Record<string, string> = { "check-in": "/recovery#check-in", "log-food": "/nutrition", protein: "/nutrition", calories: "/nutrition" };

/** The decision engine's picks for today, each with the modules it drew on. */
export function TodayFocus({ data, compact = false, links = true }: { data: Intelligence; compact?: boolean; links?: boolean }) {
  return (
    <Card className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-primary/10 blur-3xl" aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-accent-text uppercase">Today&apos;s focus</p>
          <h2 className="font-display mt-1 text-2xl font-semibold">{data.recovery.label}</h2>
        </div>
        <ReadinessRing score={data.recovery.score} level={data.recovery.level} size="sm" />
      </div>
      <Stagger as="div" className="mt-5 space-y-3">
        {data.today.map((pick) => {
          const Icon = PICK_ICON[pick.kind];
          const href = links ? (PICK_LINK[pick.id] ?? (pick.kind === "train" || pick.kind === "recover" ? "/recovery" : undefined)) : undefined;
          const body = (
            <>
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/15 text-accent-text">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{pick.title}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{pick.detail}</span>
                {!compact && pick.reasons.length > 0 && (
                  <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                    {pick.reasons.map((r) => (
                      <li key={r} className="flex gap-2">
                        <span className="mt-1.5 size-1 shrink-0 rounded-full bg-ink/30" aria-hidden />
                        {r}
                      </li>
                    ))}
                  </ul>
                )}
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {pick.sources.map((s) => (
                    <span key={s} className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[0.7rem] font-medium text-muted-foreground">
                      {SOURCE_LABEL[s]}
                    </span>
                  ))}
                </span>
              </span>
              {href && <ChevronRight className="mt-2.5 size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5" aria-hidden />}
            </>
          );
          return (
            <StaggerItem key={pick.id}>
              {href ? (
                <Link href={href} className="group flex gap-3 rounded-2xl border border-ink/[0.07] p-3 transition hover:border-primary/30 hover:bg-ink/[0.03]">
                  {body}
                </Link>
              ) : (
                <div className="flex gap-3 rounded-2xl border border-ink/[0.07] p-3">{body}</div>
              )}
            </StaggerItem>
          );
        })}
      </Stagger>
      <Disclaimer text={data.disclaimer} className="mt-4" />
    </Card>
  );
}

const LEVEL_TONE = { good: "text-primary", moderate: "text-amber-300", low: "text-rose-400" } as const;

/** Readiness 0–100 as a ring, coloured by level. */
export function ReadinessRing({ score, level, size = "lg" }: { score: number; level: Recovery["level"]; size?: "sm" | "lg" }) {
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn("relative grid shrink-0 place-items-center", size === "lg" ? "size-36" : "size-16")} role="img" aria-label={`Readiness ${score} out of 100`}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r={r} className="fill-none stroke-ink/10" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          className={cn("fill-none stroke-current transition-[stroke-dashoffset] duration-1000 ease-out", LEVEL_TONE[level])}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <span className={cn("font-display font-semibold tabular-nums", size === "lg" ? "text-4xl" : "text-lg")}>{score}</span>
    </div>
  );
}

const CONFIDENCE = { high: "Plenty to go on", medium: "Some data", low: "Little data yet" };

export function ReadinessCard({ recovery, disclaimer }: { recovery: Recovery; disclaimer: string }) {
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-6">
        <ReadinessRing score={recovery.score} level={recovery.level} />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted-foreground">Readiness today</p>
          <h2 className="font-display mt-1 text-3xl font-semibold">{recovery.label}</h2>
          <p className="mt-2 inline-flex rounded-full bg-ink/[0.06] px-2.5 py-1 text-xs text-muted-foreground">
            {CONFIDENCE[recovery.confidence]}: {recovery.basedOn.workouts} workout{recovery.basedOn.workouts === 1 ? "" : "s"} in 4 weeks
            {recovery.basedOn.checkIn ? ", today's check-in" : ", no check-in today"}
          </p>
        </div>
      </div>
      {recovery.factors.length > 0 && (
        <ul className="mt-6 divide-y divide-ink/[0.06]">
          {recovery.factors.map((f) => {
            const Icon = f.effect === "up" ? ArrowUpRight : f.effect === "down" ? ArrowDownRight : Minus;
            return (
              <li key={f.label} className="flex gap-3 py-2.5">
                <Icon className={cn("mt-0.5 size-4 shrink-0", f.effect === "up" ? "text-primary" : f.effect === "down" ? "text-amber-300" : "text-muted-foreground")} aria-label={f.effect === "up" ? "Helps" : f.effect === "down" ? "Lowers readiness" : "No effect"} />
                <span className="text-sm">
                  <span className="font-semibold">{f.label}.</span> <span className="text-muted-foreground">{f.detail}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-5 grid grid-cols-3 gap-2 text-center">
        <LoadStat label="Hard sets this week" value={recovery.load.acuteSets} hint={recovery.load.usualSets ? `usually ${recovery.load.usualSets}` : undefined} />
        <LoadStat label="Training days" value={recovery.load.trainingDays7} hint="last 7 days" />
        <LoadStat label="In a row" value={recovery.load.daysInARow} hint="days" />
      </div>
      <Disclaimer text={disclaimer} className="mt-5" />
    </Card>
  );
}

function LoadStat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="rounded-2xl bg-ink/[0.04] px-2 py-3">
      <p className="font-display text-2xl font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
      {hint && <p className="text-[0.7rem] text-muted-foreground/80">{hint}</p>}
    </div>
  );
}

export const STATUS: Record<RecoveryStatus, { label: string; fill: string; dot: string; bar: string }> = {
  ready: { label: "Ready", fill: "fill-emerald-400/55", dot: "bg-emerald-400", bar: "bg-emerald-400" },
  recovering: { label: "Recovering", fill: "fill-amber-300/60", dot: "bg-amber-300", bar: "bg-amber-300" },
  rest: { label: "Needs rest", fill: "fill-rose-500/60", dot: "bg-rose-500", bar: "bg-rose-500" },
};

/** Each muscle group's estimated recovery, on the body and as a list with the reasons. */
export function MuscleRecoveryCard({ groups }: { groups: GroupRecovery[] }) {
  const [side, setSide] = useState<BodySide>("front");
  const [picked, setPicked] = useState<MuscleGroup | null>(null);
  const tones = Object.fromEntries(groups.map((g) => [g.group, STATUS[g.status].fill]));
  const notes = Object.fromEntries(groups.map((g) => [g.group, STATUS[g.status].label.toLowerCase()]));
  const order = { rest: 0, recovering: 1, ready: 2 };
  const sorted = [...groups].sort((a, b) => order[a.status] - order[b.status] || a.recovered - b.recovered);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">Muscle recovery</h2>
          <p className="mt-1 text-sm text-muted-foreground">From your logged sets and how you said you feel.</p>
        </div>
        <ul className="flex flex-wrap gap-3 text-xs text-muted-foreground" aria-label="Colour legend">
          {Object.values(STATUS).map((s) => (
            <li key={s.label} className="flex items-center gap-1.5">
              <span className={cn("size-2.5 rounded-full", s.dot)} aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-[220px_1fr]">
        <div>
          <BodyMap side={side} selected={picked} onSelect={(g) => setPicked((p) => (p === g ? null : g))} tones={tones} notes={notes} className="max-w-[200px]" />
          <div className="mt-3 flex justify-center gap-1 rounded-full bg-ink/[0.05] p-1 text-sm">
            {(["front", "back"] as const).map((s) => (
              <button key={s} type="button" onClick={() => setSide(s)} aria-pressed={side === s} className={cn("flex-1 rounded-full px-3 py-1.5 font-medium capitalize transition", side === s ? "bg-surface text-foreground shadow" : "text-muted-foreground")}>
                {s}
              </button>
            ))}
          </div>
        </div>
        <ul className="space-y-2">
          {sorted.map((g) => (
            <li key={g.group} className={cn("rounded-2xl border p-3 transition", picked === g.group ? "border-primary/50 bg-primary/[0.06]" : "border-ink/[0.07]")}>
              <button type="button" className="w-full text-left" onClick={() => setPicked((p) => (p === g.group ? null : (g.group as MuscleGroup)))} aria-expanded={picked === g.group}>
                <span className="flex items-center gap-3">
                  <span className={cn("size-2.5 shrink-0 rounded-full", STATUS[g.status].dot)} aria-hidden />
                  <span className="flex-1 font-semibold">{GROUP_LABEL[g.group]}</span>
                  <span className="text-sm text-muted-foreground">{STATUS[g.status].label}</span>
                  <span className="w-11 text-right text-sm font-semibold tabular-nums">{g.recovered}%</span>
                </span>
                <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <FillBar percent={g.recovered} className={cn("h-full rounded-full", STATUS[g.status].bar)} />
                </span>
              </button>
              {picked === g.group && (
                <ul className="slide-in mt-2 space-y-1 text-sm text-muted-foreground">
                  {g.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                  {g.sets7 > 0 && <li>{g.sets7} hard sets in the last 7 days.</li>}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

const TREND: Record<TrendStatus, { icon: LucideIcon; tone: string; label: string }> = {
  up: { icon: ArrowUpRight, tone: "text-primary bg-primary/15", label: "Improving" },
  steady: { icon: ArrowRight, tone: "text-sky-300 bg-sky-400/15", label: "Steady" },
  down: { icon: ArrowDownRight, tone: "text-amber-300 bg-amber-300/15", label: "Slipping" },
  no_data: { icon: Minus, tone: "text-muted-foreground bg-ink/[0.06]", label: "Not enough data" },
};

/** Strength, consistency, body, goal and nutrition: one tile each, with how it's trending. */
export function ProgressScorecardCard({ progress, disclaimer }: { progress: ProgressScorecard; disclaimer: string }) {
  const tiles: { key: string; title: string; icon: LucideIcon; section: ScoreSection; extra?: React.ReactNode }[] = [
    { key: "strength", title: "Strength", icon: TrendingUp, section: progress.strength },
    { key: "consistency", title: "Consistency", icon: Dumbbell, section: progress.consistency },
    { key: "body", title: "Body measurements", icon: Ruler, section: progress.body },
    {
      key: "goal",
      title: "Goal",
      icon: Scale,
      section: progress.goal,
      extra:
        progress.goal.percent != null ? (
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-ink/10">
            <FillBar percent={progress.goal.percent} className="h-full rounded-full bg-primary" />
          </span>
        ) : null,
    },
    { key: "nutrition", title: "Nutrition adherence", icon: Salad, section: progress.nutrition },
  ];
  return (
    <section aria-labelledby="scorecard">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-accent-text uppercase">Progress intelligence</p>
          <h2 id="scorecard" className="font-display mt-1 text-2xl font-semibold">
            Your trends at a glance
          </h2>
        </div>
      </div>
      <Stagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {tiles.map(({ key, title, icon: Icon, section, extra }) => {
          const trend = TREND[section.status];
          const TrendIcon = trend.icon;
          return (
            <StaggerItem key={key} className="min-w-0">
              <Card className="h-full p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Icon className="size-4" aria-hidden />
                    {title}
                  </span>
                  <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.7rem] font-semibold", trend.tone)} title={trend.label}>
                    <TrendIcon className="size-3" aria-hidden />
                    <span className="sr-only sm:not-sr-only">{trend.label}</span>
                  </span>
                </div>
                <p className="mt-3 font-semibold">{section.headline}</p>
                <p className="mt-1 text-sm text-muted-foreground">{section.detail}</p>
                {extra}
              </Card>
            </StaggerItem>
          );
        })}
      </Stagger>
      <Disclaimer text={disclaimer} className="mt-3" />
    </section>
  );
}

const INSIGHT_TONE = { good: "bg-primary", watch: "bg-amber-300", habit: "bg-sky-300" };

/** The week's food logging: consistency, averages against goals and what changed. */
export function NutritionTrendsCard({ trends, chart = true }: { trends: NutritionTrends; chart?: boolean }) {
  const max = Math.max(trends.goals.calories ?? 0, ...trends.days.map((d) => d.calories), 1);
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-accent-text uppercase">Nutrition trends</p>
          <h2 className="font-display mt-1 text-2xl font-semibold">Your last 7 days</h2>
        </div>
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <BatteryMedium className="size-4" aria-hidden />
          {trends.consistentWeeks} of 4 weeks logged on 4+ days
        </p>
      </div>
      {chart && (
      <div className="mt-5 flex h-24 items-end gap-2" role="img" aria-label={`Calories per day: ${trends.days.map((d) => `${d.day} ${d.calories}`).join(", ")}`}>
        {trends.days.map((d) => (
          <div key={d.day} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="relative flex h-20 w-full items-end overflow-hidden rounded-lg bg-ink/[0.05]">
              {trends.goals.calories ? <span className="absolute inset-x-0 border-t border-dashed border-ink/25" style={{ bottom: `${(trends.goals.calories / max) * 100}%` }} aria-hidden /> : null}
              <span className={cn("w-full rounded-lg transition-[height] duration-700", d.logged ? "bg-primary/70" : "bg-transparent")} style={{ height: `${(d.calories / max) * 100}%` }} />
            </div>
            <span className="text-[0.7rem] text-muted-foreground">{new Date(`${d.day}T12:00:00`).toLocaleDateString("en", { weekday: "narrow" })}</span>
          </div>
        ))}
      </div>
      )}
      <ul className="mt-5 space-y-3">
        {trends.insights.map((i) => (
          <li key={i.title} className="flex gap-3">
            <span className={cn("mt-2 size-2 shrink-0 rounded-full", INSIGHT_TONE[i.kind])} aria-hidden />
            <span>
              <span className="block font-semibold">{i.title}</span>
              <span className="block text-sm text-muted-foreground">{i.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** Loads the intelligence and shows today's focus; nothing while it loads or if it fails. */
export function TodayFocusSection({ memberId, compact }: { memberId?: string; compact?: boolean }) {
  const { data } = useIntelligence(memberId);
  return data ? <TodayFocus data={data} compact={compact} /> : null;
}

/** Loads the intelligence and shows the progress scorecard. */
export function ProgressScorecardSection({ memberId }: { memberId?: string }) {
  const { data } = useIntelligence(memberId);
  return data ? <ProgressScorecardCard progress={data.progress} disclaimer={data.disclaimer} /> : null;
}

/** A client's recovery and today's suggestions, read-only, for their trainer or the owner. */
export function ClientRecoverySection({ memberId }: { memberId: string }) {
  const { data } = useIntelligence(memberId);
  if (!data) return null;
  return (
    <section aria-labelledby="client-recovery" className="mb-6">
      <h2 id="client-recovery" className="font-display mb-4 text-3xl font-semibold">
        Recovery and today
      </h2>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <TodayFocus data={data} links={false} />
        <MuscleRecoveryCard groups={data.recovery.groups} />
      </div>
    </section>
  );
}
