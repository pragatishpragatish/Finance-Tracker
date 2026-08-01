"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TransactionFormDialog } from "@/features/transactions/components/transaction-form-dialog";
import { TransactionItem } from "@/components/shared/transaction-item";
import { EmptyState } from "@/components/shared/empty-state";
import type { BankAccount, Category } from "@prisma/client";
import type { TransactionType } from "@prisma/client";

interface TransactionWithRelations {
  id: string;
  amount: { toString(): string };
  type: TransactionType;
  merchant: string | null;
  description: string | null;
  date: Date;
  category: { name: string; color: string; icon: string } | null;
  account: { name: string; color: string } | null;
}

interface TransactionsPageClientProps {
  transactions: TransactionWithRelations[];
  total: number;
  accounts: BankAccount[];
  categories: Category[];
}

export function TransactionsPageClient({
  transactions,
  total,
  accounts,
  categories,
}: TransactionsPageClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
            Transactions
          </h1>
          <p className="text-muted-foreground mt-1">
            {total} transaction{total !== 1 ? "s" : ""}
          </p>
        </div>
        <Button onClick={() => setShowForm(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Quick Add</span>
        </Button>
      </div>

      {transactions.length === 0 ? (
        <EmptyState
          title="No transactions yet"
          description="Start tracking your income and expenses by adding your first transaction."
          action={
            <Button onClick={() => setShowForm(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Transaction
            </Button>
          }
        />
      ) : (
        <div className="rounded-2xl border bg-card divide-y">
          {transactions.map((transaction) => (
            <TransactionItem
              key={transaction.id}
              id={transaction.id}
              amount={Number(transaction.amount)}
              type={transaction.type}
              merchant={transaction.merchant}
              description={transaction.description}
              date={transaction.date}
              category={transaction.category}
              account={transaction.account}
            />
          ))}
        </div>
      )}

      {/* Floating Action Button for mobile */}
      <button
        onClick={() => setShowForm(true)}
        className="lg:hidden fixed bottom-24 right-4 z-40 flex items-center justify-center h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/25 active:scale-95 transition-transform"
        aria-label="Quick add transaction"
      >
        <Plus className="h-6 w-6" />
      </button>

      <TransactionFormDialog
        open={showForm}
        onOpenChange={setShowForm}
        accounts={accounts}
        categories={categories}
        onSuccess={() => router.refresh()}
      />
    </div>
  );
}
