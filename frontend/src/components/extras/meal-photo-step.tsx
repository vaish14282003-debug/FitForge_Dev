"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lock, RotateCcw, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { usePhotoEngine, useReadMealPhoto } from "@/hooks/use-ai";
import { sureness, type Guess } from "@/lib/food-photo";
import { readFoodPhoto, shrinkPhoto, type ReaderProgress } from "@/lib/food-photo-reader";
import type { MealReading } from "@/lib/meal-breakdown";
import { cn } from "@/lib/utils";

export type PhotoResult = {
  /** What was picked, as a meal description ("Idli, Coconut chutney, 2 rotis"). */
  text: string;
  /** The server engine's reading of the picked foods, when one read the photo. */
  reading: MealReading | null;
  /** Whether the first guess was among the picked foods (for measuring photo accuracy). */
  keptTopGuess: boolean;
};

type Shown = { name: string; confidence: number | null; food?: MealReading["foods"][number] };
type State = { stage: "reading"; progress: ReaderProgress | null } | { stage: "ready"; shown: Shown[]; reading: MealReading | null } | { stage: "error"; message: string };

const mb = (bytes: number) => Math.round(bytes / 1_000_000);

/**
 * Photo of a meal → the foods it probably shows. The person ticks what's really on the plate (and
 * can add anything missed); nutrition is worked out afterwards from the food list, never from the
 * photo. With no server engine the photo is read on the device and never uploaded.
 */
export function MealPhotoStep({ photo, onBack, onDone }: { photo: File; onBack: () => void; onDone: (result: PhotoResult) => void }) {
  const [url] = useState(() => URL.createObjectURL(photo));
  const [state, setState] = useState<State>({ stage: "reading", progress: null });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [extra, setExtra] = useState("");
  const engine = usePhotoEngine();
  const readOnServer = useReadMealPhoto();
  const started = useRef(false);

  useEffect(() => () => URL.revokeObjectURL(url), [url]);

  useEffect(() => {
    // Wait until we know whether the server can read photos; read once.
    if (engine.isPending || started.current) return;
    started.current = true;
    (async () => {
      if (engine.data) {
        try {
          const reading = await readOnServer.mutateAsync(await shrinkPhoto(photo));
          if (reading.foods.length) {
            setState({ stage: "ready", reading, shown: reading.foods.map((f) => ({ name: f.name, confidence: null, food: f })) });
            setPicked(new Set(reading.foods.map((f) => f.name)));
            return;
          }
        } catch {
          // Falls through to reading it on the device.
        }
      }
      try {
        const { guesses, preselected } = await readFoodPhoto(photo, (progress) => setState({ stage: "reading", progress }));
        setState({ stage: "ready", reading: null, shown: guesses.map((g: Guess) => ({ name: g.name, confidence: g.confidence })) });
        setPicked(new Set(preselected));
      } catch (error) {
        setState({ stage: "error", message: error instanceof Error ? error.message : "The photo couldn't be read." });
      }
    })();
  }, [engine.isPending, engine.data, photo, readOnServer]);

  function toggle(name: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  function finish() {
    if (state.stage !== "ready") return;
    const chosen = state.shown.filter((s) => picked.has(s.name));
    const describe = (s: Shown) => (s.food?.quantity ? `${s.food.quantity} ${s.name}` : s.name);
    const text = [...chosen.map(describe), extra.trim()].filter(Boolean).join(", ").slice(0, 80);
    const extraFoods = extra.trim() ? [{ name: extra.trim(), quantity: null, unit: null, size: null, without: [], ingredients: [] }] : [];
    onDone({
      text,
      reading: state.reading ? { foods: [...chosen.map((s) => s.food!), ...extraFoods] } : null,
      keptTopGuess: !!state.shown[0] && picked.has(state.shown[0].name),
    });
  }

  const onDevice = !engine.data;
  return (
    <div className="space-y-5">
      <div className="relative overflow-hidden rounded-2xl bg-ink/[0.05]">
        {/* eslint-disable-next-line @next/next/no-img-element -- a local photo, not a site image */}
        <img src={url} alt="Your meal photo" className="max-h-56 w-full object-cover" />
        {state.stage === "reading" && <span className="qr-scan pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-linear-to-b from-primary/0 via-primary/25 to-primary/0" aria-hidden />}
      </div>

      {state.stage === "reading" && <ReadingStatus progress={state.progress} onDevice={onDevice} />}

      {state.stage === "error" && (
        <div role="alert" className="space-y-3">
          <p className="text-sm text-amber-200">{state.message}</p>
          <Button variant="outline" onClick={onBack}>
            <RotateCcw className="size-4" aria-hidden />
            Describe it instead
          </Button>
        </div>
      )}

      {state.stage === "ready" && (
        <>
          <fieldset>
            <legend className="text-lg font-semibold">What&apos;s on your plate?</legend>
            <p className="mt-1 text-sm text-muted-foreground">
              {state.reading ? "Here's what the AI reader saw. Untick anything that's wrong." : "Our best guesses from the photo. Tick everything that's really there."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {state.shown.map((s) => {
                const on = picked.has(s.name);
                return (
                  <button
                    key={s.name}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(s.name)}
                    className={cn(
                      "pop-in inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-semibold transition",
                      on ? "border-primary bg-primary/15 text-foreground" : "border-ink/10 text-muted-foreground hover:border-ink/25 hover:text-foreground",
                    )}
                  >
                    <span className={cn("grid size-4 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-ink/30")} aria-hidden>
                      {on && <Check className="size-3" />}
                    </span>
                    {s.food?.quantity ? `${s.food.quantity} × ${s.name}` : s.name}
                    {s.confidence != null && (
                      <span className="text-xs font-normal text-muted-foreground">
                        {sureness(s.confidence)} · {Math.round(s.confidence * 100)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <Field label="Anything else?" htmlFor="f-extra" hint="Something missing or wrong? Type it, e.g. 2 rotis, salad.">
            <Input id="f-extra" value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={60} autoComplete="off" />
          </Field>
        </>
      )}

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Lock className="size-3.5 shrink-0" aria-hidden />
        {onDevice ? "Your photo is read on this device and never uploaded." : "Your photo goes to FitForge's AI reader to name the foods, and isn't stored."} Nutrition comes from FitForge&apos;s food list once you confirm.
      </p>

      <div className="sheet-actions flex justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden />
          Back
        </Button>
        <Button onClick={finish} disabled={state.stage !== "ready" || (picked.size === 0 && !extra.trim())}>
          Continue
          <ArrowRight className="size-4" aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function ReadingStatus({ progress, onDevice }: { progress: ReaderProgress | null; onDevice: boolean }) {
  if (progress?.stage === "download") {
    const pct = Math.round((progress.loaded / progress.total) * 100);
    return (
      <div role="status" className="space-y-2">
        <p className="text-sm font-medium">Getting the photo reader ready: one-time download</p>
        <div className="h-2 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-muted-foreground">
          {mb(progress.loaded)} of {mb(progress.total)} MB. Wi-Fi is best. After this, photos are read in a second, even offline.
        </p>
      </div>
    );
  }
  return (
    <p role="status" className="flex items-center gap-2 text-sm font-medium">
      <ScanSearch className="size-4 animate-pulse text-accent-text" aria-hidden />
      {progress?.stage === "read" || !onDevice ? "Looking at your food…" : "Starting the photo reader…"}
    </p>
  );
}
