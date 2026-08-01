import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getGreeting, getMonthName, decimalToNumber } from "@/lib/utils";
import { getSession } from "@/lib/auth-server";
import { hasAccounts } from "@/features/accounts/actions";
import {
  getDashboardStats,
  getSpendingByCategory,
  getDailySpending,
  getMonthlyTrend,
  getNetWorthHistory,
} from "@/features/analytics/actions";
import { getTransactions } from "@/features/transactions/actions";
import { StatCard } from "@/components/shared/stat-card";
import { TransactionItem } from "@/components/shared/transaction-item";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { DashboardSkeleton } from "@/components/shared/loading-skeletons";
import {
  SpendingBarChart,
  CategoryPieChart,
  TrendLineChart,
  NetWorthChart,
  AllocationPieChart,
} from "@/components/charts/finance-charts";
import { FadeIn, StaggerContainer, StaggerItem } from "@/components/shared/motion";
import {
  TrendingUp,
  TrendingDown,
  PiggyBank,
  Wallet,
  Landmark,
  Target,
  Shield,
  BarChart3,
} from "lucide-react";
import { formatCurrency } from "@/lib/utils";

async function DashboardContent() {
  const userHasAccounts = await hasAccounts();
  if (!userHasAccounts) redirect("/onboarding");

  const session = await getSession();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  const [stats, spendingByCategory, dailySpending, monthlyTrend, netWorthHistory, recentTransactions] =
    await Promise.all([
      getDashboardStats(),
      getSpendingByCategory(month, year),
      getDailySpending(month, year),
      getMonthlyTrend(6),
      getNetWorthHistory(12),
      getTransactions({ limit: 6 }),
    ]);

  const firstName = session?.user?.name?.split(" ")[0] ?? "there";
  const allocationData = Object.entries(stats.investmentAllocation).map(([type, value]) => ({
    type,
    value,
    percentage: stats.totalInvestments > 0 ? (value / stats.totalInvestments) * 100 : 0,
  }));

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <FadeIn>
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-muted-foreground mt-1">
            {getMonthName(month)} {year} Overview
          </p>
        </div>
      </FadeIn>

      <StaggerContainer className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <StatCard title="Income" value={stats.income} icon={TrendingUp} variant="income" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Expenses" value={stats.expenses} icon={TrendingDown} variant="expense" />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title="Savings"
            value={stats.savings}
            icon={PiggyBank}
            variant="savings"
            subtitle={`${stats.savingsRate.toFixed(1)}% savings rate`}
          />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Net Worth" value={stats.netWorth} icon={BarChart3} variant="neutral" />
        </StaggerItem>
      </StaggerContainer>

      <StaggerContainer className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StaggerItem>
          <StatCard title="Current Cash" value={stats.cashBalance} icon={Wallet} variant="neutral" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Investments" value={stats.totalInvestments} icon={TrendingUp} variant="income" />
        </StaggerItem>
        <StaggerItem>
          <StatCard title="Loan Outstanding" value={stats.loanOutstanding} icon={Landmark} variant="expense" />
        </StaggerItem>
        <StaggerItem>
          <StatCard
            title="Emergency Fund"
            value={stats.emergencyFund?.current ?? 0}
            icon={Shield}
            variant="neutral"
            subtitle={
              stats.emergencyFund
                ? `${stats.emergencyFund.progress.toFixed(0)}% of target`
                : "Set up a goal"
            }
          />
        </StaggerItem>
      </StaggerContainer>

      <div className="grid gap-6 lg:grid-cols-2">
        <FadeIn delay={0.1}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Spending</CardTitle>
            </CardHeader>
            <CardContent>
              <SpendingBarChart data={dailySpending} />
            </CardContent>
          </Card>
        </FadeIn>

        <FadeIn delay={0.15}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top Spending Categories</CardTitle>
            </CardHeader>
            <CardContent>
              <CategoryPieChart data={spendingByCategory} />
              <div className="mt-4 space-y-2">
                {spendingByCategory.slice(0, 5).map((cat) => (
                  <div key={cat.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                      <span>{cat.name}</span>
                    </div>
                    <span className="font-medium">{formatCurrency(cat.amount)}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </FadeIn>

        <FadeIn delay={0.2}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Monthly Trend</CardTitle>
            </CardHeader>
            <CardContent>
              <TrendLineChart data={monthlyTrend} />
            </CardContent>
          </Card>
        </FadeIn>

        <FadeIn delay={0.25}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Net Worth</CardTitle>
            </CardHeader>
            <CardContent>
              <NetWorthChart data={netWorthHistory} />
            </CardContent>
          </Card>
        </FadeIn>

        {allocationData.length > 0 && (
          <FadeIn delay={0.3}>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Investment Allocation</CardTitle>
              </CardHeader>
              <CardContent>
                <AllocationPieChart data={allocationData} />
              </CardContent>
            </Card>
          </FadeIn>
        )}

        {stats.goals.length > 0 && (
          <FadeIn delay={0.35}>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  Goals Progress
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {stats.goals.slice(0, 4).map((goal) => (
                  <div key={goal.name}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-medium">{goal.name}</span>
                      <span className="text-muted-foreground">
                        {formatCurrency(goal.current)} / {formatCurrency(goal.target)}
                      </span>
                    </div>
                    <Progress value={Math.min(goal.progress, 100)} className="h-2" />
                  </div>
                ))}
              </CardContent>
            </Card>
          </FadeIn>
        )}
      </div>

      <FadeIn delay={0.4}>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Transactions</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {recentTransactions.transactions.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                No transactions yet. Add your first transaction to get started.
              </div>
            ) : (
              <div className="divide-y">
                {recentTransactions.transactions.map((transaction) => (
                  <TransactionItem
                    key={transaction.id}
                    id={transaction.id}
                    amount={decimalToNumber(transaction.amount)}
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
          </CardContent>
        </Card>
      </FadeIn>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
