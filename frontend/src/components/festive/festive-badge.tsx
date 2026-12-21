import { FESTIVALS, type Festival } from "@/lib/festivals";
import { cn } from "@/lib/utils";

/** The festival's little mascot: a snowman, a diya, a crescent, or a burst of its colours. */
export function FestiveBadge({ id, className }: { id: Festival["id"]; className?: string }) {
  const common = cn("festive-wiggle shrink-0", className ?? "size-12 sm:size-14");
  if (id === "christmas")
    return (
      // A little snowman.
      <svg viewBox="0 0 48 56" className={common} aria-hidden>
        <circle cx="24" cy="38" r="14" fill="#f8fafc" />
        <circle cx="24" cy="18" r="10" fill="#f8fafc" />
        <path d="M14 26 h20 v4 h-20z" fill="#dc2626" />
        <path d="M30 28 l6 8 h-4z" fill="#dc2626" />
        <path d="M15 10 h18 v-8 h-18z M12 10 h24 v3 h-24z" fill="#1f2937" />
        <circle cx="20" cy="17" r="1.4" fill="#1f2937" />
        <circle cx="28" cy="17" r="1.4" fill="#1f2937" />
        <path d="M24 20 l7 2 l-7 1z" fill="#f97316" />
        <circle cx="24" cy="35" r="1.4" fill="#1f2937" />
        <circle cx="24" cy="41" r="1.4" fill="#1f2937" />
      </svg>
    );
  if (id === "diwali")
    return (
      // A diya with its flame.
      <svg viewBox="0 0 48 48" className={common} aria-hidden>
        <path d="M24 8 C 30 16, 29 22, 24 24 C 19 22, 18 16, 24 8Z" fill="#fbbf24" className="festive-flame" />
        <path d="M6 28 h36 C 40 38, 32 42, 24 42 C 16 42, 8 38, 6 28Z" fill="#c2410c" />
        <path d="M6 28 h36" stroke="#fdba74" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  if (id === "eid")
    return (
      <svg viewBox="0 0 48 48" className={common} aria-hidden>
        <path d="M30 8 A 16 16 0 1 0 30 40 A 13 13 0 1 1 30 8Z" fill="#fde68a" />
        <path d="M36 18 l1.5 3.5 l3.5 .5 l-2.6 2.4 l.7 3.6 l-3.1 -1.8 l-3.1 1.8 l.7 -3.6 l-2.6 -2.4 l3.5 -.5z" fill="#fde68a" />
      </svg>
    );
  const colours = FESTIVALS[id].lights;
  return (
    // A burst of colour for Holi, New Year and national days.
    <svg viewBox="0 0 48 48" className={common} aria-hidden>
      {colours.map((c, i) => {
        const a = (i / colours.length) * Math.PI * 2;
        return <circle key={c + i} cx={24 + Math.cos(a) * 12} cy={24 + Math.sin(a) * 12} r={7} fill={c} fillOpacity={0.9} />;
      })}
      <circle cx="24" cy="24" r="6" fill="#f8fafc" />
    </svg>
  );
}
