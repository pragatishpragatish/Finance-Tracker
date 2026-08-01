"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import {
  transactionSchema,
  transferSchema,
  incomeAllocationSchema,
  type TransactionInput,
  type TransferInput,
  type IncomeAllocationInput,
} from "@/lib/validators";
import type { ActionResult } from "@/features/accounts/actions";
import { Prisma, TransactionType } from "@prisma/client";
import {
  getTransactionBalanceDelta,
  getTransferBalanceDelta,
} from "@/lib/account-balance";

export type TransactionFilters = {
  startDate?: Date;
  endDate?: Date;
  accountId?: string;
  categoryId?: string;
  type?: TransactionType;
  search?: string;
  limit?: number;
  offset?: number;
};

export async function getTransactions(filters: TransactionFilters = {}) {
  const session = await requireAuth();
  const { startDate, endDate, accountId, categoryId, type, search, limit = 50, offset = 0 } = filters;

  const where: Prisma.TransactionWhereInput = {
    userId: session.user.id,
    ...(startDate && endDate && {
      date: { gte: startDate, lte: endDate },
    }),
    ...(accountId && { accountId }),
    ...(categoryId && { categoryId }),
    ...(type && { type }),
    ...(search && {
      OR: [
        { merchant: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const [transactions, total] = await Promise.all([
    prisma.transaction.findMany({
      where,
      include: {
        account: { select: { id: true, name: true, color: true, icon: true } },
        category: { select: { id: true, name: true, icon: true, color: true } },
        tag: { select: { id: true, name: true, color: true } },
      },
      orderBy: { date: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.transaction.count({ where }),
  ]);

  return { transactions, total };
}

export async function getTransaction(id: string) {
  const session = await requireAuth();
  return prisma.transaction.findFirst({
    where: { id, userId: session.user.id },
    include: {
      account: true,
      category: true,
      tag: true,
    },
  });
}

export async function createTransaction(
  input: TransactionInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = transactionSchema.parse(input);

    const transaction = await prisma.$transaction(async (tx) => {
      const newTransaction = await tx.transaction.create({
        data: {
          userId: session.user.id,
          amount: validated.amount,
          type: validated.type,
          categoryId: validated.categoryId,
          accountId: validated.accountId,
          date: validated.date,
          merchant: validated.merchant,
          description: validated.description,
          notes: validated.notes,
          tagId: validated.tagId,
        },
      });

      // Update account balance based on transaction type
      const account = await tx.bankAccount.findFirst({
        where: { id: validated.accountId, userId: session.user.id },
      });
      if (account) {
        const delta = getTransactionBalanceDelta(
          account.accountType,
          validated.type,
          validated.amount
        );
        if (delta !== 0) {
          await tx.bankAccount.update({
            where: { id: validated.accountId },
            data: { currentBalance: { increment: delta } },
          });
        }
      }

      return newTransaction;
    });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/accounts");
    return { success: true, data: { id: transaction.id } };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to create transaction" };
  }
}

export async function updateTransaction(
  id: string,
  input: Partial<TransactionInput>
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const validated = transactionSchema.partial().parse(input);

    const existing = await prisma.transaction.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return { success: false, error: "Transaction not found" };
    }

    await prisma.$transaction(async (tx) => {
      const oldAccount = await tx.bankAccount.findFirst({
        where: { id: existing.accountId, userId: session.user.id },
      });

      // Reverse old balance effect
      if (oldAccount) {
        const reverseDelta = -getTransactionBalanceDelta(
          oldAccount.accountType,
          existing.type,
          Number(existing.amount)
        );
        if (reverseDelta !== 0) {
          await tx.bankAccount.update({
            where: { id: existing.accountId },
            data: { currentBalance: { increment: reverseDelta } },
          });
        }
      }

      await tx.transaction.update({
        where: { id },
        data: validated,
      });

      // Apply new balance effect
      const newType = validated.type ?? existing.type;
      const newAmount = Number(validated.amount ?? existing.amount);
      const newAccountId = validated.accountId ?? existing.accountId;
      const newAccount = await tx.bankAccount.findFirst({
        where: { id: newAccountId, userId: session.user.id },
      });
      if (newAccount) {
        const delta = getTransactionBalanceDelta(
          newAccount.accountType,
          newType,
          newAmount
        );
        if (delta !== 0) {
          await tx.bankAccount.update({
            where: { id: newAccountId },
            data: { currentBalance: { increment: delta } },
          });
        }
      }
    });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/accounts");
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to update transaction" };
  }
}

export async function deleteTransaction(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();

    const existing = await prisma.transaction.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return { success: false, error: "Transaction not found" };
    }

    await prisma.$transaction(async (tx) => {
      const account = await tx.bankAccount.findFirst({
        where: { id: existing.accountId, userId: session.user.id },
      });
      if (account) {
        const reverseDelta = -getTransactionBalanceDelta(
          account.accountType,
          existing.type,
          Number(existing.amount)
        );
        if (reverseDelta !== 0) {
          await tx.bankAccount.update({
            where: { id: existing.accountId },
            data: { currentBalance: { increment: reverseDelta } },
          });
        }
      }

      await tx.transaction.delete({ where: { id } });
    });

    revalidatePath("/transactions");
    revalidatePath("/dashboard");
    revalidatePath("/accounts");
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to delete transaction" };
  }
}

export async function createTransfer(
  input: TransferInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = transferSchema.parse(input);

    const transfer = await prisma.$transaction(async (tx) => {
      const transferRecord = await tx.transfer.create({
        data: {
          userId: session.user.id,
          fromAccountId: validated.fromAccountId,
          toAccountId: validated.toAccountId,
          amount: validated.amount,
          date: validated.date,
          description: validated.description,
        },
      });

      // Get transfer category
      const transferCategory = await tx.category.findFirst({
        where: {
          name: "Transfer",
          OR: [{ userId: session.user.id }, { isDefault: true }],
        },
      });

      // Create outgoing transaction
      await tx.transaction.create({
        data: {
          userId: session.user.id,
          amount: validated.amount,
          type: "TRANSFER",
          accountId: validated.fromAccountId,
          categoryId: transferCategory?.id,
          date: validated.date,
          description: validated.description ?? "Transfer Out",
          transferId: transferRecord.id,
        },
      });

      // Create incoming transaction
      await tx.transaction.create({
        data: {
          userId: session.user.id,
          amount: validated.amount,
          type: "TRANSFER",
          accountId: validated.toAccountId,
          categoryId: transferCategory?.id,
          date: validated.date,
          description: validated.description ?? "Transfer In",
          transferId: transferRecord.id,
        },
      });

      // Update balances
      const [fromAccount, toAccount] = await Promise.all([
        tx.bankAccount.findFirst({
          where: { id: validated.fromAccountId, userId: session.user.id },
        }),
        tx.bankAccount.findFirst({
          where: { id: validated.toAccountId, userId: session.user.id },
        }),
      ]);

      if (fromAccount) {
        const fromDelta = getTransferBalanceDelta(
          fromAccount.accountType,
          "out",
          validated.amount
        );
        await tx.bankAccount.update({
          where: { id: validated.fromAccountId },
          data: { currentBalance: { increment: fromDelta } },
        });
      }

      if (toAccount) {
        const toDelta = getTransferBalanceDelta(
          toAccount.accountType,
          "in",
          validated.amount
        );
        await tx.bankAccount.update({
          where: { id: validated.toAccountId },
          data: { currentBalance: { increment: toDelta } },
        });
      }

      return transferRecord;
    });

    revalidatePath("/transactions");
    revalidatePath("/transfers");
    revalidatePath("/dashboard");
    revalidatePath("/accounts");
    return { success: true, data: { id: transfer.id } };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to create transfer" };
  }
}

export async function processIncomeAllocation(
  input: IncomeAllocationInput
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const validated = incomeAllocationSchema.parse(input);

    const depositAccount = await prisma.bankAccount.findFirst({
      where: {
        id: validated.depositAccountId,
        userId: session.user.id,
        isActive: true,
      },
    });

    if (!depositAccount) {
      return { success: false, error: "Deposit account not found" };
    }

    const transferCategory = await prisma.category.findFirst({
      where: {
        name: "Transfer",
        OR: [{ userId: session.user.id }, { isDefault: true }],
      },
    });

    await prisma.$transaction(async (tx) => {
      await tx.transaction.create({
        data: {
          userId: session.user.id,
          amount: validated.amount,
          type: "INCOME",
          accountId: validated.depositAccountId,
          categoryId: validated.categoryId,
          date: validated.date,
          merchant: validated.description ?? "Income",
          description: validated.description ?? "Income received",
        },
      });

      const incomeDelta = getTransactionBalanceDelta(
        depositAccount.accountType,
        "INCOME",
        validated.amount
      );
      await tx.bankAccount.update({
        where: { id: validated.depositAccountId },
        data: { currentBalance: { increment: incomeDelta } },
      });

      for (const allocation of validated.transfers) {
        if (allocation.toAccountId === validated.depositAccountId) {
          continue;
        }

        const targetAccount = await tx.bankAccount.findFirst({
          where: {
            id: allocation.toAccountId,
            userId: session.user.id,
            isActive: true,
          },
        });

        if (!targetAccount) continue;

        const label =
          allocation.note?.trim() ||
          targetAccount.name;

        const transferRecord = await tx.transfer.create({
          data: {
            userId: session.user.id,
            fromAccountId: validated.depositAccountId,
            toAccountId: allocation.toAccountId,
            amount: allocation.amount,
            date: validated.date,
            description: allocation.note ?? `Transfer to ${targetAccount.name}`,
          },
        });

        await tx.transaction.createMany({
          data: [
            {
              userId: session.user.id,
              amount: allocation.amount,
              type: "TRANSFER",
              accountId: validated.depositAccountId,
              categoryId: transferCategory?.id,
              date: validated.date,
              description: `Transfer to ${label}`,
              transferId: transferRecord.id,
            },
            {
              userId: session.user.id,
              amount: allocation.amount,
              type: "TRANSFER",
              accountId: allocation.toAccountId,
              categoryId: transferCategory?.id,
              date: validated.date,
              description: `Transfer from ${depositAccount.name}`,
              transferId: transferRecord.id,
            },
          ],
        });

        const fromDelta = getTransferBalanceDelta(
          depositAccount.accountType,
          "out",
          allocation.amount
        );
        const toDelta = getTransferBalanceDelta(
          targetAccount.accountType,
          "in",
          allocation.amount
        );

        await tx.bankAccount.update({
          where: { id: validated.depositAccountId },
          data: { currentBalance: { increment: fromDelta } },
        });

        await tx.bankAccount.update({
          where: { id: allocation.toAccountId },
          data: { currentBalance: { increment: toDelta } },
        });
      }
    });

    revalidatePath("/transactions");
    revalidatePath("/transfers");
    revalidatePath("/dashboard");
    revalidatePath("/accounts");
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to process income allocation" };
  }
}

export async function getMonthlySummary(month: number, year: number) {
  const session = await requireAuth();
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
    const amount = Number(t.amount);
    if (t.type === "INCOME") income += amount;
    else if (t.type === "EXPENSE") expenses += amount;
    else if (t.type === "REFUND") income += amount;
  }

  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  return { income, expenses, savings, savingsRate };
}
