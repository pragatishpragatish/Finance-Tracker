"use server";

import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { decimalToNumber } from "@/lib/utils";
import { getMonthlySummary } from "@/features/transactions/actions";
import { getTotalCashBalance } from "@/features/accounts/actions";
import { getInvestmentSummary } from "@/features/investments/actions";
import { getTotalLoanOutstanding } from "@/features/loans/actions";

export async function getReportData(
  type: "monthly" | "yearly" | "category" | "account" | "cashflow" | "networth",
  month?: number,
  year?: number
) {
  const session = await requireAuth();
  const userId = session.user.id;
  const now = new Date();
  const m = month ?? now.getMonth() + 1;
  const y = year ?? now.getFullYear();

  switch (type) {
    case "monthly": {
      const summary = await getMonthlySummary(m, y);
      const startDate = new Date(y, m - 1, 1);
      const endDate = new Date(y, m, 0, 23, 59, 59);
      const byCategory = await prisma.transaction.groupBy({
        by: ["categoryId"],
        where: {
          userId,
          type: "EXPENSE",
          date: { gte: startDate, lte: endDate },
          categoryId: { not: null },
        },
        _sum: { amount: true },
      });
      const categories = await prisma.category.findMany({
        where: { id: { in: byCategory.map((c) => c.categoryId!).filter(Boolean) } },
      });
      return {
        summary,
        categories: byCategory.map((c) => ({
          category: categories.find((cat) => cat.id === c.categoryId)?.name ?? "Other",
          amount: decimalToNumber(c._sum.amount),
        })),
      };
    }
    case "yearly": {
      const months = [];
      for (let i = 1; i <= 12; i++) {
        const summary = await getMonthlySummary(i, y);
        months.push({ month: i, ...summary });
      }
      const totalIncome = months.reduce((s, m) => s + m.income, 0);
      const totalExpenses = months.reduce((s, m) => s + m.expenses, 0);
      return { months, totalIncome, totalExpenses, totalSavings: totalIncome - totalExpenses };
    }
    case "category": {
      const startDate = new Date(y, m - 1, 1);
      const endDate = new Date(y, m, 0, 23, 59, 59);
      const transactions = await prisma.transaction.findMany({
        where: {
          userId,
          type: "EXPENSE",
          date: { gte: startDate, lte: endDate },
        },
        include: { category: true },
      });
      const map = new Map<string, number>();
      for (const t of transactions) {
        const name = t.category?.name ?? "Uncategorized";
        map.set(name, (map.get(name) ?? 0) + decimalToNumber(t.amount));
      }
      return Array.from(map.entries())
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount);
    }
    case "account": {
      const accounts = await prisma.bankAccount.findMany({
        where: { userId, isActive: true },
        include: {
          _count: { select: { transactions: true } },
        },
      });
      return accounts.map((a) => ({
        name: a.name,
        bankName: a.bankName,
        balance: decimalToNumber(a.currentBalance),
        transactions: a._count.transactions,
      }));
    }
    case "cashflow": {
      const months = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(y, m - 1 - i, 1);
        const summary = await getMonthlySummary(d.getMonth() + 1, d.getFullYear());
        months.push({
          month: d.toLocaleString("en-IN", { month: "short", year: "2-digit" }),
          ...summary,
        });
      }
      return months;
    }
    case "networth": {
      const cash = await getTotalCashBalance();
      const investments = await getInvestmentSummary();
      const loans = await getTotalLoanOutstanding();
      return {
        cash,
        investments: investments.totalValue,
        loans,
        netWorth: cash + investments.totalValue - loans,
      };
    }
    default:
      return null;
  }
}

export async function getTransfers() {
  const session = await requireAuth();
  return prisma.transfer.findMany({
    where: { userId: session.user.id },
    include: {
      fromAccount: { select: { name: true, color: true } },
      toAccount: { select: { name: true, color: true } },
    },
    orderBy: { date: "desc" },
    take: 50,
  });
}
