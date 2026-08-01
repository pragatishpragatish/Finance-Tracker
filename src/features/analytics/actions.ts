"use server";

import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { decimalToNumber } from "@/lib/utils";

export async function getDashboardStats() {
  const session = await requireAuth();
  const userId = session.user.id;
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const [
    transactions,
    bankAccounts,
    investments,
    loans,
    goals,
    emergencyGoal,
  ] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: startDate, lte: endDate },
        type: { in: ["INCOME", "EXPENSE", "REFUND"] },
      },
      select: { amount: true, type: true },
    }),
    prisma.bankAccount.findMany({
      where: { userId, isActive: true },
      select: { accountType: true, currentBalance: true },
    }),
    prisma.investment.findMany({
      where: { userId, isActive: true },
      select: { currentValue: true, type: true },
    }),
    prisma.loan.findMany({
      where: { userId, isActive: true },
      select: { outstanding: true },
    }),
    prisma.goal.findMany({
      where: { userId, isCompleted: false },
      select: { name: true, target: true, current: true, color: true },
    }),
    prisma.goal.findFirst({
      where: {
        userId,
        name: { contains: "Emergency", mode: "insensitive" },
      },
    }),
  ]);

  let income = 0;
  let expenses = 0;
  for (const t of transactions) {
    const amt = decimalToNumber(t.amount);
    if (t.type === "INCOME" || t.type === "REFUND") income += amt;
    else if (t.type === "EXPENSE") expenses += amt;
  }

  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  let cashBalance = 0;
  let creditCardDebt = 0;
  for (const account of bankAccounts) {
    const balance = decimalToNumber(account.currentBalance);
    if (account.accountType === "CREDIT") {
      creditCardDebt += balance;
    } else {
      cashBalance += balance;
    }
  }

  const totalInvestments = investments.reduce(
    (sum, i) => sum + decimalToNumber(i.currentValue),
    0
  );
  const loanOutstanding = loans.reduce(
    (sum, l) => sum + decimalToNumber(l.outstanding),
    0
  );
  const netWorth = cashBalance - creditCardDebt + totalInvestments - loanOutstanding;

  const investmentAllocation = investments.reduce(
    (acc, inv) => {
      const type = inv.type;
      acc[type] = (acc[type] ?? 0) + decimalToNumber(inv.currentValue);
      return acc;
    },
    {} as Record<string, number>
  );

  return {
    income,
    expenses,
    savings,
    savingsRate,
    cashBalance,
    creditCardDebt,
    totalInvestments,
    loanOutstanding,
    netWorth,
    investmentAllocation,
    goals: goals.map((g) => ({
      name: g.name,
      target: decimalToNumber(g.target),
      current: decimalToNumber(g.current),
      color: g.color,
      progress:
        decimalToNumber(g.target) > 0
          ? (decimalToNumber(g.current) / decimalToNumber(g.target)) * 100
          : 0,
    })),
    emergencyFund: emergencyGoal
      ? {
          current: decimalToNumber(emergencyGoal.current),
          target: decimalToNumber(emergencyGoal.target),
          progress:
            decimalToNumber(emergencyGoal.target) > 0
              ? (decimalToNumber(emergencyGoal.current) /
                  decimalToNumber(emergencyGoal.target)) *
                100
              : 0,
        }
      : null,
  };
}

export async function getSpendingByCategory(month: number, year: number) {
  const session = await requireAuth();
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: session.user.id,
      type: "EXPENSE",
      date: { gte: startDate, lte: endDate },
      categoryId: { not: null },
    },
    include: { category: { select: { name: true, color: true } } },
  });

  const categoryMap = new Map<string, { name: string; color: string; amount: number }>();
  for (const t of transactions) {
    if (!t.category) continue;
    const key = t.category.name;
    const existing = categoryMap.get(key);
    const amt = decimalToNumber(t.amount);
    if (existing) {
      existing.amount += amt;
    } else {
      categoryMap.set(key, {
        name: t.category.name,
        color: t.category.color,
        amount: amt,
      });
    }
  }

  return Array.from(categoryMap.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8);
}

export async function getDailySpending(month: number, year: number) {
  const session = await requireAuth();
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);
  const daysInMonth = endDate.getDate();

  const transactions = await prisma.transaction.findMany({
    where: {
      userId: session.user.id,
      type: "EXPENSE",
      date: { gte: startDate, lte: endDate },
    },
    select: { amount: true, date: true },
  });

  const dailyMap = new Map<number, number>();
  for (let d = 1; d <= daysInMonth; d++) dailyMap.set(d, 0);

  for (const t of transactions) {
    const day = new Date(t.date).getDate();
    dailyMap.set(day, (dailyMap.get(day) ?? 0) + decimalToNumber(t.amount));
  }

  return Array.from(dailyMap.entries()).map(([day, amount]) => ({
    day: `${day}`,
    amount,
  }));
}

export async function getMonthlyTrend(months = 6) {
  const session = await requireAuth();
  const now = new Date();
  const results: { month: string; income: number; expenses: number; savings: number }[] = [];

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: session.user.id,
        date: { gte: startDate, lte: endDate },
        type: { in: ["INCOME", "EXPENSE", "REFUND"] },
      },
      select: { amount: true, type: true },
    });

    let income = 0;
    let expenses = 0;
    for (const t of transactions) {
      const amt = decimalToNumber(t.amount);
      if (t.type === "INCOME" || t.type === "REFUND") income += amt;
      else expenses += amt;
    }

    results.push({
      month: d.toLocaleString("en-IN", { month: "short" }),
      income,
      expenses,
      savings: income - expenses,
    });
  }

  return results;
}

export async function getNetWorthHistory(months = 12) {
  const session = await requireAuth();
  const snapshots = await prisma.monthlySnapshot.findMany({
    where: { userId: session.user.id },
    orderBy: [{ year: "asc" }, { month: "asc" }],
    take: months,
  });

  if (snapshots.length > 0) {
    return snapshots.map((s) => ({
      month: new Date(s.year, s.month - 1).toLocaleString("en-IN", {
        month: "short",
        year: "2-digit",
      }),
      netWorth: decimalToNumber(s.netWorth),
      cash: decimalToNumber(s.cashBalance),
      investments: decimalToNumber(s.investmentValue),
      loans: decimalToNumber(s.loanOutstanding),
    }));
  }

  // Generate from current data if no snapshots
  const stats = await getDashboardStats();
  return [
    {
      month: new Date().toLocaleString("en-IN", { month: "short", year: "2-digit" }),
      netWorth: stats.netWorth,
      cash: stats.cashBalance,
      investments: stats.totalInvestments,
      loans: stats.loanOutstanding,
    },
  ];
}

export async function saveMonthlySnapshot() {
  const session = await requireAuth();
  const stats = await getDashboardStats();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();

  await prisma.monthlySnapshot.upsert({
    where: {
      userId_month_year: {
        userId: session.user.id,
        month,
        year,
      },
    },
    create: {
      userId: session.user.id,
      month,
      year,
      income: stats.income,
      expenses: stats.expenses,
      savings: stats.savings,
      savingsRate: stats.savingsRate,
      cashBalance: stats.cashBalance,
      investmentValue: stats.totalInvestments,
      loanOutstanding: stats.loanOutstanding,
      netWorth: stats.netWorth,
    },
    update: {
      income: stats.income,
      expenses: stats.expenses,
      savings: stats.savings,
      savingsRate: stats.savingsRate,
      cashBalance: stats.cashBalance,
      investmentValue: stats.totalInvestments,
      loanOutstanding: stats.loanOutstanding,
      netWorth: stats.netWorth,
    },
  });
}

export async function globalSearch(query: string) {
  const session = await requireAuth();
  if (!query.trim()) return { transactions: [], accounts: [], investments: [], loans: [] };

  const searchFilter = { contains: query, mode: "insensitive" as const };

  const [transactions, accounts, investments, loans] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        userId: session.user.id,
        OR: [
          { merchant: searchFilter },
          { description: searchFilter },
          { notes: searchFilter },
        ],
      },
      take: 5,
      include: {
        category: { select: { name: true } },
        account: { select: { name: true } },
      },
      orderBy: { date: "desc" },
    }),
    prisma.bankAccount.findMany({
      where: {
        userId: session.user.id,
        OR: [{ name: searchFilter }, { bankName: searchFilter }],
      },
      take: 3,
    }),
    prisma.investment.findMany({
      where: {
        userId: session.user.id,
        OR: [
          { name: searchFilter },
          { ticker: searchFilter },
          { coin: searchFilter },
          { scheme: searchFilter },
        ],
      },
      take: 3,
    }),
    prisma.loan.findMany({
      where: {
        userId: session.user.id,
        OR: [{ name: searchFilter }, { lender: searchFilter }],
      },
      take: 3,
    }),
  ]);

  return { transactions, accounts, investments, loans };
}
