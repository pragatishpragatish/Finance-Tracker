import { Suspense } from "react";
import { getBudgets } from "@/features/budgets/actions";
import { getCategories } from "@/features/categories/actions";
import { BudgetsPageClient } from "@/features/budgets/components/budgets-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function BudgetsContent() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const [budgets, categories] = await Promise.all([
    getBudgets(month, year),
    getCategories("EXPENSE"),
  ]);
  return <BudgetsPageClient budgets={budgets} categories={categories} month={month} year={year} />;
}

export default function BudgetsPage() {
  return (
    <Suspense fallback={<div className="p-8 grid gap-4 sm:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>}>
      <BudgetsContent />
    </Suspense>
  );
}
