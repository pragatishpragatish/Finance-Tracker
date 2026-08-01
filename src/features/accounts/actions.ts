"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { accountSchema, type AccountFormInput, type AccountInput } from "@/lib/validators";
import { Prisma } from "@prisma/client";

export type ActionResult<T = void> = {
  success: boolean;
  data?: T;
  error?: string;
};

export async function getAccounts() {
  const session = await requireAuth();
  return prisma.bankAccount.findMany({
    where: { userId: session.user.id, isActive: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
  });
}

export async function getAccount(id: string) {
  const session = await requireAuth();
  return prisma.bankAccount.findFirst({
    where: { id, userId: session.user.id },
  });
}

export async function createAccount(
  input: AccountInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = accountSchema.parse(input);

    const existingCount = await prisma.bankAccount.count({
      where: { userId: session.user.id, isActive: true },
    });

    const shouldBeDefault =
      validated.isDefault || existingCount === 0;

    if (shouldBeDefault && existingCount > 0) {
      await prisma.bankAccount.updateMany({
        where: { userId: session.user.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    const account = await prisma.bankAccount.create({
      data: {
        userId: session.user.id,
        name: validated.name,
        bankName: validated.bankName,
        accountType: validated.accountType,
        openingBalance: validated.openingBalance,
        currentBalance: validated.openingBalance,
        creditLimit: validated.accountType === "CREDIT" ? validated.creditLimit : null,
        statementDay: validated.accountType === "CREDIT" ? validated.statementDay : null,
        paymentDueDay: validated.accountType === "CREDIT" ? validated.paymentDueDay : null,
        color: validated.color,
        icon: validated.accountType === "CREDIT" ? "credit-card" : validated.icon,
        isDefault: shouldBeDefault,
      },
    });

    revalidatePath("/accounts");
    revalidatePath("/dashboard");
    return { success: true, data: { id: account.id } };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to create account" };
  }
}

export async function createAccountsBatch(
  accounts: AccountFormInput[]
): Promise<ActionResult<{ count: number }>> {
  try {
    const session = await requireAuth();
    if (accounts.length === 0) {
      return { success: false, error: "Add at least one account" };
    }

    const validated = accounts.map((a) => accountSchema.parse(a));
    const existingCount = await prisma.bankAccount.count({
      where: { userId: session.user.id, isActive: true },
    });

    await prisma.bankAccount.createMany({
      data: validated.map((account, index) => ({
        userId: session.user.id,
        name: account.name,
        bankName: account.bankName,
        accountType: account.accountType,
        openingBalance: account.openingBalance,
        currentBalance: account.openingBalance,
        creditLimit: account.accountType === "CREDIT" ? account.creditLimit : null,
        statementDay: account.accountType === "CREDIT" ? account.statementDay : null,
        paymentDueDay: account.accountType === "CREDIT" ? account.paymentDueDay : null,
        color: account.color,
        icon: account.accountType === "CREDIT" ? "credit-card" : account.icon,
        isDefault: existingCount === 0 && index === 0,
      })),
    });

    revalidatePath("/accounts");
    revalidatePath("/dashboard");
    return { success: true, data: { count: validated.length } };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to create accounts" };
  }
}

export async function hasAccounts(): Promise<boolean> {
  const session = await requireAuth();
  const count = await prisma.bankAccount.count({
    where: { userId: session.user.id, isActive: true },
  });
  return count > 0;
}

export async function updateAccount(
  id: string,
  input: Partial<AccountInput>
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const validated = accountSchema.partial().parse(input);

    const existing = await prisma.bankAccount.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return { success: false, error: "Account not found" };
    }

    await prisma.bankAccount.update({
      where: { id },
      data: {
        ...validated,
        ...(validated.accountType && validated.accountType !== "CREDIT"
          ? { creditLimit: null, statementDay: null, paymentDueDay: null }
          : {}),
      },
    });

    revalidatePath("/accounts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to update account" };
  }
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();

    const existing = await prisma.bankAccount.findFirst({
      where: { id, userId: session.user.id },
      include: { _count: { select: { transactions: true } } },
    });

    if (!existing) {
      return { success: false, error: "Account not found" };
    }

    if (existing._count.transactions > 0) {
      await prisma.bankAccount.update({
        where: { id },
        data: { isActive: false },
      });
    } else {
      await prisma.bankAccount.delete({ where: { id } });
    }

    revalidatePath("/accounts");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    if (error instanceof Error) {
      return { success: false, error: error.message };
    }
    return { success: false, error: "Failed to delete account" };
  }
}

export async function getTotalCashBalance(): Promise<number> {
  const session = await requireAuth();
  const result = await prisma.bankAccount.aggregate({
    where: {
      userId: session.user.id,
      isActive: true,
      accountType: { not: "CREDIT" },
    },
    _sum: { currentBalance: true },
  });
  return Number(result._sum.currentBalance ?? 0);
}

export async function getTotalCreditCardDebt(): Promise<number> {
  const session = await requireAuth();
  const result = await prisma.bankAccount.aggregate({
    where: {
      userId: session.user.id,
      isActive: true,
      accountType: "CREDIT",
    },
    _sum: { currentBalance: true },
  });
  return Number(result._sum.currentBalance ?? 0);
}

export async function updateAccountBalance(
  accountId: string,
  amount: Prisma.Decimal | number,
  operation: "add" | "subtract"
) {
  const delta = operation === "add" ? amount : -Number(amount);
  await prisma.bankAccount.update({
    where: { id: accountId },
    data: {
      currentBalance: { increment: delta },
    },
  });
}
