import { Suspense } from "react";
import { getTransactions } from "@/features/transactions/actions";
import { getAccounts } from "@/features/accounts/actions";
import { getCategories } from "@/features/categories/actions";
import { TransactionsPageClient } from "@/features/transactions/components/transactions-page-client";
import { TransactionListSkeleton } from "@/components/shared/loading-skeletons";

async function TransactionsContent() {
  const [{ transactions, total }, accounts, categories] = await Promise.all([
    getTransactions({ limit: 100 }),
    getAccounts(),
    getCategories(),
  ]);

  return (
    <TransactionsPageClient
      transactions={transactions}
      total={total}
      accounts={accounts}
      categories={categories}
    />
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 lg:p-8">
          <TransactionListSkeleton />
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
