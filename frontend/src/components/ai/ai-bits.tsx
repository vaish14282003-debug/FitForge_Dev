"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useAiEngine, type AiEngine } from "@/hooks/use-ai";
import { cn } from "@/lib/utils";

/** The AI coach's orb. `thinking` quickens it while an answer is being written. */
export function AiOrb({ className, thinking = false }: { className?: string; thinking?: boolean }) {
  return <span aria-hidden className={cn("ai-orb inline-block size-10 shrink-0", className)} data-thinking={thinking} />;
}

// Says who wrote an answer when it isn't a cloud AI model.
const ENGINE_CHIP: Partial<Record<AiEngine, { label: string; title: string }>> = {
  free: { label: "Built-in · free", title: "Worked out by FitForge's built-in coach from your own data. Free, no AI service involved." },
  ollama: { label: "Local AI · free", title: "Written by a free AI model running on this server (Ollama). It can make mistakes." },
};

/** Small "AI" label for anything the coach wrote, so it's never mistaken for the trainer's words. */
export function AiBadge({ className, children = "AI coach", chat = false }: { className?: string; children?: React.ReactNode; chat?: boolean }) {
  const engine = useAiEngine(chat ? "chat" : "cards");
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={cn("inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-accent-text ring-1 ring-primary/25", className)}>
        <Sparkles className="size-3.5" aria-hidden />
        {children}
      </span>
      {engine && ENGINE_CHIP[engine] && (
        <span className="rounded-full bg-ink/[0.06] px-2.5 py-1 text-xs font-bold text-muted-foreground ring-1 ring-ink/10" title={ENGINE_CHIP[engine].title}>
          {ENGINE_CHIP[engine].label}
        </span>
      )}
    </span>
  );
}

/** Shown while the coach works: rotating status lines over shimmering placeholders. */
export function AiThinking({ steps, lines = 4 }: { steps: string[]; lines?: number }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setStep((s) => (s + 1) % steps.length), 2200);
    return () => clearInterval(timer);
  }, [steps.length]);
  return (
    <div role="status" aria-live="polite">
      <p className="flex items-center gap-3 text-sm font-medium">
        <AiOrb className="size-6" thinking />
        <span key={step} className="animate-fade-in">
          {steps[step]}
        </span>
      </p>
      <div className="mt-5 space-y-3" aria-hidden>
        {Array.from({ length: lines }, (_, i) => (
          <div key={i} className="ai-shimmer h-3.5 rounded-full" style={{ width: `${92 - i * 13}%`, animationDelay: `${i * 0.12}s` }} />
        ))}
      </div>
    </div>
  );
}

/** "Generated 3 minutes ago" style stamp. */
export function generatedAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
