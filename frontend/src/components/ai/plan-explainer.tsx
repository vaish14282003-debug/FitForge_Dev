"use client";

import { ArrowRightLeft, Lightbulb, RefreshCw, TrendingUp, Wand2 } from "lucide-react";
import { Stagger, StaggerItem } from "@/components/motion/stagger";
import { Button } from "@/components/ui/button";
import { useAiStatus, useExplainPlan, usePlanExplanation } from "@/hooks/use-ai";
import type { PlanExplanation } from "@/lib/types";
import { AiBadge, AiOrb, AiThinking, generatedAgo } from "./ai-bits";

const STEPS = ["Reading your plan…", "Mapping the muscles each day trains…", "Working out the reasoning…", "Finding good swaps…"];

/**
 * "Why this plan?": the AI coach explains a workout plan. Nothing is generated until someone asks;
 * the answer is saved and shown again until the plan changes.
 */
export function PlanExplainer({ planId }: { planId: string }) {
  const status = useAiStatus();
  const saved = usePlanExplanation(planId, status.data === true);
  const explain = useExplainPlan(planId);
  if (status.data !== true) return null;

  const explanation = saved.data;
  return (
    <section aria-labelledby="plan-ai" className="ai-border mb-6 rounded-3xl">
      <div className="rounded-3xl bg-linear-to-br from-primary/[0.08] via-ink/[0.02] to-transparent p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AiOrb className="size-12" thinking={explain.isPending} />
            <div>
              <AiBadge />
              <h2 id="plan-ai" className="font-display mt-2 text-2xl font-semibold">
                Why this plan works
              </h2>
            </div>
          </div>
          {explanation && !explain.isPending ? (
            <Button variant="ghost" size="sm" onClick={() => explain.mutate()} className="text-muted-foreground">
              <RefreshCw className="size-4" aria-hidden />
              Explain again
            </Button>
          ) : null}
        </div>

        <div className="mt-6">
          {explain.isPending ? (
            <AiThinking steps={STEPS} />
          ) : explanation ? (
            <ExplanationBody data={explanation.data} generatedAt={explanation.generatedAt} />
          ) : saved.isPending ? null : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
                Get a plain-language walkthrough: what each day is for, why the sets and reps are set this way, how to progress, and swaps for busy equipment.
              </p>
              <Button onClick={() => explain.mutate()}>
                <Wand2 className="size-4" aria-hidden />
                Explain this plan
              </Button>
            </div>
          )}
          {explain.isError ? <p className="mt-4 text-sm text-destructive">{explain.error.message}</p> : null}
        </div>
      </div>
    </section>
  );
}

function ExplanationBody({ data, generatedAt }: { data: PlanExplanation; generatedAt: string }) {
  return (
    <div className="space-y-8">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <p className="text-lg leading-relaxed">{data.summary}</p>
        <p className="rounded-2xl bg-ink/[0.04] p-4 text-sm leading-relaxed text-muted-foreground">
          <span className="mb-1 block text-xs font-semibold tracking-wide text-accent-text uppercase">Your goal</span>
          {data.goalFit}
        </p>
      </div>

      {data.weeklyStructure.length > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-semibold text-muted-foreground">Your week</h3>
          <Stagger as="ol" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.weeklyStructure.map((d, i) => (
              <StaggerItem as="li" key={i} className="rounded-2xl border border-ink/10 bg-ink/[0.03] p-4">
                <p className="flex items-center gap-2">
                  <span className="grid size-7 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                  <span className="font-semibold">{d.day}</span>
                </p>
                <p className="mt-2 text-sm font-medium text-accent-text">{d.focus}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{d.why}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {data.principles.length > 0 && (
          <div>
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
              <Lightbulb className="size-4 text-accent-text" aria-hidden />
              The thinking behind it
            </h3>
            <ul className="space-y-3">
              {data.principles.map((p, i) => (
                <li key={i}>
                  <p className="font-semibold">{p.title}</p>
                  <p className="text-sm leading-relaxed text-muted-foreground">{p.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <TrendingUp className="size-4 text-accent-text" aria-hidden />
            How to progress
          </h3>
          <p className="text-sm leading-relaxed">{data.progression}</p>
          {data.tips.length > 0 && (
            <ul className="mt-4 space-y-2">
              {data.tips.map((tip, i) => (
                <li key={i} className="flex gap-2 text-sm leading-relaxed text-muted-foreground">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                  {tip}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {data.alternatives.length > 0 && (
        <div>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <ArrowRightLeft className="size-4 text-accent-text" aria-hidden />
            If the equipment is busy
          </h3>
          <ul className="divide-y divide-ink/5 rounded-2xl border border-ink/10">
            {data.alternatives.map((a, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-sm">
                <span className="font-medium">{a.exercise}</span>
                <ArrowRightLeft className="size-3.5 text-muted-foreground" aria-label="swap for" />
                <span className="font-semibold text-accent-text">{a.swapFor}</span>
                <span className="w-full text-muted-foreground sm:w-auto sm:flex-1">{a.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Written by the AI coach {generatedAgo(generatedAt)} from this plan. Your trainer has the final say; ask them before changing anything.
      </p>
    </div>
  );
}
