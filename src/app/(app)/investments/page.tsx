import { Suspense } from "react";
import { getInvestments, getInvestmentSummary } from "@/features/investments/actions";
import { InvestmentsPageClient } from "@/features/investments/components/investments-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function InvestmentsContent() {
  const [investments, summary] = await Promise.all([
    getInvestments(),
    getInvestmentSummary(),
  ]);
  return <InvestmentsPageClient investments={investments} summary={summary} />;
}

export default function InvestmentsPage() {
  return (
    <Suspense fallback={<div className="p-8 space-y-4"><Skeleton className="h-32 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>}>
      <InvestmentsContent />
    </Suspense>
  );
}
