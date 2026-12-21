import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Dumbbell } from "lucide-react";
import { Logo } from "@/components/logo";
import { buttonClass } from "@/components/ui/button";
import { FestiveLayer, LogoTopper } from "@/components/festive/festive";

export const metadata: Metadata = { title: "Page not found" };

/** Shown for any address that doesn't exist: a floating 404 and a dumbbell doing reps. */
export default function NotFound() {
  return (
    <main className="relative grid min-h-svh flex-1 place-items-center overflow-hidden px-6 py-16 text-center">
      <div aria-hidden className="absolute top-1/2 left-1/2 size-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[120px]" />
      <FestiveLayer />
      <Logo className="absolute top-6 left-6 text-ink sm:top-8 sm:left-10" />
      <div className="relative">
        <div className="float-big relative inline-flex items-center gap-2 sm:gap-4">
          <span className="font-display text-[clamp(6rem,22vw,13rem)] leading-none font-extrabold tracking-[-0.05em]">4</span>
          <span className="rep relative grid size-[clamp(4.5rem,15vw,9rem)] place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_0_60px_-10px_var(--primary)]">
            <Dumbbell className="size-1/2" aria-hidden />
            <span className="absolute top-1 left-1 scale-[2.2] sm:scale-[3.2]">
              <LogoTopper />
            </span>
          </span>
          <span className="font-display text-[clamp(6rem,22vw,13rem)] leading-none font-extrabold tracking-[-0.05em]">4</span>
        </div>
        <h1 className="font-display animate-fade-up mt-8 text-3xl font-extrabold uppercase sm:text-4xl">
          This page skipped <span className="hero-shine">leg day</span>
        </h1>
        <p className="animate-fade-up-delay-1 mx-auto mt-3 max-w-md text-muted-foreground">
          The address doesn&apos;t exist, or the page has moved. Let&apos;s get you back to training.
        </p>
        <div className="animate-fade-up-delay-2 mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className={buttonClass()}>
            <ArrowLeft className="size-4" aria-hidden />
            Back to FitForge
          </Link>
          <Link href="/login" className={buttonClass({ variant: "outline" })}>
            Log in
          </Link>
        </div>
      </div>
    </main>
  );
}
