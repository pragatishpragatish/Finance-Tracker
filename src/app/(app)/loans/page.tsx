import { Suspense } from "react";
import { getLoans } from "@/features/loans/actions";
import { LoansPageClient } from "@/features/loans/components/loans-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function LoansContent() {
  const loans = await getLoans();
  return <LoansPageClient loans={loans} />;
}

export default function LoansPage() {
  return (
    <Suspense fallback={<div className="p-8 space-y-4">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-40 rounded-2xl" />)}</div>}>
      <LoansContent />
    </Suspense>
  );
}
