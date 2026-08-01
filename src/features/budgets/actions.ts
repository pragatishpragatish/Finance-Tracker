"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { budgetSchema, type BudgetInput } from "@/lib/validators";
import type { ActionResult } from "@/features/accounts/actions";
import { decimalToNumber } from "@/lib/utils";

export async function getBudgets(month: number, year: number) {
  const session = await requireAuth();
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59);

  const budgets = await prisma.budget.findMany({
    where: { userId: session.user.id, month, year },
    include: { category: { select: { id: true, name: true, color: true, icon: true } } },
  });

  const budgetsWithActual = await Promise.all(
    budgets.map(async (budget) => {
      const actual = await prisma.transaction.aggregate({
        where: {
          userId: session.user.id,
          categoryId: budget.categoryId,
          type: "EXPENSE",
          date: { gte: startDate, lte: endDate },
        },
        _sum: { amount: true },
      });

      const budgetAmount = decimalToNumber(budget.amount);
      const actualAmount = decimalToNumber(actual._sum.amount);
      const percentage = budgetAmount > 0 ? (actualAmount / budgetAmount) * 100 : 0;

      return {
        ...budget,
        budgetAmount,
        actualAmount,
        percentage,
        remaining: budgetAmount - actualAmount,
        isExceeded: actualAmount > budgetAmount,
      };
    })
  );

  return budgetsWithActual;
}

export async function createBudget(input: BudgetInput): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = budgetSchema.parse(input);

    const budget = await prisma.budget.upsert({
      where: {
        userId_categoryId_month_year: {
          userId: session.user.id,
          categoryId: validated.categoryId,
          month: validated.month,
          year: validated.year,
        },
      },
      create: {
        userId: session.user.id,
        categoryId: validated.categoryId,
        amount: validated.amount,
        month: validated.month,
        year: validated.year,
      },
      update: { amount: validated.amount },
    });

    revalidatePath("/budgets");
    return { success: true, data: { id: budget.id } };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to create budget" };
  }
}

export async function deleteBudget(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    await prisma.budget.deleteMany({
      where: { id, userId: session.user.id },
    });
    revalidatePath("/budgets");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete budget" };
  }
}
