export const DEFAULT_CATEGORIES = [  { name: "Salary", icon: "banknote", color: "#10b981", type: "INCOME" as const },
  { name: "Income", icon: "trending-up", color: "#059669", type: "INCOME" as const },
  { name: "Food", icon: "utensils", color: "#f97316", type: "EXPENSE" as const },
  { name: "Fuel", icon: "fuel", color: "#eab308", type: "EXPENSE" as const },
  { name: "Rent", icon: "home", color: "#8b5cf6", type: "EXPENSE" as const },
  { name: "Bills", icon: "receipt", color: "#6366f1", type: "EXPENSE" as const },
  { name: "Utilities", icon: "zap", color: "#0ea5e9", type: "EXPENSE" as const },
  { name: "Travel", icon: "plane", color: "#06b6d4", type: "EXPENSE" as const },
  { name: "Entertainment", icon: "gamepad-2", color: "#ec4899", type: "EXPENSE" as const },
  { name: "Shopping", icon: "shopping-bag", color: "#f43f5e", type: "EXPENSE" as const },
  { name: "Medical", icon: "heart-pulse", color: "#ef4444", type: "EXPENSE" as const },
  { name: "Insurance", icon: "shield", color: "#64748b", type: "EXPENSE" as const },
  { name: "Investment", icon: "line-chart", color: "#10b981", type: "EXPENSE" as const },
  { name: "Loan", icon: "landmark", color: "#475569", type: "EXPENSE" as const },
  { name: "Subscription", icon: "repeat", color: "#a855f7", type: "EXPENSE" as const },
  { name: "Education", icon: "graduation-cap", color: "#3b82f6", type: "EXPENSE" as const },
  { name: "Tax", icon: "file-text", color: "#78716c", type: "EXPENSE" as const },
  { name: "Emergency", icon: "alert-circle", color: "#dc2626", type: "EXPENSE" as const },
  { name: "Gift", icon: "gift", color: "#d946ef", type: "EXPENSE" as const },
  { name: "Transfer", icon: "arrow-left-right", color: "#94a3b8", type: "BOTH" as const },
  { name: "Other", icon: "more-horizontal", color: "#94a3b8", type: "BOTH" as const },
] as const;

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  { href: "/transactions", label: "Transactions", icon: "ArrowLeftRight" },
  { href: "/accounts", label: "Accounts", icon: "Wallet" },
  { href: "/transfers", label: "Transfers", icon: "Repeat" },
  { href: "/budgets", label: "Budgets", icon: "PieChart" },
  { href: "/investments", label: "Investments", icon: "TrendingUp" },
  { href: "/loans", label: "Loans", icon: "Landmark" },
  { href: "/goals", label: "Goals", icon: "Target" },
  { href: "/reports", label: "Reports", icon: "BarChart3" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;

export const MOBILE_NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: "LayoutDashboard" },
  { href: "/transactions", label: "Activity", icon: "ArrowLeftRight" },
  { href: "/accounts", label: "Accounts", icon: "Wallet" },
  { href: "/reports", label: "Reports", icon: "BarChart3" },
  { href: "/settings", label: "Settings", icon: "Settings" },
] as const;

export const TRANSACTION_TYPES = [
  { value: "INCOME", label: "Income", color: "text-emerald-500" },
  { value: "EXPENSE", label: "Expense", color: "text-red-500" },
  { value: "TRANSFER", label: "Transfer", color: "text-blue-500" },
  { value: "INVESTMENT", label: "Investment", color: "text-purple-500" },
  { value: "LOAN", label: "Loan", color: "text-orange-500" },
  { value: "REFUND", label: "Refund", color: "text-cyan-500" },
] as const;

export const ACCOUNT_TYPES = [
  { value: "SAVINGS", label: "Savings" },
  { value: "CURRENT", label: "Current" },
  { value: "CREDIT", label: "Credit Card" },
  { value: "WALLET", label: "Wallet" },
  { value: "INVESTMENT", label: "Investment" },
  { value: "OTHER", label: "Other" },
] as const;
