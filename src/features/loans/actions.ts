"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import {
  loanSchema,
  partPaymentSchema,
  type LoanInput,
  type PartPaymentInput,
} from "@/lib/validators";
import type { ActionResult } from "@/features/accounts/actions";
import { decimalToNumber } from "@/lib/utils";
import {
  addMonths,
  generateAmortizationSchedule,
  rebuildLoanState,
  type PartPaymentStrategy,
} from "@/lib/loan-calculator";

function mapLoanNumbers<T extends { principal: unknown; outstanding: unknown }>(
  loan: T
) {
  const principal = decimalToNumber(loan.principal);
  const outstanding = decimalToNumber(loan.outstanding);
  const progress =
    principal > 0 ? ((principal - outstanding) / principal) * 100 : 0;
  return { ...loan, principal, outstanding, progress };
}

export async function getLoans() {
  const session = await requireAuth();
  const loans = await prisma.loan.findMany({
    where: { userId: session.user.id, isActive: true },
    orderBy: { startDate: "desc" },
    include: {
      _count: { select: { partPayments: true } },
      partPayments: { select: { amount: true } },
    },
  });

  return loans.map((loan) => {
    const mapped = mapLoanNumbers(loan);
    const totalPartPayments = loan.partPayments.reduce(
      (sum, p) => sum + decimalToNumber(p.amount),
      0
    );
    return {
      ...mapped,
      partPaymentCount: loan._count.partPayments,
      totalPartPayments,
    };
  });
}

export async function getLoanWithSchedule(id: string) {
  const session = await requireAuth();
  const loan = await prisma.loan.findFirst({
    where: { id, userId: session.user.id },
    include: {
      amortizationItems: { orderBy: { month: "asc" } },
      partPayments: { orderBy: { paymentDate: "asc" } },
    },
  });
  if (!loan) return null;

  return {
    ...mapLoanNumbers(loan),
    emi: decimalToNumber(loan.emi),
    interestRate: decimalToNumber(loan.interestRate),
    amortizationItems: loan.amortizationItems.map((item) => ({
      ...item,
      emi: decimalToNumber(item.emi),
      principal: decimalToNumber(item.principal),
      interest: decimalToNumber(item.interest),
      balance: decimalToNumber(item.balance),
    })),
    partPayments: loan.partPayments.map((p) => ({
      ...p,
      amount: decimalToNumber(p.amount),
    })),
  };
}

export async function createLoan(
  input: LoanInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = loanSchema.parse(input);

    const schedule = generateAmortizationSchedule(
      validated.principal,
      validated.interestRate,
      validated.emi,
      validated.startDate
    );

    const nextEmiDate =
      validated.nextEmiDate ?? addMonths(validated.startDate, 1);

    const loan = await prisma.loan.create({
      data: {
        userId: session.user.id,
        name: validated.name,
        type: validated.type,
        lender: validated.lender,
        principal: validated.principal,
        interestRate: validated.interestRate,
        emi: validated.emi,
        outstanding: validated.outstanding,
        remainingMonths: validated.remainingMonths,
        startDate: validated.startDate,
        nextEmiDate,
        amortizationItems: {
          create: schedule.map((item) => ({
            month: item.month,
            paymentDate: item.paymentDate,
            emi: item.emi,
            principal: item.principal,
            interest: item.interest,
            balance: item.balance,
          })),
        },
      },
    });

    revalidatePath("/loans");
    revalidatePath("/dashboard");
    return { success: true, data: { id: loan.id } };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create loan",
    };
  }
}

async function applyLoanSchedule(
  loanId: string,
  outstanding: number,
  emi: number,
  remainingMonths: number,
  annualRate: number,
  scheduleStartDate: Date,
  startMonth: number
) {
  const schedule =
    outstanding > 0.01
      ? generateAmortizationSchedule(
          outstanding,
          annualRate,
          emi,
          scheduleStartDate,
          startMonth
        )
      : [];

  await prisma.$transaction(async (tx) => {
    await tx.amortizationItem.deleteMany({
      where: { loanId, isPaid: false },
    });

    if (schedule.length > 0) {
      await tx.amortizationItem.createMany({
        data: schedule.map((item) => ({
          loanId,
          month: item.month,
          paymentDate: item.paymentDate,
          emi: item.emi,
          principal: item.principal,
          interest: item.interest,
          balance: item.balance,
        })),
      });
    }

    await tx.loan.update({
      where: { id: loanId },
      data: {
        outstanding,
        emi,
        remainingMonths: outstanding > 0.01 ? remainingMonths : 0,
        nextEmiDate: schedule[0]?.paymentDate ?? null,
      },
    });
  });
}

async function recalculateLoanFromPartPayments(
  loanId: string,
  userId: string
) {
  const loan = await prisma.loan.findFirst({
    where: { id: loanId, userId },
    include: {
      amortizationItems: { orderBy: { month: "asc" } },
      partPayments: { orderBy: { paymentDate: "asc" } },
    },
  });
  if (!loan) throw new Error("Loan not found");

  const paidItems = loan.amortizationItems.filter((i) => i.isPaid);
  const lastPaid = paidItems[paidItems.length - 1];
  const unpaidItems = loan.amortizationItems.filter((i) => !i.isPaid);

  const rebuilt = rebuildLoanState({
    principal: decimalToNumber(loan.principal),
    annualRatePercent: decimalToNumber(loan.interestRate),
    currentEmi: decimalToNumber(loan.emi),
    paidBalance: lastPaid ? decimalToNumber(lastPaid.balance) : null,
    remainingMonths: unpaidItems.length || loan.remainingMonths,
    partPayments: loan.partPayments.map((p) => ({
      amount: decimalToNumber(p.amount),
      paymentDate: p.paymentDate,
      strategy: p.strategy as PartPaymentStrategy,
    })),
  });

  const scheduleStartDate =
    unpaidItems[0]?.paymentDate ??
    loan.nextEmiDate ??
    addMonths(loan.startDate, paidItems.length + 1);
  const startMonth = (lastPaid?.month ?? 0) + 1;

  await applyLoanSchedule(
    loanId,
    rebuilt.outstanding,
    rebuilt.emi,
    rebuilt.remainingMonths,
    decimalToNumber(loan.interestRate),
    scheduleStartDate,
    startMonth
  );
}

export async function recordPartPayment(
  input: PartPaymentInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = partPaymentSchema.parse(input);

    const loan = await prisma.loan.findFirst({
      where: { id: validated.loanId, userId: session.user.id, isActive: true },
    });
    if (!loan) return { success: false, error: "Loan not found" };

    const outstanding = decimalToNumber(loan.outstanding);
    if (validated.amount > outstanding) {
      return {
        success: false,
        error: "Part payment cannot exceed outstanding balance",
      };
    }

    const payment = await prisma.loanPartPayment.create({
      data: {
        loanId: validated.loanId,
        amount: validated.amount,
        paymentDate: validated.paymentDate,
        strategy: validated.strategy,
        notes: validated.notes,
      },
    });

    await recalculateLoanFromPartPayments(validated.loanId, session.user.id);

    revalidatePath("/loans");
    revalidatePath("/dashboard");
    return { success: true, data: { id: payment.id } };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to record part payment",
    };
  }
}

export async function updatePartPayment(
  id: string,
  input: Omit<PartPaymentInput, "loanId">
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const validated = partPaymentSchema
      .omit({ loanId: true })
      .parse(input);

    const existing = await prisma.loanPartPayment.findFirst({
      where: { id },
      include: { loan: true },
    });
    if (!existing || existing.loan.userId !== session.user.id) {
      return { success: false, error: "Part payment not found" };
    }

    await prisma.loanPartPayment.update({
      where: { id },
      data: validated,
    });

    await recalculateLoanFromPartPayments(existing.loanId, session.user.id);

    revalidatePath("/loans");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to update part payment",
    };
  }
}

export async function deletePartPayment(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();

    const existing = await prisma.loanPartPayment.findFirst({
      where: { id },
      include: { loan: true },
    });
    if (!existing || existing.loan.userId !== session.user.id) {
      return { success: false, error: "Part payment not found" };
    }

    await prisma.loanPartPayment.delete({ where: { id } });
    await recalculateLoanFromPartPayments(existing.loanId, session.user.id);

    revalidatePath("/loans");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error:
        error instanceof Error ? error.message : "Failed to delete part payment",
    };
  }
}

export async function payEmi(loanId: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const loan = await prisma.loan.findFirst({
      where: { id: loanId, userId: session.user.id },
      include: {
        amortizationItems: {
          where: { isPaid: false },
          orderBy: { month: "asc" },
          take: 1,
        },
      },
    });

    if (!loan) return { success: false, error: "Loan not found" };
    const nextItem = loan.amortizationItems[0];
    if (!nextItem) return { success: false, error: "No pending EMI" };

    const nextUnpaid = await prisma.amortizationItem.findFirst({
      where: { loanId, isPaid: false },
      orderBy: { month: "asc" },
      skip: 1,
    });

    await prisma.$transaction([
      prisma.amortizationItem.update({
        where: { id: nextItem.id },
        data: { isPaid: true },
      }),
      prisma.loan.update({
        where: { id: loanId },
        data: {
          outstanding: nextItem.balance,
          remainingMonths: { decrement: 1 },
          nextEmiDate: nextUnpaid?.paymentDate ?? null,
        },
      }),
    ]);

    revalidatePath("/loans");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to pay EMI",
    };
  }
}

export async function deleteLoan(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    await prisma.loan.updateMany({
      where: { id, userId: session.user.id },
      data: { isActive: false },
    });
    revalidatePath("/loans");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to delete loan",
    };
  }
}

export async function getTotalLoanOutstanding() {
  const session = await requireAuth();
  const result = await prisma.loan.aggregate({
    where: { userId: session.user.id, isActive: true },
    _sum: { outstanding: true },
  });
  return decimalToNumber(result._sum.outstanding);
}
