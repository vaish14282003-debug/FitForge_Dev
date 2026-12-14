"use client";

import { AlertTriangle, ArrowRight, BrainCircuit, RefreshCw, Trophy } from "lucide-react";
import { FillBar } from "@/components/motion/count-up";
import { Stagger, StaggerItem } from "@/components/motion/stagger";
import { Button } from "@/components/ui/button";
import { useAiStatus, useAnalyseProgress, useProgressInsights } from "@/hooks/use-ai";
import type { ProgressInsights as Insights } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AiBadge, AiOrb, AiThinking, generatedAgo } from "./ai-bits";

const STEPS = ["Reading 12 weeks of workouts…", "Comparing your main lifts…", "Checking muscle balance…", "Planning next steps…"];

const CONSISTENCY = {
  great: { label: "Great consistency", fill: 100 },
  steady: { label: "Steady", fill: 72 },
  patchy: { label: "Patchy", fill: 40 },
  getting_started: { label: "Getting started", fill: 18 },
} as const;

const BALANCE = {
  low: { label: "Low", fill: 28, tone: "bg-amber-300/80" },
  balanced: { label: "Balanced", fill: 62, tone: "bg-primary" },
  high: { label: "High", fill: 92, tone: "bg-[#5fc7a8]" },
} as const;

/**
 * Training progress intelligence: the AI coach reads recent workouts and summarises wins,
 * watch-outs, muscle balance and next steps. Members see their own; trainers a client's.
 */
export function ProgressInsights({ memberId }: { memberId?: string }) {
  const status = useAiStatus();
  const saved = useProgressInsights(memberId, status.data === true);
  const analyse = useAnalyseProgress(memberId);
  if (status.data !== true) return null;

  const insights = saved.data;
  const whose = memberId ? "their" : "your";
  return (
    <section aria-labelledby="progress-ai" className="ai-border rounded-3xl">
      <div className="rounded-3xl bg-linear-to-br from-primary/[0.08] via-ink/[0.02] to-transparent p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AiOrb className="size-12" thinking={analyse.isPending} />
            <div>
              <AiBadge>Progress intelligence</AiBadge>
              <h2 id="progress-ai" className="font-display mt-2 text-2xl font-semibold">
                {insights && !analyse.isPending ? insights.data.headline : `What ${whose} training says`}
              </h2>
            </div>
          </div>
          {insights && !analyse.isPending ? (
            <Button variant="ghost" size="sm" onClick={() => analyse.mutate()} className="text-muted-foreground">
              <RefreshCw className="size-4" aria-hidden />
              Analyse again
            </Button>
          ) : null}
        </div>

        <div className="mt-6">
          {analyse.isPending ? (
            <AiThinking steps={STEPS} lines={5} />
          ) : insights ? (
            <InsightsBody data={insights.data} generatedAt={insights.generatedAt} />
          ) : saved.isPending ? null : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                The AI coach reads {whose} last 12 weeks: consistency, strength trends, personal records and muscle balance, then suggests what to focus on next.
              </p>
              <Button onClick={() => analyse.mutate()}>
                <BrainCircuit className="size-4" aria-hidden />
                Analyse {memberId ? "progress" : "my progress"}
              </Button>
            </div>
          )}
          {analyse.isError ? <p className="mt-4 text-sm text-destructive">{analyse.error.message}</p> : null}
        </div>
      </div>
    </section>
  );
}

function InsightsBody({ data, generatedAt }: { data: Insights; generatedAt: string }) {
  const consistency = CONSISTENCY[data.consistency.rating] ?? CONSISTENCY.steady;
  return (
    <div className="space-y-7">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <p className="text-base leading-relaxed text-muted-foreground">{data.summary}</p>
        <div className="flex items-center gap-4 rounded-2xl bg-ink/[0.04] p-4">
          <Ring percent={consistency.fill} />
          <div>
            <p className="text-sm font-semibold">{consistency.label}</p>
            <p className="text-sm leading-snug text-muted-foreground">{data.consistency.note}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PointList title="Wins" icon={Trophy} tone="text-accent-text" items={data.wins} empty="Keep logging and wins will show up here." />
        <PointList title="Watch out for" icon={AlertTriangle} tone="text-amber-300" items={data.watchouts} empty="Nothing worrying stands out. Nice work." />
      </div>

      {data.muscleBalance.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Muscle balance</h3>
          <Stagger as="ul" className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {data.muscleBalance.map((m) => {
              const b = BALANCE[m.status] ?? BALANCE.balanced;
              return (
                <StaggerItem as="li" key={m.group}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium">{m.group}</span>
                    <span className="text-xs text-muted-foreground">
                      {b.label} · {m.note}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden>
                    <FillBar percent={b.fill} className={cn("h-full rounded-full", b.tone)} />
                  </div>
                </StaggerItem>
              );
            })}
          </Stagger>
        </div>
      )}

      {data.nextSteps.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Next steps</h3>
          <Stagger as="ol" className="grid gap-3 md:grid-cols-2">
            {data.nextSteps.map((s, i) => (
              <StaggerItem as="li" key={i} className="flex gap-3 rounded-2xl border border-ink/10 bg-ink/[0.03] p-4">
                <ArrowRight className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
                <div>
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{s.detail}</p>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Written by the AI coach {generatedAgo(generatedAt)} from logged workouts and weigh-ins. It&apos;s guidance, not medical advice.
      </p>
    </div>
  );
}

function PointList({ title, icon: Icon, tone, items, empty }: { title: string; icon: typeof Trophy; tone: string; items: Insights["wins"]; empty: string }) {
  return (
    <div className="rounded-2xl border border-ink/10 bg-ink/[0.03] p-5">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
        <Icon className={cn("size-4", tone)} aria-hidden />
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {items.map((p, i) => (
            <li key={i}>
              <p className="text-sm font-semibold">{p.title}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{p.detail}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A small activity-style ring (like the rings on a fitness watch). */
function Ring({ percent }: { percent: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 56 56" className="size-14 shrink-0 -rotate-90" aria-hidden>
      <circle cx="28" cy="28" r={r} fill="none" stroke="rgb(255 255 255 / 0.08)" strokeWidth="6" />
      <circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        stroke="var(--primary)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - percent / 100)}
        style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(0.16, 1, 0.3, 1)" }}
      />
    </svg>
  );
}
