"use client";

import { useState } from "react";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CashFlowChart, CategoryPieChart } from "@/components/charts/finance-charts";
import { FadeIn } from "@/components/shared/motion";
import { formatCurrency } from "@/lib/utils";
import { toast } from "sonner";

interface ReportsPageClientProps {
  monthlyData: {
    summary: { income: number; expenses: number; savings: number; savingsRate: number };
    categories: { category: string; amount: number }[];
  };
  yearlyData: {
    months: { month: number; income: number; expenses: number; savings: number }[];
    totalIncome: number;
    totalExpenses: number;
    totalSavings: number;
  };
  cashflowData: { month: string; income: number; expenses: number; savings: number }[];
  networthData: { cash: number; investments: number; loans: number; netWorth: number };
  categoryData: { category: string; amount: number }[];
  accountData: { name: string; bankName: string; balance: number; transactions: number }[];
}

export function ReportsPageClient({
  monthlyData,
  yearlyData,
  cashflowData,
  networthData,
  categoryData,
  accountData,
}: ReportsPageClientProps) {
  const [exporting, setExporting] = useState(false);

  async function handleExportCSV() {
    setExporting(true);
    try {
      const res = await fetch("/api/export/csv");
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `finance-export-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV exported successfully");
    } catch {
      toast.error("Export failed");
    } finally {
      setExporting(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  const pieData = categoryData.map((c, i) => ({
    name: c.category,
    color: ["#10b981", "#3b82f6", "#8b5cf6", "#f97316", "#ef4444", "#06b6d4"][i % 6],
    amount: c.amount,
  }));

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto print:p-0">
      <FadeIn>
        <div className="flex items-center justify-between print:hidden">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Reports</h1>
            <p className="text-muted-foreground mt-1">Financial insights and exports</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handlePrint} className="gap-2">
              <Printer className="h-4 w-4" />
              <span className="hidden sm:inline">Print / PDF</span>
            </Button>
            <Button onClick={handleExportCSV} disabled={exporting} className="gap-2">
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
          </div>
        </div>
      </FadeIn>

      <Tabs defaultValue="monthly">
        <TabsList className="rounded-xl print:hidden">
          <TabsTrigger value="monthly" className="rounded-lg">Monthly</TabsTrigger>
          <TabsTrigger value="yearly" className="rounded-lg">Yearly</TabsTrigger>
          <TabsTrigger value="category" className="rounded-lg">Category</TabsTrigger>
          <TabsTrigger value="cashflow" className="rounded-lg">Cash Flow</TabsTrigger>
          <TabsTrigger value="networth" className="rounded-lg">Net Worth</TabsTrigger>
          <TabsTrigger value="accounts" className="rounded-lg">Accounts</TabsTrigger>
        </TabsList>

        <TabsContent value="monthly" className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            {[
              { label: "Income", value: monthlyData.summary.income, color: "text-emerald-600" },
              { label: "Expenses", value: monthlyData.summary.expenses, color: "text-red-500" },
              { label: "Savings", value: monthlyData.summary.savings, color: "text-blue-600" },
              { label: "Savings Rate", value: monthlyData.summary.savingsRate, color: "text-emerald-600", isPercent: true },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="p-5">
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                  <p className={`text-2xl font-bold mt-1 ${stat.color}`}>
                    {stat.isPercent ? `${stat.value.toFixed(1)}%` : formatCurrency(stat.value)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader><CardTitle className="text-base">Spending by Category</CardTitle></CardHeader>
            <CardContent>
              <div className="space-y-2">
                {monthlyData.categories.map((c) => (
                  <div key={c.category} className="flex justify-between text-sm">
                    <span>{c.category}</span>
                    <span className="font-medium">{formatCurrency(c.amount)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="yearly" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-3 mb-6">
            <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Total Income</p><p className="text-2xl font-bold text-emerald-600">{formatCurrency(yearlyData.totalIncome)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Total Expenses</p><p className="text-2xl font-bold text-red-500">{formatCurrency(yearlyData.totalExpenses)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Total Savings</p><p className="text-2xl font-bold text-blue-600">{formatCurrency(yearlyData.totalSavings)}</p></CardContent></Card>
          </div>
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead><tr className="border-b"><th className="text-left p-4">Month</th><th className="text-right p-4">Income</th><th className="text-right p-4">Expenses</th><th className="text-right p-4">Savings</th></tr></thead>
                <tbody>
                  {yearlyData.months.filter((m) => m.income > 0 || m.expenses > 0).map((m) => (
                    <tr key={m.month} className="border-b last:border-0">
                      <td className="p-4">{new Date(2024, m.month - 1).toLocaleString("en-IN", { month: "long" })}</td>
                      <td className="p-4 text-right text-emerald-600">{formatCurrency(m.income)}</td>
                      <td className="p-4 text-right text-red-500">{formatCurrency(m.expenses)}</td>
                      <td className="p-4 text-right">{formatCurrency(m.savings)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="category" className="mt-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Category Breakdown</CardTitle></CardHeader>
            <CardContent>
              <CategoryPieChart data={pieData} />
              <div className="mt-4 space-y-2">
                {categoryData.map((c) => (
                  <div key={c.category} className="flex justify-between text-sm">
                    <span>{c.category}</span>
                    <span className="font-medium">{formatCurrency(c.amount)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="cashflow" className="mt-6">
          <Card>
            <CardHeader><CardTitle className="text-base">6-Month Cash Flow</CardTitle></CardHeader>
            <CardContent><CashFlowChart data={cashflowData} /></CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="networth" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
            <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Cash</p><p className="text-xl font-bold">{formatCurrency(networthData.cash)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Investments</p><p className="text-xl font-bold text-emerald-600">{formatCurrency(networthData.investments)}</p></CardContent></Card>
            <Card><CardContent className="p-5"><p className="text-sm text-muted-foreground">Loans</p><p className="text-xl font-bold text-red-500">-{formatCurrency(networthData.loans)}</p></CardContent></Card>
            <Card className="border-primary"><CardContent className="p-5"><p className="text-sm text-muted-foreground">Net Worth</p><p className="text-2xl font-bold text-primary">{formatCurrency(networthData.netWorth)}</p></CardContent></Card>
          </div>
        </TabsContent>

        <TabsContent value="accounts" className="mt-6">
          <Card>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead><tr className="border-b"><th className="text-left p-4">Account</th><th className="text-left p-4">Bank</th><th className="text-right p-4">Balance</th><th className="text-right p-4">Transactions</th></tr></thead>
                <tbody>
                  {accountData.map((a) => (
                    <tr key={a.name} className="border-b last:border-0">
                      <td className="p-4 font-medium">{a.name}</td>
                      <td className="p-4 text-muted-foreground">{a.bankName}</td>
                      <td className="p-4 text-right font-medium">{formatCurrency(a.balance)}</td>
                      <td className="p-4 text-right text-muted-foreground">{a.transactions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
