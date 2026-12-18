"use client";

import { CheckInCard } from "@/components/intelligence/check-in-card";
import { MuscleRecoveryCard, ReadinessCard, TodayFocus } from "@/components/intelligence/intelligence-cards";
import { PageHeader } from "@/components/stat-card";
import { Skeleton } from "@/components/ui/skeleton";
import { useIntelligence } from "@/hooks/use-extras";

export default function Recovery() {
  const { data, isPending, error } = useIntelligence();
  return (
    <>
      <PageHeader
        eyebrow="Recovery intelligence"
        title={
          <>
            How <span className="text-primary">ready</span> are you?
          </>
        }
        subtitle="An estimate from your logged workouts and today's check-in: which muscles look ready, which need more rest, and what to do today."
      />
      {error ? (
        <p className="text-sm text-destructive">{error.message}</p>
      ) : isPending || !data ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <TodayFocus data={data} />
            {/* Keyed by the saved check-in, so the form starts from it again after saving. */}
            <CheckInCard key={data.recovery.checkIn?.id ?? "new"} current={data.recovery.checkIn} />
          </div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <ReadinessCard recovery={data.recovery} disclaimer={data.disclaimer} />
            <MuscleRecoveryCard groups={data.recovery.groups} />
          </div>
        </div>
      )}
    </>
  );
}
