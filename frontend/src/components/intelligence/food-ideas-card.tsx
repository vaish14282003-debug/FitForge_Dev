"use client";

import { useSyncExternalStore } from "react";
import { Lightbulb } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useIntelligence } from "@/hooks/use-extras";
import { foodIdeas, type Diet } from "@/lib/food-ideas";
import { cn } from "@/lib/utils";
import { NutritionTrendsCard } from "./intelligence-cards";

// The diet choice stays on this device; it only filters suggestions.
const KEY = "ff-diet";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb));
const readDiet = (): Diet => {
  const v = typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
  return v === "veg" || v === "egg" ? v : "any";
};
function setDiet(diet: Diet) {
  window.localStorage.setItem(KEY, diet);
  listeners.forEach((cb) => cb());
}

const DIETS: { value: Diet; label: string }[] = [
  { value: "veg", label: "Vegetarian" },
  { value: "egg", label: "Veg + eggs" },
  { value: "any", label: "Anything" },
];

/** Food ideas that fit what's left of today's goals, from the food list's own numbers. */
export function FoodIdeasCard({ proteinLeft, caloriesLeft, eaten, hasGoal }: { proteinLeft: number | null; caloriesLeft: number | null; eaten: string[]; hasGoal: boolean }) {
  const diet = useSyncExternalStore(subscribe, readDiet, () => "any" as Diet);
  const ideas = foodIdeas({ proteinLeft, caloriesLeft, diet, eaten });

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-accent-text uppercase">Food ideas</p>
          <h2 className="font-display mt-1 text-2xl font-semibold">For the rest of today</h2>
        </div>
        <div className="flex gap-1 rounded-full bg-ink/[0.05] p-1 text-xs" role="group" aria-label="What you eat">
          {DIETS.map((d) => (
            <button key={d.value} type="button" aria-pressed={diet === d.value} onClick={() => setDiet(d.value)} className={cn("rounded-full px-2.5 py-1 font-medium transition", diet === d.value ? "bg-surface text-foreground shadow" : "text-muted-foreground")}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
      {!hasGoal ? (
        <p className="mt-4 text-sm text-muted-foreground">Set a protein goal (Daily goals, at the top) and FitForge will suggest foods that fit what&apos;s left of it.</p>
      ) : ideas.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">You&apos;re within 10 g of today&apos;s protein goal. Nice work.</p>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted-foreground">
            {proteinLeft} g protein{caloriesLeft != null ? ` and ${caloriesLeft} kcal` : ""} left today. One serving of each:
          </p>
          <ul className="cascade mt-4 space-y-2">
            {ideas.map((i) => (
              <li key={i.name} className="flex items-center gap-3 rounded-2xl border border-ink/[0.07] p-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-accent-text">
                  <Lightbulb className="size-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {i.name} <span className="font-normal text-muted-foreground">· {i.serving}</span>
                  </span>
                  <span className="block text-xs text-muted-foreground">{i.why}</span>
                </span>
                <span className="text-right text-sm tabular-nums">
                  <span className="block font-semibold">{i.protein} g</span>
                  <span className="block text-xs text-muted-foreground">{i.calories} kcal</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Typical values from FitForge&apos;s food list. Real values depend on brand and cooking.</p>
        </>
      )}
    </Card>
  );
}

/** Nutrition trends and food ideas, side by side on the Nutrition page (today only). */
export function NutritionIntelligence({ eaten }: { eaten: string[] }) {
  const { data } = useIntelligence();
  if (!data) return null;
  const n = data.nutrition;
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <NutritionTrendsCard trends={n} chart={false} />
      <FoodIdeasCard proteinLeft={n.remaining.protein} caloriesLeft={n.remaining.calories} eaten={eaten} hasGoal={!!n.goals.protein} />
    </div>
  );
}
