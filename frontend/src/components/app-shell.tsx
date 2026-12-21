"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ScrollProgress } from "@/components/motion/scroll-progress";
import { BrandLoader } from "@/components/motion/brand-loader";
import { SlidePill } from "@/components/motion/slide-pill";
import { CalendarDays, ChartLine, ClipboardList, CreditCard, Dumbbell, FolderOpen, HeartPulse, History, LayoutDashboard, Library, LogOut, Salad, ScanLine, Sparkles, Users, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/logo";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { WelcomeTour } from "@/features/tour/welcome-tour";
import { OfflineSync } from "@/components/offline-sync";
import { FestiveGreeting, FestiveLayer, FestiveLights, FestiveToggle, LogoTopper } from "@/components/festive/festive";
import { TabCap } from "@/components/festive/festive-touches";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAiStatus } from "@/hooks/use-ai";
import { useLogout, useSession } from "@/hooks/use-session";
import { ROLE_HOME, ROLE_LABEL, can, canVisit } from "@/lib/access";
import type { Session } from "@/lib/types";
import { cn } from "@/lib/utils";

// `hide` trims the nav for roles with many pages; the page itself stays reachable.
// `ai` items appear only when the server has the AI coach switched on.
// `short` is the label in the phone tab bar, where seven items share the width.
type NavItem = { href: string; label: string; short?: string; icon: LucideIcon; hide?: (session: Session) => boolean; ai?: boolean };

const NAV: NavItem[] = [
  { href: "/member", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: "/trainer", label: "Dashboard", icon: LayoutDashboard },
  { href: "/owner", label: "Dashboard", icon: LayoutDashboard },
  { href: "/workouts", label: "Workouts", short: "Train", icon: Dumbbell },
  { href: "/schedule", label: "Schedule", short: "Classes", icon: CalendarDays },
  { href: "/progress", label: "Progress", icon: ChartLine },
  { href: "/recovery", label: "Recovery", short: "Recover", icon: HeartPulse },
  { href: "/nutrition", label: "Nutrition", icon: Salad },
  { href: "/coach", label: "AI Coach", short: "Coach", icon: Sparkles, ai: true },
  // Members reach history from Workouts, keeping their nav to five items.
  { href: "/history", label: "History", icon: History, hide: (s) => s.user.role === "MEMBER" },
  // Owners reach training plans from their dashboard, keeping their nav to five items.
  { href: "/plans", label: "Plans", icon: ClipboardList, hide: (s) => can(s, "gym:settings") },
  // Owners reach the library from the Plans page, keeping their nav to five items.
  { href: "/exercises", label: "Exercises", icon: Library, hide: (s) => can(s, "gym:settings") },
  // Owners see every file from Reports; trainers manage theirs here.
  { href: "/resources", label: "Resources", icon: FolderOpen, hide: (s) => can(s, "gym:settings") },
  { href: "/team", label: "Team", icon: Users },
  { href: "/memberships", label: "Memberships", icon: CreditCard },
  { href: "/front-desk", label: "Front desk", icon: ScanLine },
];


// Red light behind every signed-in page, echoing the landing hero.
function Backdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="absolute -top-40 right-[-10%] size-[42rem] rounded-full bg-primary/[0.07] blur-[140px]" />
      <div className="absolute bottom-[-20%] left-[-10%] size-[36rem] rounded-full bg-[#2f6b5a]/15 blur-[140px]" />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending, isError, refetch } = useSession();
  const logout = useLogout();
  const aiStatus = useAiStatus(!!session);

  const signedOut = session === null;
  const allowed = session ? canVisit(session, pathname) : false;

  useEffect(() => {
    if (signedOut) router.replace(`/login?next=${encodeURIComponent(`${pathname}${window.location.search}`)}`);
    else if (session && !allowed) router.replace(ROLE_HOME[session.user.role]);
  }, [signedOut, session, allowed, router, pathname]);

  if (isError) {
    return (
      <div className="grid flex-1 place-items-center p-6 text-center">
        <Backdrop />
        <div className="space-y-4">
          <p className="text-muted-foreground">We couldn&apos;t reach FitForge. Check your internet connection, then try again.</p>
          <Button variant="outline" onClick={() => refetch()}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (isPending || !session || !allowed) {
    return (
      <div className="grid flex-1 place-items-center">
        <Backdrop />
        <BrandLoader />
      </div>
    );
  }

  const { user } = session;
  const nav = NAV.filter((item) => canVisit(session, item.href) && !item.hide?.(session) && (!item.ai || aiStatus.data === true));
  const navHrefs = nav.map((item) => item.href).join(" ");
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="relative isolate flex flex-1 flex-col">
      <Backdrop />
      <FestiveLayer />

      <ScrollProgress />
      <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6 lg:px-10">
        <div className="relative mx-auto flex max-w-7xl items-center justify-between gap-2 rounded-full border border-ink/10 bg-paper/40 py-2 pr-2 pl-4 shadow-[0_10px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:pl-5">
          <span className="relative shrink-0">
            <Logo href={ROLE_HOME[user.role]} className="text-xl" />
            <LogoTopper />
          </span>

          <nav className="isolate hidden gap-1 lg:flex" aria-label="Main">
            {nav.map(({ href, label, icon: Icon }) => {
              const active = isActive(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  title={label}
                  data-tour={`nav:${href}`}
                  className={cn(
                    "relative inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 text-sm font-medium transition-colors duration-200 xl:px-4",
                    active ? "text-paper" : "text-ink/70 hover:bg-ink/10 hover:text-ink",
                  )}
                >
                  {active && <SlidePill group="main-nav" className="bg-ink" />}
                  <Icon className="size-4" aria-hidden />
                  {/* Icons only on small laptops, where all the labels don't fit beside the logo. */}
                  <span className="sr-only xl:not-sr-only">{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <FestiveToggle />
            <div data-tour="notifications" className="rounded-full">
              <NotificationBell />
            </div>
            <Link
              href="/profile"
              data-tour="profile"
              aria-label="Your profile"
              className="flex items-center gap-3 rounded-full py-1 pr-1 pl-1 transition hover:bg-ink/5 sm:pr-3 lg:pr-1 min-[1600px]:pr-3"
            >
              <span className="relative">
                <Avatar name={user.name} src={user.avatarUrl} />
                <LogoTopper />
              </span>
              <div className="hidden leading-tight sm:block lg:hidden min-[1600px]:block">
                <p className="max-w-36 truncate text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-muted-foreground">{ROLE_LABEL[user.role]}</p>
              </div>
            </Link>
            <Button
              size="sm"
              aria-label="Log out"
              className="max-sm:px-3 lg:max-[1600px]:px-3"
              loading={logout.isPending}
              onClick={() => logout.mutate(undefined, { onSuccess: () => router.replace("/login") })}
            >
              {!logout.isPending && <LogOut className="size-4" aria-hidden />}
              {/* Icon only on phones, so the header stays on one line. */}
              <span className="hidden sm:inline lg:hidden min-[1600px]:inline">Log out</span>
            </Button>
          </div>
          <FestiveLights />
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:pb-14 lg:px-10 lg:pt-14">
        <FestiveGreeting />
        {children}
      </main>

      {/* Phone and tablet navigation: a thumb-reachable tab bar instead of the header links. */}
      <nav
        aria-label="Main"
        className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-full overflow-visible border border-ink/10 bg-paper/70 p-1.5 shadow-[0_-10px_40px_-20px_rgba(0,0,0,0.6)] backdrop-blur-xl lg:hidden"
      >
        {nav.map(({ href, label, short, icon: Icon }) => {
          const active = isActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-label={short ? label : undefined}
              aria-current={active ? "page" : undefined}
              data-tour={`nav:${href}`}
              className={cn(
                "relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-full py-2 font-medium transition",
                nav.length > 6 ? "px-0.5 text-[10px] tracking-tight" : "px-2 text-[11px]",
                active ? "text-primary-foreground" : "text-ink/70",
              )}
            >
              {active && (
                <motion.span
                  layoutId="tab-pill"
                  className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_20px_-8px_var(--primary)]"
                  transition={{ type: "spring", stiffness: 500, damping: 35 }}
                >
                  <TabCap />
                </motion.span>
              )}
              <Icon className="relative size-5" aria-hidden />
              <span className="relative max-w-full truncate">{short ?? label}</span>
            </Link>
          );
        })}
        <FestiveLights className="pointer-events-none absolute inset-x-8 -top-3 h-5 w-[calc(100%-4rem)]" />
      </nav>

      <WelcomeTour session={session} navHrefs={navHrefs} />
      <OfflineSync userId={user.id} />
    </div>
  );
}
