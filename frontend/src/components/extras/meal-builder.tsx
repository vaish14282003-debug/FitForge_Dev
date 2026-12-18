"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Camera, Check, CircleHelp, Pencil, ShieldCheck, Sparkles, X } from "lucide-react";
import { FormError } from "@/components/auth/auth-card";
import { CountUp } from "@/components/motion/count-up";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useAiEngine, useReadMeal } from "@/hooks/use-ai";
import { useAddFood, useMealAttempt } from "@/hooks/use-extras";
import { estimateMeal, suggestFoods } from "@/lib/food-estimate";
import {
  type Confidence,
  type MealBreakdown,
  type MealDish,
  type MealIngredient,
  breakDownMeal,
  breakDownReading,
  ingredientTotals,
  openQuestions,
  removeDish,
  setAmount,
  summariseMeal,
} from "@/lib/meal-breakdown";
import type { FoodSource, Macros, Meal } from "@/lib/types";
import { MealPhotoStep, type PhotoResult } from "./meal-photo-step";
import { cn } from "@/lib/utils";

type Step = "describe" | "photo" | "portions" | "confirm" | "manual";
type Numbers = Record<keyof Macros, string>;

const STEPS: { value: Step; label: string }[] = [
  { value: "describe", label: "Describe" },
  { value: "portions", label: "Portions" },
  { value: "confirm", label: "Confirm" },
];
const FIELDS = [
  ["calories", "Calories"],
  ["protein", "Protein (g)"],
  ["carbs", "Carbs (g)"],
  ["fat", "Fat (g)"],
] as const;
const EMPTY: Numbers = { calories: "", protein: "", carbs: "", fat: "" };
const CONFIDENCE: Record<Confidence, { label: string; tone: string }> = {
  confirmed: { label: "Portions confirmed", tone: "bg-emerald-500/15 text-emerald-300" },
  partly: { label: "Some portions are typical", tone: "bg-amber-300/15 text-amber-200" },
  rough: { label: "Rough: typical portions", tone: "bg-amber-300/15 text-amber-200" },
  incomplete: { label: "Incomplete", tone: "bg-amber-300/15 text-amber-200" },
};

const num = (v: string) => Number(v) || 0;
const quoted = (names: string[]) => names.map((n) => `"${n}"`).join(", ");

/** Adds a meal in three steps: describe it, confirm the portions that were left out, check the numbers. */
export function MealBuilder({ meal, day, onDone }: { meal: Meal; day: string; onDone: () => void }) {
  const [step, setStep] = useState<Step>("describe");
  const [text, setText] = useState("");
  const [breakdown, setBreakdown] = useState<MealBreakdown | null>(null);
  // The person's own numbers, when they change the estimate (or skip it).
  const [numbers, setNumbers] = useState<Numbers | null>(null);
  const [notice, setNotice] = useState<string>();
  const [photo, setPhoto] = useState<File | null>(null);
  // For the logging report: how the meal was made, the portions asked about, the photo's first guess.
  const [source, setSource] = useState<FoodSource>("describe");
  const [asked, setAsked] = useState(0);
  const [keptTopGuess, setKeptTopGuess] = useState<boolean | null>(null);
  const attempt = useMealAttempt();
  const counted = useRef(false);
  const add = useAddFood();
  const toast = useToast();
  const aiReads = useAiEngine() === "claude";
  const read = useReadMeal();

  const summary = useMemo(() => (breakdown ? summariseMeal(breakdown) : null), [breakdown]);
  const change = (next: MealBreakdown) => {
    setBreakdown(next);
    setNumbers(null);
  };

  // Each step starts at its own heading, for screen readers and keyboards.
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else {
      top.current?.focus({ preventScroll: true });
      top.current?.closest(".dialog-body")?.scrollTo({ top: 0 });
    }
  }, [step]);

  /** Counts one started meal (once per meal), for the logging report. */
  function started() {
    if (counted.current) return;
    counted.current = true;
    attempt.mutate(day);
  }

  function takePhoto(file: File) {
    started();
    setNotice(undefined);
    setPhoto(file);
    setStep("photo");
  }

  function acceptPhoto(result: PhotoResult) {
    setText(result.text);
    setSource("photo");
    setKeptTopGuess(result.keptTopGuess);
    const next = result.reading ? breakDownReading(result.reading) : breakDownMeal(result.text);
    if (next.dishes.length === 0) {
      setNotice("Those foods aren't in the food list yet. Try a simpler name, or enter the numbers yourself.");
      setStep("describe");
      return;
    }
    begin(next);
  }

  function begin(next: MealBreakdown) {
    change(next);
    setAsked(openQuestions(next).length);
    setStep(openQuestions(next).length ? "portions" : "confirm");
  }

  async function review() {
    setNotice(undefined);
    started();
    setSource("describe");
    setKeptTopGuess(null);
    let next = breakDownMeal(text);
    if (aiReads) {
      try {
        const byAi = breakDownReading(await read.mutateAsync(text.trim()));
        if (byAi.dishes.length) next = byAi;
      } catch {
        setNotice("The AI reader isn't available right now, so FitForge read this meal itself.");
      }
    }
    if (next.dishes.length === 0) {
      setNotice("That isn't in the food list yet. Try a simpler name, or enter the numbers yourself.");
      return;
    }
    begin(next);
  }

  function save(values: Macros, how: FoodSource = source) {
    const name = text.trim();
    const quality =
      how === "manual"
        ? { source: how }
        : {
            source: how,
            portionsAsked: asked,
            portionsConfirmed: Math.max(0, asked - (breakdown ? openQuestions(breakdown).length : 0)),
            ...(how === "photo" && keptTopGuess !== null ? { photoGuessKept: keptTopGuess } : {}),
          };
    add.mutate({ day, meal, name, ...values, ...quality }, { onSuccess: () => (toast({ title: `${name} logged`, description: `${Math.round(values.calories)} kcal` }), onDone()) });
  }

  if (step === "manual") {
    const values = numbers ?? EMPTY;
    return (
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save({ calories: num(values.calories), protein: num(values.protein), carbs: num(values.carbs), fat: num(values.fat) }, "manual");
        }}
      >
        <Field label="Food" htmlFor="f-name">
          <Input id="f-name" value={text} onChange={(e) => setText(e.target.value)} maxLength={80} autoFocus />
        </Field>
        <NumberFields values={values} onChange={setNumbers} />
        <FormError message={add.error?.message} />
        <div className="sheet-actions flex justify-between gap-2">
          <Button variant="ghost" onClick={() => (setNumbers(null), setStep("describe"))}>
            <ArrowLeft className="size-4" aria-hidden />
            Back
          </Button>
          <Button type="submit" loading={add.isPending} disabled={!text.trim() || !values.calories.trim()}>
            Add food
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div ref={top} tabIndex={-1} role="group" aria-label={STEPS.find((s) => s.value === step)?.label} className="space-y-5 outline-none">
      <StepBar step={step} />

      {step === "describe" && (
        <DescribeStep
          text={text}
          onChange={(v) => (setText(v), setNotice(undefined))}
          loading={read.isPending}
          notice={notice}
          onNext={review}
          onPhoto={takePhoto}
          onManual={() => (setNumbers(null), setStep("manual"))}
        />
      )}

      {step === "photo" && photo && <MealPhotoStep key={photo.name + photo.lastModified} photo={photo} onBack={() => setStep("describe")} onDone={acceptPhoto} />}

      {step === "portions" && breakdown && summary && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold">Let&apos;s confirm your portions</h3>
            <p className="mt-1 text-sm text-muted-foreground">Pick what&apos;s closest. Dashed choices are typical portions we&apos;ll use if you skip them.</p>
          </div>
          {notice && <p className="text-sm text-amber-200">{notice}</p>}
          <ul className="divide-y divide-ink/10">
            {breakdown.dishes.map((dish) => (
              <DishPortions
                key={dish.id}
                dish={dish}
                onAmount={(id, grams) => change(setAmount(breakdown, id, grams))}
                onRemove={breakdown.dishes.length > 1 ? () => change(removeDish(breakdown, dish.id)) : undefined}
              />
            ))}
          </ul>
          <Unmatched names={breakdown.unmatched} />
          <div className="sheet-actions flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground" aria-live="polite">
              About <span className="text-base font-semibold text-foreground tabular-nums">{summary.calories} kcal</span> so far
            </p>
            <div className="flex gap-2 max-sm:w-full max-sm:justify-between">
              <Button variant="ghost" onClick={() => setStep("describe")}>
                <ArrowLeft className="size-4" aria-hidden />
                Back
              </Button>
              <Button className="whitespace-nowrap" onClick={() => setStep("confirm")}>
                See nutrition
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === "confirm" && breakdown && summary && (
        <ConfirmStep
          breakdown={breakdown}
          summary={summary}
          numbers={numbers}
          onNumbers={setNumbers}
          notice={notice}
          saving={add.isPending}
          error={add.error?.message}
          onBack={() => setStep(breakdown.dishes.some((d) => d.ingredients.some((i) => i.options.length)) ? "portions" : "describe")}
          onSave={() =>
            save(
              numbers
                ? { calories: num(numbers.calories), protein: num(numbers.protein), carbs: num(numbers.carbs), fat: num(numbers.fat) }
                : { calories: summary.calories, protein: summary.protein, carbs: summary.carbs, fat: summary.fat },
            )
          }
        />
      )}
    </div>
  );
}

function StepBar({ step }: { step: Step }) {
  const at = STEPS.findIndex((s) => s.value === (step === "photo" ? "describe" : step));
  return (
    <ol className="flex gap-2">
      {STEPS.map((s, i) => (
        <li key={s.value} aria-current={i === at ? "step" : undefined} className="flex-1">
          <span className="block h-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
            <span className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: i <= at ? "100%" : "0%" }} />
          </span>
          <span className={cn("mt-1.5 block text-xs font-medium transition-colors", i === at ? "text-foreground" : "text-muted-foreground")}>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}

type DescribeProps = { text: string; onChange: (v: string) => void; loading: boolean; notice?: string; onNext: () => void; onPhoto: (photo: File) => void; onManual: () => void };

function DescribeStep({ text, onChange, loading, notice, onNext, onPhoto, onManual }: DescribeProps) {
  const camera = useRef<HTMLInputElement>(null);
  const found = useMemo(() => estimateMeal(text), [text]);
  const suggestions = useMemo(() => {
    const lastPart = text.split(/,|\band\b|\bwith\b|\+/i).at(-1) ?? "";
    return estimateMeal(lastPart).items.length ? [] : suggestFoods(text);
  }, [text]);

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() && !loading) onNext();
      }}
    >
      <button
        type="button"
        onClick={() => camera.current?.click()}
        className="group flex w-full items-center gap-4 rounded-2xl border border-dashed border-primary/40 bg-primary/[0.06] p-4 text-left transition hover:border-primary hover:bg-primary/10"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground transition group-hover:scale-105 group-hover:-rotate-6">
          <Camera className="size-6" aria-hidden />
        </span>
        <span>
          <span className="block font-semibold">Snap your plate</span>
          <span className="block text-sm text-muted-foreground">Take or pick a photo and FitForge suggests the foods. You confirm before anything is saved.</span>
        </span>
      </button>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-label="Meal photo"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPhoto(file);
        }}
      />
      <p className="flex items-center gap-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        <span className="h-px flex-1 bg-ink/10" aria-hidden />
        or type it
        <span className="h-px flex-1 bg-ink/10" aria-hidden />
      </p>
      <Field label="What did you eat?" htmlFor="f-name" hint="Type it the way you'd say it. Amounts help, but we'll ask about anything you leave out.">
        <Input id="f-name" value={text} onChange={(e) => onChange(e.target.value)} placeholder="e.g. Paneer bhurji with 2 rotis" autoFocus maxLength={80} autoComplete="off" />
      </Field>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Suggested foods">
          <span className="text-xs text-muted-foreground">Did you mean</span>
          {suggestions.map((name) => (
            <button
              key={name}
              type="button"
              // Replaces the word being typed with the food's name.
              onClick={() => onChange(text.replace(/[a-z][a-z ]*$/i, name.toLowerCase()))}
              className="pop-in rounded-full border border-ink/10 bg-ink/[0.04] px-3 py-1 text-xs font-semibold transition hover:border-primary/40 hover:text-accent-text"
            >
              {name}
            </button>
          ))}
        </div>
      )}
      {found.items.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-text">
            <Sparkles className="size-4" aria-hidden />
            Found
          </span>
          {found.items.map((item, i) => (
            <span key={`${item.food}-${i}`} className="pop-in rounded-full bg-primary/10 px-3 py-1 text-sm ring-1 ring-primary/25">
              {item.food}
              {item.quantityGiven && <span className="text-muted-foreground"> · {item.amount}</span>}
            </span>
          ))}
        </div>
      )}
      {notice && (
        <p role="status" className="text-sm text-amber-200">
          {notice}
        </p>
      )}
      <div className="sheet-actions flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="ghost" size="sm" onClick={onManual}>
          <Pencil className="size-4" aria-hidden />
          Enter the numbers myself
        </Button>
        <Button type="submit" loading={loading} disabled={!text.trim()}>
          Continue
          {!loading && <ArrowRight className="size-4" aria-hidden />}
        </Button>
      </div>
    </form>
  );
}

function DishPortions({ dish, onAmount, onRemove }: { dish: MealDish; onAmount: (id: string, grams: number) => void; onRemove?: () => void }) {
  const asked = dish.ingredients.filter((i) => i.options.length > 0);
  const rest = dish.ingredients.filter((i) => i.options.length === 0);
  return (
    <li className="slide-in py-5 first:pt-1">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">
          {dish.name} <span className="text-sm font-normal text-muted-foreground">· {dish.amount}</span>
        </p>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${dish.name}`}
            className="-mt-1 -mr-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-ink/10 hover:text-foreground"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </div>
      {asked.map((i) => (
        <PortionPicker key={i.id} ingredient={i} unit={dish.unit} sole={dish.ingredients.length === 1} onAmount={(g) => onAmount(i.id, g)} />
      ))}
      {rest.length > 0 && dish.ingredients.length > 1 && (
        <p className="mt-3 text-xs text-muted-foreground">
          Also counted: {rest.map((i) => `${i.name.toLowerCase()} (${ingredientTotals(i).grams} g)`).join(", ")}
        </p>
      )}
    </li>
  );
}

function PortionPicker({ ingredient, unit, sole, onAmount }: { ingredient: MealIngredient; unit: string; sole: boolean; onAmount: (grams: number) => void }) {
  // What's being typed in the grams box, until they leave it.
  const [draft, setDraft] = useState<string | null>(null);
  const open = ingredient.source === "typical";
  const label = sole ? "How much?" : ingredient.name;
  const each = ingredient.servings === 1 ? "" : `per ${unit}`;
  return (
    <div className="mt-3" role="group" aria-label={`${ingredient.name} ${each}`.trim()}>
      <p className="flex flex-wrap items-center gap-1.5 text-sm">
        <span className="font-medium">{label}</span>
        {each && <span className="text-muted-foreground">{each}</span>}
        {open ? (
          <CircleHelp className="size-3.5 text-amber-200" aria-label="Not confirmed yet" />
        ) : (
          <Check key={ingredient.grams} className="pop-in size-3.5 text-emerald-300" aria-label="Confirmed" />
        )}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {ingredient.options.map((o) => {
          const chosen = Math.abs(o.grams - ingredient.grams) < 0.5;
          return (
            <button
              key={o.label}
              type="button"
              aria-pressed={chosen && !open}
              onClick={() => (setDraft(null), onAmount(o.grams))}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-sm font-medium transition duration-200 active:scale-95",
                chosen && !open && "border-primary bg-primary text-primary-foreground",
                chosen && open && "border-dashed border-primary/60 bg-primary/10",
                !chosen && "border-ink/10 bg-ink/[0.04] text-muted-foreground hover:border-ink/30 hover:text-foreground",
              )}
            >
              {o.label}
              {chosen && open && <span className="sr-only"> (typical)</span>}
            </button>
          );
        })}
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span className="sr-only">
            {ingredient.name} in grams {each}
          </span>
          <Input
            inputMode="decimal"
            value={draft ?? String(Math.round(ingredient.grams))}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const value = e.target.value.replace(/[^\d.]/g, "");
              setDraft(value);
              if (value !== "" && Number(value) <= 2000) onAmount(Number(value));
            }}
            onBlur={() => setDraft(null)}
            className="h-9 w-16 rounded-full px-2 text-center text-sm"
          />
          g
        </label>
      </div>
    </div>
  );
}

function Unmatched({ names }: { names: string[] }) {
  if (names.length === 0) return null;
  return <p className="text-sm text-amber-200">Not in the food list, so not counted: {quoted(names)}. You can add it to the final numbers yourself.</p>;
}

type ConfirmProps = {
  breakdown: MealBreakdown;
  summary: ReturnType<typeof summariseMeal>;
  numbers: Numbers | null;
  onNumbers: (n: Numbers | null) => void;
  notice?: string;
  saving: boolean;
  error?: string;
  onBack: () => void;
  onSave: () => void;
};

function ConfirmStep({ breakdown, summary, numbers, onNumbers, notice, saving, error, onBack, onSave }: ConfirmProps) {
  const confidence = CONFIDENCE[summary.confidence];
  const open = openQuestions(breakdown);
  const own = (): Numbers => ({ calories: String(summary.calories), protein: String(summary.protein), carbs: String(summary.carbs), fat: String(summary.fat) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-semibold">Estimated nutrition</h3>
        <span className={cn("pop-in inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", confidence.tone)}>
          {summary.confidence === "confirmed" ? <ShieldCheck className="size-3.5" aria-hidden /> : <CircleHelp className="size-3.5" aria-hidden />}
          {confidence.label}
        </span>
      </div>
      {notice && <p className="text-sm text-amber-200">{notice}</p>}

      {numbers ? (
        <div className="space-y-2">
          <NumberFields values={numbers} onChange={onNumbers} />
          <button type="button" onClick={() => onNumbers(null)} className="text-sm font-semibold text-accent-text underline-offset-2 hover:underline">
            Use the estimate again
          </button>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(
              [
                ["Calories", summary.calories, ""],
                ["Protein", summary.protein, "g"],
                ["Carbs", summary.carbs, "g"],
                ["Fat", summary.fat, "g"],
              ] as const
            ).map(([label, value, unit], i) => (
              <div key={label} className={cn("rounded-2xl p-3", i === 0 ? "bg-primary text-primary-foreground" : "border border-ink/10 bg-ink/[0.03]")}>
                <dt className={cn("text-xs font-medium", i > 0 && "text-muted-foreground")}>{label}</dt>
                <dd className="font-display text-2xl font-semibold">
                  <CountUp value={Math.round(value)} />
                  {unit && <span className="ml-0.5 text-sm font-normal">{unit}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {open.length > 0 && summary.high > summary.low && (
            <p className="text-sm text-muted-foreground">
              Between <span className="font-semibold text-foreground tabular-nums">{summary.low}</span> and{" "}
              <span className="font-semibold text-foreground tabular-nums">{summary.high} kcal</span>, depending on {open.length === 1 ? "one portion" : `${open.length} portions`} you haven&apos;t
              confirmed.
            </p>
          )}
          <button type="button" onClick={() => onNumbers(own())} className="flex items-center gap-1.5 text-sm font-semibold text-accent-text underline-offset-2 hover:underline">
            <Pencil className="size-3.5" aria-hidden />
            Change the numbers
          </button>
          <details className="group rounded-2xl border border-ink/10 bg-ink/[0.03] px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold">How this was worked out</summary>
            <ul className="mt-3 space-y-1.5 text-sm">
              {breakdown.dishes.flatMap((d) =>
                d.ingredients
                  .filter((i) => i.grams > 0)
                  .map((i) => {
                    const t = ingredientTotals(i);
                    return (
                      <li key={i.id} className="flex items-baseline justify-between gap-3">
                        <span>
                          {i.name} <span className="text-muted-foreground">· {t.grams} g{i.source === "typical" && " (typical)"}</span>
                        </span>
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          {t.calories} kcal · {t.protein} g protein
                        </span>
                      </li>
                    );
                  }),
              )}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Calculated from ingredient weights. Recipe ingredients use USDA FoodData Central values where available; everything else uses typical values.
            </p>
          </details>
        </>
      )}
      <Unmatched names={breakdown.unmatched} />
      <p className="text-xs text-muted-foreground">An estimate, not a lab measurement. Real values depend on ingredients and how the food was cooked.</p>
      <FormError message={error} />
      <div className="sheet-actions flex items-center justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </Button>
        <Button className="whitespace-nowrap" loading={saving} disabled={numbers?.calories.trim() === ""} onClick={onSave}>
          {!saving && <Check className="size-4" aria-hidden />}
          Confirm and add
        </Button>
      </div>
    </div>
  );
}

function NumberFields({ values, onChange }: { values: Numbers; onChange: (n: Numbers) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {FIELDS.map(([k, label]) => (
        <Field key={k} label={label} htmlFor={`f-${k}`}>
          <Input
            id={`f-${k}`}
            inputMode="decimal"
            value={values[k]}
            onChange={(e) => onChange({ ...values, [k]: e.target.value.replace(/[^\d.]/g, "") })}
            placeholder={k === "calories" ? "Required" : "0"}
          />
        </Field>
      ))}
    </div>
  );
}
