import { Suspense } from "react";
import { getTransfers } from "@/features/reports/actions";
import { getAccounts } from "@/features/accounts/actions";
import { getCategories } from "@/features/categories/actions";
import { TransfersPageClient } from "@/features/transfers/components/transfers-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function TransfersContent() {
  const [transfers, accounts, incomeCategories] = await Promise.all([
    getTransfers(),
    getAccounts(),
    getCategories("INCOME"),
  ]);
  return (
    <TransfersPageClient
      transfers={transfers}
      accounts={accounts}
      incomeCategories={incomeCategories}
    />
  );
}

export default function TransfersPage() {
  return (
    <Suspense fallback={<div className="p-8 space-y-4">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>}>
      <TransfersContent />
    </Suspense>
  );
}
