import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Please enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters"),
    email: z.string().email("Please enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export const accountSchema = z.object({
  name: z.string().min(1, "Account name is required"),
  bankName: z.string().min(1, "Institution name is required"),
  accountType: z.enum([
    "SAVINGS",
    "CURRENT",
    "CREDIT",
    "WALLET",
    "INVESTMENT",
    "OTHER",
  ]),
  openingBalance: z.coerce.number().default(0),
  creditLimit: z.coerce.number().min(0).optional().nullable(),
  statementDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  paymentDueDay: z.coerce.number().int().min(1).max(31).optional().nullable(),
  color: z.string().default("#10b981"),
  icon: z.string().default("wallet"),
  isDefault: z.boolean().optional().default(false),
});

export type AccountFormInput = z.input<typeof accountSchema>;
export type AccountInput = z.output<typeof accountSchema>;

export const transactionSchema = z.object({
  amount: z.coerce.number().positive("Amount must be positive"),
  type: z.enum([
    "INCOME",
    "EXPENSE",
    "TRANSFER",
    "INVESTMENT",
    "LOAN",
    "REFUND",
  ]),
  categoryId: z.string().optional().nullable(),
  accountId: z.string().min(1, "Account is required"),
  date: z.coerce.date(),
  merchant: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  tagId: z.string().optional().nullable(),
});

export const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, "Source account is required"),
    toAccountId: z.string().min(1, "Destination account is required"),
    amount: z.coerce.number().positive("Amount must be positive"),
    date: z.coerce.date(),
    description: z.string().optional().nullable(),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: "Cannot transfer to the same account",
    path: ["toAccountId"],
  });

export const incomeAllocationSchema = z
  .object({
    amount: z.coerce.number().positive("Amount must be positive"),
    depositAccountId: z.string().min(1, "Deposit account is required"),
    categoryId: z.string().optional().nullable(),
    description: z.string().optional().nullable(),
    date: z.coerce.date(),
    transfers: z
      .array(
        z.object({
          toAccountId: z.string().min(1),
          amount: z.coerce.number().positive(),
          note: z.string().optional().nullable(),
        })
      )
      .default([]),
  })
  .refine(
    (data) => {
      const total = data.transfers.reduce((sum, t) => sum + t.amount, 0);
      return total <= data.amount;
    },
    { message: "Transfer allocations exceed income amount", path: ["transfers"] }
  );

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type TransactionInput = z.infer<typeof transactionSchema>;
export type TransferFormInput = z.input<typeof transferSchema>;
export type TransferInput = z.output<typeof transferSchema>;
export type IncomeAllocationFormInput = z.input<typeof incomeAllocationSchema>;
export type IncomeAllocationInput = z.output<typeof incomeAllocationSchema>;

export const budgetSchema = z.object({
  categoryId: z.string().min(1, "Category is required"),
  amount: z.coerce.number().positive("Amount must be positive"),
  month: z.coerce.number().min(1).max(12),
  year: z.coerce.number().min(2000),
});

export const investmentSchema = z.object({
  type: z.enum(["MUTUAL_FUND", "STOCK", "CRYPTO", "BOND", "GOLD", "OTHER"]),
  name: z.string().min(1, "Name is required"),
  amc: z.string().optional().nullable(),
  scheme: z.string().optional().nullable(),
  folio: z.string().optional().nullable(),
  sipAmount: z.coerce.number().optional().nullable(),
  ticker: z.string().optional().nullable(),
  exchange: z.string().optional().nullable(),
  coin: z.string().optional().nullable(),
  network: z.string().optional().nullable(),
  wallet: z.string().optional().nullable(),
  bondType: z.string().optional().nullable(),
  interestRate: z.coerce.number().optional().nullable(),
  maturityDate: z.coerce.date().optional().nullable(),
  coupon: z.coerce.number().optional().nullable(),
  purchaseDate: z.coerce.date(),
  units: z.coerce.number().positive("Units must be positive"),
  averageCost: z.coerce.number().positive("Average cost must be positive"),
  currentPrice: z.coerce.number().min(0).default(0),
});

export const loanSchema = z.object({
  name: z.string().min(1, "Loan name is required"),
  type: z.enum(["HOME", "CAR", "EDUCATION", "PERSONAL", "OTHER"]),
  lender: z.string().optional().nullable(),
  principal: z.coerce.number().positive("Principal must be positive"),
  interestRate: z.coerce.number().min(0).max(100),
  emi: z.coerce.number().positive("EMI must be positive"),
  outstanding: z.coerce.number().min(0),
  remainingMonths: z.coerce.number().int().positive(),
  startDate: z.coerce.date(),
  nextEmiDate: z.coerce.date().optional().nullable(),
});

export const partPaymentSchema = z.object({
  loanId: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be positive"),
  paymentDate: z.coerce.date(),
  strategy: z.enum(["REDUCE_TENURE", "REDUCE_EMI"]).default("REDUCE_TENURE"),
  notes: z.string().optional().nullable(),
});

export type PartPaymentFormInput = z.input<typeof partPaymentSchema>;
export type PartPaymentInput = z.output<typeof partPaymentSchema>;

export const goalSchema = z.object({
  name: z.string().min(1, "Goal name is required"),
  target: z.coerce.number().positive("Target must be positive"),
  current: z.coerce.number().min(0).default(0),
  deadline: z.coerce.date().optional().nullable(),
  icon: z.string().default("target"),
  color: z.string().default("#10b981"),
});

export const settingsSchema = z.object({
  name: z.string().min(2).optional(),
  currency: z.string().default("INR"),
  language: z.string().default("en"),
  theme: z.enum(["light", "dark", "system"]).optional(),
});

export type BudgetInput = z.infer<typeof budgetSchema>;
export type InvestmentFormInput = z.input<typeof investmentSchema>;
export type InvestmentInput = z.output<typeof investmentSchema>;
export type LoanFormInput = z.input<typeof loanSchema>;
export type LoanInput = z.output<typeof loanSchema>;
export type GoalFormInput = z.input<typeof goalSchema>;
export type GoalInput = z.output<typeof goalSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
