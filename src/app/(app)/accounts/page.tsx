import { Suspense } from "react";
import { getAccounts, getTotalCashBalance, getTotalCreditCardDebt } from "@/features/accounts/actions";
import { AccountsPageClient } from "@/features/accounts/components/accounts-page-client";
import { AccountGridSkeleton } from "@/components/shared/loading-skeletons";

async function AccountsContent() {
  const [accounts, totalBalance, creditCardDebt] = await Promise.all([
    getAccounts(),
    getTotalCashBalance(),
    getTotalCreditCardDebt(),
  ]);

  return (
    <AccountsPageClient
      accounts={accounts}
      totalBalance={totalBalance}
      creditCardDebt={creditCardDebt}
    />
  );
}

export default function AccountsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 lg:p-8">
          <AccountGridSkeleton />
        </div>
      }
    >
      <AccountsContent />
    </Suspense>
  );
}
