import { Suspense } from "react";
import { getGoals } from "@/features/goals/actions";
import { GoalsPageClient } from "@/features/goals/components/goals-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function GoalsContent() {
  const goals = await getGoals();
  return <GoalsPageClient goals={goals} />;
}

export default function GoalsPage() {
  return (
    <Suspense fallback={<div className="p-8 grid gap-4 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>}>
      <GoalsContent />
    </Suspense>
  );
}
