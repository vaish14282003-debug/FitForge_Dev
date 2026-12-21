import { Dumbbell } from "lucide-react";
import { LogoTopper } from "@/components/festive/festive";
import { cn } from "@/lib/utils";

/** FitForge's loading state: the logo lifts like a rep inside a turning ring of light. */
export function BrandLoader({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <span role="status" aria-label={label} className={cn("relative grid size-14 place-items-center", className)}>
      <span aria-hidden className="brand-loader-orbit absolute inset-0 rounded-full border-2 border-ink/10 border-t-primary shadow-[0_0_20px_-6px_var(--primary)]" />
      <span aria-hidden className="brand-loader-lift relative grid size-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_0_24px_-4px_var(--primary)]">
        <Dumbbell className="size-4" />
        <LogoTopper />
      </span>
    </span>
  );
}
