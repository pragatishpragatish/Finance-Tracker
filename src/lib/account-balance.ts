import type { AccountType, TransactionType } from "@prisma/client";

export function isCreditAccount(accountType: AccountType | string): boolean {
  return accountType === "CREDIT";
}

/** Signed delta to apply via `currentBalance: { increment: delta }` */
export function getTransactionBalanceDelta(
  accountType: AccountType | string,
  type: TransactionType,
  amount: number
): number {
  const credit = isCreditAccount(accountType);
  switch (type) {
    case "INCOME":
    case "REFUND":
      return credit ? -amount : amount;
    case "EXPENSE":
    case "INVESTMENT":
    case "LOAN":
      return credit ? amount : -amount;
    default:
      return 0;
  }
}

/** Signed delta for transfer legs (out = money leaving, in = money arriving) */
export function getTransferBalanceDelta(
  accountType: AccountType | string,
  direction: "out" | "in",
  amount: number
): number {
  const credit = isCreditAccount(accountType);
  if (direction === "out") {
    return credit ? amount : -amount;
  }
  return credit ? -amount : amount;
}

export function getAvailableCredit(
  creditLimit: number | null | undefined,
  outstanding: number
): number | null {
  if (creditLimit == null || creditLimit <= 0) return null;
  return Math.max(0, creditLimit - outstanding);
}

export function getCreditUtilization(
  creditLimit: number | null | undefined,
  outstanding: number
): number | null {
  if (creditLimit == null || creditLimit <= 0) return null;
  return Math.min(100, (outstanding / creditLimit) * 100);
}
