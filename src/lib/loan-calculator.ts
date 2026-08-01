/** Monthly EMI from principal, annual rate (%), and tenure in months */
export function calculateEMI(
  principal: number,
  annualRatePercent: number,
  months: number
): number {
  if (principal <= 0 || months <= 0) return 0;
  if (annualRatePercent === 0) return principal / months;

  const monthlyRate = annualRatePercent / 12 / 100;
  const factor = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * factor) / (factor - 1);
}

/** Tenure in months from principal, annual rate (%), and EMI */
export function calculateTenureMonths(
  principal: number,
  annualRatePercent: number,
  emi: number
): number {
  if (principal <= 0 || emi <= 0) return 0;
  if (annualRatePercent === 0) return Math.ceil(principal / emi);

  const monthlyRate = annualRatePercent / 12 / 100;
  const minEmi = principal * monthlyRate;
  if (emi <= minEmi) return 0;

  const months =
    Math.log(emi / (emi - principal * monthlyRate)) / Math.log(1 + monthlyRate);
  return Math.max(1, Math.ceil(months));
}

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export type PartPaymentStrategy = "REDUCE_TENURE" | "REDUCE_EMI";

export type ScheduleSummary = {
  totalInterest: number;
  months: number;
};

/** Total interest and months to clear a balance at a given EMI */
export function summarizeSchedule(
  balance: number,
  annualRatePercent: number,
  emi: number,
  maxMonths = 360
): ScheduleSummary {
  if (balance <= 0) return { totalInterest: 0, months: 0 };

  const monthlyRate = annualRatePercent / 12 / 100;
  let totalInterest = 0;
  let months = 0;
  let remaining = balance;

  while (remaining > 0.01 && months < maxMonths) {
    const interest = annualRatePercent === 0 ? 0 : remaining * monthlyRate;
    const principalPaid = Math.min(Math.max(emi - interest, 0), remaining);
    if (principalPaid <= 0 && remaining > 0.01) break;

    totalInterest += interest;
    remaining = Math.max(0, remaining - principalPaid);
    months++;
  }

  return { totalInterest, months };
}

export type PartPaymentSimulation = {
  newOutstanding: number;
  newEmi: number;
  newRemainingMonths: number;
  interestSaved: number;
  monthsSaved: number;
  totalInterestBefore: number;
  totalInterestAfter: number;
};

export function simulatePartPayment(params: {
  outstanding: number;
  annualRatePercent: number;
  emi: number;
  remainingMonths: number;
  partPayment: number;
  strategy: PartPaymentStrategy;
}): PartPaymentSimulation | null {
  const {
    outstanding,
    annualRatePercent,
    emi,
    remainingMonths,
    partPayment,
    strategy,
  } = params;

  if (partPayment <= 0 || partPayment > outstanding) return null;

  const before = summarizeSchedule(outstanding, annualRatePercent, emi);
  const newOutstanding = outstanding - partPayment;

  let newEmi = emi;
  let newRemainingMonths = remainingMonths;

  if (strategy === "REDUCE_TENURE") {
    newRemainingMonths = calculateTenureMonths(
      newOutstanding,
      annualRatePercent,
      emi
    );
  } else {
    newRemainingMonths = remainingMonths;
    newEmi = calculateEMI(newOutstanding, annualRatePercent, remainingMonths);
  }

  const after = summarizeSchedule(newOutstanding, annualRatePercent, newEmi);

  return {
    newOutstanding,
    newEmi: Math.round(newEmi * 100) / 100,
    newRemainingMonths,
    interestSaved: Math.max(0, before.totalInterest - after.totalInterest),
    monthsSaved: Math.max(0, before.months - after.months),
    totalInterestBefore: before.totalInterest,
    totalInterestAfter: after.totalInterest,
  };
}

export type AmortizationRow = {
  month: number;
  paymentDate: Date;
  emi: number;
  principal: number;
  interest: number;
  balance: number;
};

export function generateAmortizationSchedule(
  principal: number,
  annualRate: number,
  emi: number,
  startDate: Date,
  startMonth = 1
): AmortizationRow[] {
  const monthlyRate = annualRate / 12 / 100;
  let balance = principal;
  const schedule: AmortizationRow[] = [];

  let month = startMonth;
  while (balance > 0.01 && month <= startMonth + 359) {
    const interest = annualRate === 0 ? 0 : balance * monthlyRate;
    const principalPaid = Math.min(Math.max(emi - interest, 0), balance);
    if (principalPaid <= 0 && balance > 0.01) break;
    balance = Math.max(0, balance - principalPaid);

    const paymentDate = addMonths(startDate, month - startMonth);

    schedule.push({
      month,
      paymentDate,
      emi,
      principal: principalPaid,
      interest,
      balance,
    });
    month++;
  }

  return schedule;
}

export type PartPaymentRecord = {
  amount: number;
  paymentDate: Date;
  strategy: PartPaymentStrategy;
};

export type RebuiltLoanState = {
  outstanding: number;
  emi: number;
  remainingMonths: number;
};

/** Recompute loan state after paid EMIs and part payments */
export function rebuildLoanState(params: {
  principal: number;
  annualRatePercent: number;
  currentEmi: number;
  paidBalance: number | null;
  remainingMonths: number;
  partPayments: PartPaymentRecord[];
}): RebuiltLoanState {
  const {
    principal,
    annualRatePercent,
    currentEmi,
    paidBalance,
    remainingMonths,
    partPayments,
  } = params;

  let balance = paidBalance ?? principal;
  let emi = currentEmi;
  let monthsLeft = remainingMonths;

  const sorted = [...partPayments].sort(
    (a, b) => a.paymentDate.getTime() - b.paymentDate.getTime()
  );

  for (const payment of sorted) {
    balance = Math.max(0, balance - payment.amount);
    if (payment.strategy === "REDUCE_TENURE") {
      monthsLeft = calculateTenureMonths(balance, annualRatePercent, emi);
    } else {
      emi = calculateEMI(balance, annualRatePercent, monthsLeft);
    }
  }

  if (sorted.length === 0) {
    return {
      outstanding: balance,
      emi,
      remainingMonths: monthsLeft,
    };
  }

  monthsLeft = calculateTenureMonths(balance, annualRatePercent, emi);

  return {
    outstanding: balance,
    emi: Math.round(emi * 100) / 100,
    remainingMonths: monthsLeft,
  };
}
