import { LandingHero } from "@/components/landing-hero";
import { IntroCurtain } from "@/components/landing/intro-curtain";
import { INTRO_SKIP_SCRIPT } from "@/components/landing/intro-script";
import { Scenes } from "@/components/landing/scenes";
import { WorldBackdrop } from "@/components/landing/world-backdrop";
import { WorldCanvas } from "@/components/landing/world-canvas";
import { Logo } from "@/components/logo";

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

      <div data-world="0" className="snap-start">
        <LandingHero />
      </div>

      <Scenes />

      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 bg-background/80 px-6 py-8 text-white backdrop-blur sm:px-10 lg:px-16">
        <Logo className="text-white" />
        <p className="text-sm text-white/40">© 2026 FitForge</p>
      </footer>
    </div>
  );
}
