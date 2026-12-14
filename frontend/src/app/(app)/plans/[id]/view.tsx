"use client";

import { useParams } from "next/navigation";
import { FileQuestion } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/stat-card";
import { BackToPlans } from "@/components/workouts/back-to-plans";
import { PlanEditor } from "@/components/workouts/plan-editor";
import { PlanExplainer } from "@/components/ai/plan-explainer";
import { BrandLoader } from "@/components/motion/brand-loader";
import { usePlan } from "@/hooks/use-workouts";

export default function EditPlan() {
  const { id } = useParams<{ id: string }>();
  const { data: plan, isPending, isError } = usePlan(id);

  return (
    <>
      <BackToPlans />
      {isError ? (
        <EmptyState icon={FileQuestion} title="Plan not found">
          It may have been deleted, or it belongs to another trainer.
        </EmptyState>
      ) : isPending ? (
        <div className="grid h-64 place-items-center">
          <BrandLoader label="Loading plan" />
        </div>
      ) : (
        <>
          <PageHeader eyebrow="Edit plan" title={plan.name} subtitle={`By ${plan.createdBy.name}`} />
          <PlanExplainer planId={plan.id} />
          {/* Keyed so the form resets if a different plan loads. */}
          <PlanEditor key={plan.id} plan={plan} />
        </>
      )}
    </>
  );
}
