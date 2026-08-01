"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth, getSession } from "@/lib/auth-server";
import { settingsSchema, type SettingsInput } from "@/lib/validators";
import type { ActionResult } from "@/features/accounts/actions";
import { decimalToNumber } from "@/lib/utils";
import { getActiveInvestmentReminderPeriod } from "@/lib/investment-reminders";

export async function getUserSettings() {
  const session = await requireAuth();
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, currency: true, language: true, theme: true },
  });
  return user;
}

export async function updateSettings(input: SettingsInput): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const validated = settingsSchema.parse(input);

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        ...(validated.name && { name: validated.name }),
        ...(validated.currency && { currency: validated.currency }),
        ...(validated.language && { language: validated.language }),
        ...(validated.theme && { theme: validated.theme }),
      },
    });

    revalidatePath("/settings");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update settings" };
  }
}

export async function exportUserData() {
  const session = await requireAuth();
  const userId = session.user.id;

  const [accounts, transactions, investments, loans, goals, budgets] =
    await Promise.all([
      prisma.bankAccount.findMany({ where: { userId } }),
      prisma.transaction.findMany({
        where: { userId },
        include: { category: true, account: true },
        orderBy: { date: "desc" },
      }),
      prisma.investment.findMany({ where: { userId } }),
      prisma.loan.findMany({ where: { userId } }),
      prisma.goal.findMany({ where: { userId } }),
      prisma.budget.findMany({ where: { userId }, include: { category: true } }),
    ]);

  return {
    exportedAt: new Date().toISOString(),
    accounts: accounts.map((a) => ({
      name: a.name,
      bankName: a.bankName,
      type: a.accountType,
      balance: decimalToNumber(a.currentBalance),
    })),
    transactions: transactions.map((t) => ({
      date: t.date.toISOString(),
      amount: decimalToNumber(t.amount),
      type: t.type,
      category: t.category?.name,
      account: t.account.name,
      merchant: t.merchant,
      description: t.description,
    })),
    investments,
    loans,
    goals,
    budgets,
  };
}

export async function getNotifications() {
  const session = await requireAuth();
  return prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
}

export async function markNotificationRead(id: string) {
  const session = await requireAuth();
  await prisma.notification.updateMany({
    where: { id, userId: session.user.id },
    data: { isRead: true },
  });
  revalidatePath("/");
}

export async function markAllNotificationsRead() {
  const session = await requireAuth();
  await prisma.notification.updateMany({
    where: { userId: session.user.id, isRead: false },
    data: { isRead: true },
  });
  revalidatePath("/");
}

export async function getUnreadNotificationCount() {
  const session = await requireAuth();
  return prisma.notification.count({
    where: { userId: session.user.id, isRead: false },
  });
}

export async function getPendingInvestmentPriceReminder() {
  const session = await requireAuth();
  return prisma.notification.findFirst({
    where: {
      userId: session.user.id,
      type: "INVESTMENT_PRICE_UPDATE",
      isRead: false,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function checkInvestmentPriceReminders() {
  const session = await getSession();
  if (!session?.user) return;

  const period = getActiveInvestmentReminderPeriod();

  if (!period) return;

  const investmentCount = await prisma.investment.count({
    where: { userId: session.user.id, isActive: true },
  });
  if (investmentCount === 0) return;

  const existing = await prisma.notification.findFirst({
    where: {
      userId: session.user.id,
      type: "INVESTMENT_PRICE_UPDATE",
      createdAt: { gte: period.startDate },
    },
  });
  if (existing) return;

  await prisma.notification.create({
    data: {
      userId: session.user.id,
      type: "INVESTMENT_PRICE_UPDATE",
      title: "Update investment prices",
      message: `It's ${period.label} — time to refresh your portfolio. Update current prices for your ${investmentCount} investment${investmentCount === 1 ? "" : "s"} to keep valuations accurate.`,
      link: "/investments",
    },
  });
}

export async function checkBudgetAlerts() {
  const session = await requireAuth();
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = now.getFullYear();
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const budgets = await prisma.budget.findMany({
    where: { userId: session.user.id, month, year },
    include: { category: true },
  });

  for (const budget of budgets) {
    const actual = await prisma.transaction.aggregate({
      where: {
        userId: session.user.id,
        categoryId: budget.categoryId,
        type: "EXPENSE",
        date: { gte: startDate, lte: endDate },
      },
      _sum: { amount: true },
    });

    const budgetAmt = decimalToNumber(budget.amount);
    const actualAmt = decimalToNumber(actual._sum.amount);

    if (actualAmt > budgetAmt) {
      const existing = await prisma.notification.findFirst({
        where: {
          userId: session.user.id,
          type: "BUDGET_EXCEEDED",
          title: { contains: budget.category.name },
          createdAt: { gte: startDate },
        },
      });

      if (!existing) {
        await prisma.notification.create({
          data: {
            userId: session.user.id,
            type: "BUDGET_EXCEEDED",
            title: `Budget exceeded: ${budget.category.name}`,
            message: `You've spent ₹${actualAmt.toLocaleString("en-IN")} against a ₹${budgetAmt.toLocaleString("en-IN")} budget.`,
            link: "/budgets",
          },
        });
      }
    }
  }
}
