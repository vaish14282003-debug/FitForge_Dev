"use client";

import { useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { BodyMap, type BodySide } from "@/components/explorer/body-map";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { todayKey, useSaveCheckIn } from "@/hooks/use-extras";
import type { CheckIn, MuscleGroup, SoreGroup } from "@/lib/types";
import { cn } from "@/lib/utils";
import { GROUP_LABEL } from "./intelligence-cards";

const ENERGY = ["Drained", "Low", "Okay", "Good", "Great"];
const SORE_LABEL = ["", "A little", "Sore", "Very sore"];
const SORE_FILL = ["", "fill-amber-200/60", "fill-orange-400/70", "fill-rose-500/80"];
const SORE_CHIP = ["", "bg-amber-200/20 text-amber-100", "bg-orange-400/20 text-orange-200", "bg-rose-500/20 text-rose-200"];
const SORE_GROUPS = new Set(Object.keys(GROUP_LABEL));

/**
 * Today's recovery check-in: energy, sleep (optional) and anything sore, tapped on the body.
 * Takes about 20 seconds; checking in again the same day replaces it.
 */
export function CheckInCard({ current }: { current: CheckIn | null }) {
  const [energy, setEnergy] = useState<number | null>(current?.energy ?? null);
  const [sleep, setSleep] = useState<number | null>(current?.sleepHours ?? null);
  const [sore, setSore] = useState<Map<SoreGroup, number>>(new Map((current?.soreness ?? []).map((s) => [s.group, s.level])));
  const [side, setSide] = useState<BodySide>("front");
  const save = useSaveCheckIn();
  const toast = useToast();

  // Each tap on a muscle steps it up a level, and from "very sore" back to fine.
  function tap(group: MuscleGroup) {
    if (!SORE_GROUPS.has(group)) return;
    setSore((prev) => {
      const next = new Map(prev);
      const level = ((prev.get(group as SoreGroup) ?? 0) + 1) % 4;
      if (level) next.set(group as SoreGroup, level);
      else next.delete(group as SoreGroup);
      return next;
    });
  }

  function submit() {
    save.mutate(
      { day: todayKey(), energy, sleepHours: sleep, soreness: [...sore].map(([group, level]) => ({ group, level: level as 1 | 2 | 3 })) },
      { onSuccess: () => toast({ title: current ? "Check-in updated" : "Checked in", description: "Your readiness and suggestions are updated." }) },
    );
  }

  const tones = Object.fromEntries([...sore].map(([g, l]) => [g, SORE_FILL[l]]));
  const notes = Object.fromEntries([...SORE_GROUPS].map((g) => [g, SORE_LABEL[sore.get(g as SoreGroup) ?? 0] || "not sore"]));

  return (
    <Card id="check-in" className="scroll-mt-24">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">Today&apos;s check-in</h2>
          <p className="mt-1 text-sm text-muted-foreground">{current ? "Done for today. Change anything and save again." : "About 20 seconds. Only you and your trainer see it."}</p>
        </div>
        {current && (
          <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-accent-text">
            <Check className="size-3.5" aria-hidden />
            Done
          </span>
        )}
      </div>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">How&apos;s your energy?</legend>
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {ENERGY.map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={energy === i + 1}
              onClick={() => setEnergy(energy === i + 1 ? null : i + 1)}
              className={cn(
                "rounded-2xl border px-1 py-2.5 text-center text-xs font-medium transition",
                energy === i + 1 ? "picked-lift border-primary bg-primary text-primary-foreground" : "border-ink/10 text-muted-foreground hover:border-ink/25 hover:text-foreground",
              )}
            >
              <span className="font-display block text-lg font-semibold">{i + 1}</span>
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">
          Sleep last night <span className="font-normal text-muted-foreground">(optional)</span>
        </legend>
        <div className="mt-2 flex items-center gap-3">
          <Button variant="ghost" size="icon" aria-label="Less sleep" onClick={() => setSleep((s) => Math.max(0, (s ?? 7.5) - 0.5))}>
            <Minus className="size-4" aria-hidden />
          </Button>
          <output className="font-display w-24 text-center text-2xl font-semibold tabular-nums" aria-live="polite">
            {sleep == null ? "–" : `${sleep} h`}
          </output>
          <Button variant="ghost" size="icon" aria-label="More sleep" onClick={() => setSleep((s) => Math.min(16, (s ?? 6.5) + 0.5))}>
            <Plus className="size-4" aria-hidden />
          </Button>
          {sleep != null && (
            <button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:underline" onClick={() => setSleep(null)}>
              Skip
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className="mt-6">
        <legend className="text-sm font-medium">Anything sore?</legend>
        <p className="text-xs text-muted-foreground">Tap a muscle: once for a little, twice for sore, three times for very sore, again to clear.</p>
        <div className="mt-3 grid items-start gap-4 sm:grid-cols-[180px_1fr]">
          <div>
            <BodyMap side={side} selected={null} onSelect={tap} tones={tones} notes={notes} className="max-w-[170px]" />
            <div className="mt-2 flex gap-1 rounded-full bg-ink/[0.05] p-1 text-sm">
              {(["front", "back"] as const).map((s) => (
                <button key={s} type="button" onClick={() => setSide(s)} aria-pressed={side === s} className={cn("flex-1 rounded-full px-3 py-1 font-medium capitalize transition", side === s ? "bg-surface text-foreground shadow" : "text-muted-foreground")}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap content-start gap-2" aria-live="polite">
            {sore.size === 0 ? (
              <p className="text-sm text-muted-foreground">Nothing sore.</p>
            ) : (
              [...sore].map(([g, l]) => (
                <button key={g} type="button" onClick={() => tap(g)} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", SORE_CHIP[l])} aria-label={`${GROUP_LABEL[g]}: ${SORE_LABEL[l]}. Tap to change.`}>
                  {GROUP_LABEL[g]} · {SORE_LABEL[l]}
                </button>
              ))
            )}
          </div>
        </div>
      </fieldset>

      <Button className="mt-6 w-full sm:w-auto" onClick={submit} loading={save.isPending} disabled={energy == null}>
        {current ? "Update check-in" : "Save check-in"}
      </Button>
      {energy == null && <p className="mt-2 text-xs text-muted-foreground">Pick your energy to save.</p>}
    </Card>
  );
}
