"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tilt } from "@/components/motion/tilt";
import { CountUp } from "@/components/motion/count-up";
import { CardTopper, EmptyStatePeek, TitleOrnament } from "@/components/festive/festive-touches";
import { cn } from "@/lib/utils";

type StatCardProps = {
  label: string;
  /** Leave undefined for features that are not built yet. */
  value?: string | number;
  icon: LucideIcon;
  index?: number;
  /** Solid red card for the one number that matters most on the page. */
  highlight?: boolean;
  /** Shows a placeholder instead of "Coming soon" while the value loads. */
  loading?: boolean;
  /** Small line under the value, e.g. a unit or context. */
  hint?: string;
};

export function StatCard({ label, value, icon: Icon, index = 0, highlight = false, loading = false, hint }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: "easeOut" }}
      className="h-full"
    >
      <Tilt className="h-full">
        <Card
          className={cn(
            "group relative h-full overflow-hidden transition duration-300 hover:-translate-y-0.5",
            highlight
              ? "border-transparent bg-linear-to-br from-primary to-primary-deep text-primary-foreground shadow-[0_20px_50px_-20px_var(--primary)]"
              : "hover:border-ink/20",
          )}
        >
          <CardTopper />
          <div className="flex items-start justify-between gap-3">
            <CardTitle className={highlight ? "text-primary-foreground/85" : undefined}>{label}</CardTitle>
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-2xl transition duration-300 group-hover:scale-110 group-hover:-rotate-6",
                highlight ? "bg-primary-foreground/15 text-primary-foreground" : "bg-primary/10 text-accent-text",
              )}
            >
              <Icon className="size-[18px]" aria-hidden />
            </span>
          </div>
          {loading ? (
            <Skeleton className={cn("mt-4 h-10 w-24", highlight && "bg-ink/20")} />
          ) : value === undefined ? (
            <p className="mt-4 inline-flex rounded-full border border-ink/10 bg-ink/5 px-3 py-1 text-xs font-medium text-muted-foreground">
              Coming soon
            </p>
          ) : (
            <p
              className={cn(
                "font-display mt-3 font-semibold tracking-tight",
                // Numbers get the big treatment; names wrap instead of being cut off.
                typeof value === "number" ? "text-4xl sm:text-5xl" : "line-clamp-2 text-2xl leading-tight sm:text-3xl",
              )}
            >
              {typeof value === "number" ? <CountUp value={value} decimals={Number.isInteger(value) ? 0 : 1} /> : value}
            </p>
          )}
          {hint && !loading ? (
            <p className={cn("mt-1 text-sm", highlight ? "text-primary-foreground/80" : "text-muted-foreground")}>{hint}</p>
          ) : null}
        </Card>
      </Tilt>
    </motion.div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: React.ReactNode }) {
  return (
    <Card className="flex flex-col items-center gap-3 py-14 text-center">
      <span className="ring-breathe float-soft relative grid size-14 place-items-center rounded-2xl bg-primary/10 text-accent-text ring-1 ring-primary/20">
        <Icon className="size-6" aria-hidden />
        <EmptyStatePeek />
      </span>
      <p className="font-display text-2xl font-semibold">{title}</p>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{children}</p>
    </Card>
  );
}

type PageHeaderProps = { title: React.ReactNode; subtitle?: string; eyebrow?: string; actions?: React.ReactNode };

export function PageHeader({ title, subtitle, eyebrow, actions }: PageHeaderProps) {
  return (
    <header className="animate-fade-up mb-10 flex flex-wrap items-end justify-between gap-6">
      <div>
        {eyebrow ? (
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-ink/10 bg-ink/5 px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="live-dot size-1.5 rounded-full bg-primary" aria-hidden />
            {eyebrow}
          </p>
        ) : null}
        <PageTitle>
          {title}
          <TitleOrnament />
        </PageTitle>
        {subtitle ? <p className="mt-3 max-w-xl text-base text-muted-foreground">{subtitle}</p> : null}
      </div>
      {actions}
    </header>
  );
}

// The page title swings up into place in 3D, like a sign flipping upright. Plain with "reduce motion".
function PageTitle({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.h1
      className="font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl"
      initial={reduce ? false : { opacity: 0, rotateX: -70, y: 18 }}
      animate={{ opacity: 1, rotateX: 0, y: 0 }}
      transition={{ type: "spring", stiffness: 110, damping: 16, delay: 0.08 }}
      style={reduce ? undefined : { transformPerspective: 800, transformOrigin: "50% 100%" }}
    >
      {children}
    </motion.h1>
  );
}
