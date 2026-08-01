import { format } from "date-fns";
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import type { TransactionType } from "@prisma/client";

interface TransactionItemProps {
  id: string;
  amount: number;
  type: TransactionType;
  merchant?: string | null;
  description?: string | null;
  date: Date;
  category?: {
    name: string;
    color: string;
    icon: string;
  } | null;
  account?: {
    name: string;
    color: string;
  } | null;
  onClick?: () => void;
}

const typeConfig: Record<
  TransactionType,
  { icon: React.ComponentType<{ className?: string }>; color: string; prefix: string }
> = {
  INCOME: { icon: ArrowDownLeft, color: "text-emerald-500", prefix: "+" },
  EXPENSE: { icon: ArrowUpRight, color: "text-red-500", prefix: "-" },
  TRANSFER: { icon: ArrowLeftRight, color: "text-blue-500", prefix: "" },
  INVESTMENT: { icon: ArrowUpRight, color: "text-purple-500", prefix: "-" },
  LOAN: { icon: ArrowUpRight, color: "text-orange-500", prefix: "-" },
  REFUND: { icon: ArrowDownLeft, color: "text-cyan-500", prefix: "+" },
};

export function TransactionItem({
  amount,
  type,
  merchant,
  description,
  date,
  category,
  account,
  onClick,
}: TransactionItemProps) {
  const config = typeConfig[type];
  const Icon = config.icon;
  const title = merchant || description || category?.name || "Transaction";

  return (
    <button
      onClick={onClick}
      className="flex items-center gap-4 w-full p-4 rounded-xl hover:bg-muted/50 transition-colors text-left"
    >
      <div
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: category?.color ? `${category.color}15` : undefined }}
      >
        <Icon className={cn("h-5 w-5", config.color)} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium truncate">{title}</p>
        <p className="text-sm text-muted-foreground truncate">
          {category?.name}
          {account && ` · ${account.name}`}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className={cn("font-semibold", config.color)}>
          {config.prefix}{formatCurrency(amount)}
        </p>
        <p className="text-xs text-muted-foreground">
          {format(new Date(date), "MMM d")}
        </p>
      </div>
    </button>
  );
}
