"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccountFormDialog } from "@/features/accounts/components/account-form-dialog";
import { AccountCard } from "@/components/shared/account-card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatCurrency } from "@/lib/utils";
import type { BankAccount } from "@prisma/client";

interface AccountsPageClientProps {
  accounts: BankAccount[];
  totalBalance: number;
  creditCardDebt: number;
}

export function AccountsPageClient({
  accounts,
  totalBalance,
  creditCardDebt,
}: AccountsPageClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);

  const creditCards = accounts.filter((a) => a.accountType === "CREDIT");
  const cashAccounts = accounts.filter((a) => a.accountType !== "CREDIT");

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
            Accounts
          </h1>
          <div className="text-muted-foreground mt-1 text-sm space-y-0.5">
            <p>Cash &amp; savings: {formatCurrency(totalBalance)}</p>
            {creditCardDebt > 0 && (
              <p>Credit card debt: {formatCurrency(creditCardDebt)}</p>
            )}
          </div>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Add Account</span>
        </Button>
      </div>

      {accounts.length === 0 ? (
        <EmptyState
          title="No accounts yet"
          description="Add your accounts with their current balances. Create as many or as few as you need."
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add your first account
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {cashAccounts.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                Cash &amp; Savings
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cashAccounts.map((account) => (
                  <AccountCard
                    key={account.id}
                    name={account.name}
                    bankName={account.bankName}
                    balance={Number(account.currentBalance)}
                    color={account.color}
                    icon={account.icon}
                    accountType={account.accountType}
                  />
                ))}
              </div>
            </div>
          )}

          {creditCards.length > 0 && (
            <div className="space-y-4">
              <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
                Credit Cards
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {creditCards.map((account) => (
                  <AccountCard
                    key={account.id}
                    name={account.name}
                    bankName={account.bankName}
                    balance={Number(account.currentBalance)}
                    color={account.color}
                    icon={account.icon}
                    accountType={account.accountType}
                    creditLimit={
                      account.creditLimit != null
                        ? Number(account.creditLimit)
                        : null
                    }
                    statementDay={account.statementDay}
                    paymentDueDay={account.paymentDueDay}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <AccountFormDialog
        open={showForm}
        onOpenChange={setShowForm}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
