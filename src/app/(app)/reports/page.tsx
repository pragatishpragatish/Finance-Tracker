import { Suspense } from "react";
import { getReportData } from "@/features/reports/actions";
import { ReportsPageClient } from "@/features/reports/components/reports-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function ReportsContent() {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [monthlyData, yearlyData, cashflowData, networthData, categoryData, accountData] =
    await Promise.all([
      getReportData("monthly", month, year),
      getReportData("yearly", month, year),
      getReportData("cashflow", month, year),
      getReportData("networth", month, year),
      getReportData("category", month, year),
      getReportData("account", month, year),
    ]);

  return (
    <ReportsPageClient
      monthlyData={monthlyData as never}
      yearlyData={yearlyData as never}
      cashflowData={cashflowData as never}
      networthData={networthData as never}
      categoryData={categoryData as never}
      accountData={accountData as never}
    />
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="p-8 space-y-4"><Skeleton className="h-12 w-64" /><Skeleton className="h-64 rounded-2xl" /></div>}>
      <ReportsContent />
    </Suspense>
  );
}
