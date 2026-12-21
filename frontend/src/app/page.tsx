import { LandingHero } from "@/components/landing-hero";
import { IntroCurtain } from "@/components/landing/intro-curtain";
import { INTRO_SKIP_SCRIPT } from "@/components/landing/intro-script";
import { Scenes } from "@/components/landing/scenes";
import { WorldBackdrop } from "@/components/landing/world-backdrop";
import { WorldCanvas } from "@/components/landing/world-canvas";
import { Logo } from "@/components/logo";
import { FestiveLayer } from "@/components/festive/festive";
import { LandingFestiveFooter } from "@/components/festive/landing-festive";

// The public landing page: a cinematic intro, the hero, then full-screen "worlds" (Members,
// Trainers, Owners, Muscle Intelligence) whose environment and 3D layer change as you scroll.
export default function LandingPage() {
  return (
    <div className="relative flex flex-1 flex-col">
      {/* Must run before the intro paints, so it never flashes for returning visitors. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_SKIP_SCRIPT }} />
      <IntroCurtain />
      <WorldBackdrop />
      <WorldCanvas />
      <FestiveLayer />

      <div data-world="0" className="snap-start">
        <LandingHero />
      </div>

      <Scenes />

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-ink/10 bg-background/80 px-6 py-8 text-ink backdrop-blur sm:px-10 lg:px-16">
        <Logo className="text-ink" />
        <LandingFestiveFooter />
        <p className="text-sm text-ink/60">© 2026 FitForge</p>
      </footer>
    </div>
  );
}
