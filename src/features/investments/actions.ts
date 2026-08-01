"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { investmentSchema, type InvestmentInput } from "@/lib/validators";
import type { ActionResult } from "@/features/accounts/actions";
import { decimalToNumber } from "@/lib/utils";
import type { InvestmentType } from "@prisma/client";

function calcInvestmentMetrics(units: number, avgCost: number, currentPrice: number) {
  const currentValue = units * currentPrice;
  const costBasis = units * avgCost;
  const gain = currentValue - costBasis;
  const gainPercent = costBasis > 0 ? (gain / costBasis) * 100 : 0;
  return { currentValue, gain, gainPercent };
}

export async function getInvestments(type?: InvestmentType) {
  const session = await requireAuth();
  const investments = await prisma.investment.findMany({
    where: {
      userId: session.user.id,
      isActive: true,
      ...(type && { type }),
    },
    orderBy: { purchaseDate: "desc" },
  });

  const totalValue = investments.reduce(
    (sum, i) => sum + decimalToNumber(i.currentValue),
    0
  );

  return investments.map((inv) => {
    const units = decimalToNumber(inv.units);
    const avgCost = decimalToNumber(inv.averageCost);
    const currentPrice = decimalToNumber(inv.currentPrice);
    const currentValue = decimalToNumber(inv.currentValue);
    const { gain, gainPercent } = calcInvestmentMetrics(units, avgCost, currentPrice);

    return {
      ...inv,
      units,
      averageCost: avgCost,
      currentPrice,
      currentValue,
      gain,
      gainPercent,
      portfolioPercent: totalValue > 0 ? (currentValue / totalValue) * 100 : 0,
    };
  });
}

export async function getInvestmentSummary() {
  const investments = await getInvestments();
  const totalValue = investments.reduce((sum, i) => sum + i.currentValue, 0);
  const totalCost = investments.reduce(
    (sum, i) => sum + i.units * i.averageCost,
    0
  );
  const totalGain = totalValue - totalCost;

  const byType = investments.reduce(
    (acc, inv) => {
      acc[inv.type] = (acc[inv.type] ?? 0) + inv.currentValue;
      return acc;
    },
    {} as Record<string, number>
  );

  return {
    totalValue,
    totalCost,
    totalGain,
    totalGainPercent: totalCost > 0 ? (totalGain / totalCost) * 100 : 0,
    byType: Object.entries(byType).map(([type, value]) => ({
      type,
      value,
      percentage: totalValue > 0 ? (value / totalValue) * 100 : 0,
    })),
    count: investments.length,
  };
}

export async function createInvestment(
  input: InvestmentInput
): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = investmentSchema.parse(input);
    const { currentValue } = calcInvestmentMetrics(
      validated.units,
      validated.averageCost,
      validated.currentPrice
    );

    const investment = await prisma.investment.create({
      data: {
        userId: session.user.id,
        type: validated.type,
        name: validated.name,
        amc: validated.amc,
        scheme: validated.scheme,
        folio: validated.folio,
        sipAmount: validated.sipAmount,
        ticker: validated.ticker,
        exchange: validated.exchange,
        coin: validated.coin,
        network: validated.network,
        wallet: validated.wallet,
        bondType: validated.bondType,
        interestRate: validated.interestRate,
        maturityDate: validated.maturityDate,
        coupon: validated.coupon,
        purchaseDate: validated.purchaseDate,
        units: validated.units,
        averageCost: validated.averageCost,
        currentPrice: validated.currentPrice,
        currentValue,
      },
    });

    revalidatePath("/investments");
    revalidatePath("/dashboard");
    return { success: true, data: { id: investment.id } };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to create investment" };
  }
}

export async function updateInvestmentPrice(
  id: string,
  currentPrice: number
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const inv = await prisma.investment.findFirst({
      where: { id, userId: session.user.id },
    });
    if (!inv) return { success: false, error: "Investment not found" };

    const units = decimalToNumber(inv.units);
    const { currentValue } = calcInvestmentMetrics(
      units,
      decimalToNumber(inv.averageCost),
      currentPrice
    );

    await prisma.investment.update({
      where: { id },
      data: { currentPrice, currentValue },
    });

    revalidatePath("/investments");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update" };
  }
}

export async function deleteInvestment(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    await prisma.investment.updateMany({
      where: { id, userId: session.user.id },
      data: { isActive: false },
    });
    revalidatePath("/investments");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete" };
  }
}
