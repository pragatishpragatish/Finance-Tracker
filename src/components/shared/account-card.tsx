import { Wallet, Landmark, Smartphone, CreditCard } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { getAvailableCredit, getCreditUtilization } from "@/lib/account-balance";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

const iconMap: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  wallet: Wallet,
  landmark: Landmark,
  smartphone: Smartphone,
  "credit-card": CreditCard,
};

interface AccountCardProps {
  name: string;
  bankName: string;
  balance: number;
  color: string;
  icon: string;
  accountType: string;
  creditLimit?: number | null;
  statementDay?: number | null;
  paymentDueDay?: number | null;
  onClick?: () => void;
  className?: string;
}

export function AccountCard({
  name,
  bankName,
  balance,
  color,
  icon,
  accountType,
  creditLimit,
  statementDay,
  paymentDueDay,
  onClick,
  className,
}: AccountCardProps) {
  const Icon = iconMap[icon] ?? Wallet;
  const isCredit = accountType === "CREDIT";
  const available = isCredit ? getAvailableCredit(creditLimit, balance) : null;
  const utilization = isCredit ? getCreditUtilization(creditLimit, balance) : null;

  return (
    <Card
      className={cn(
        "p-5 cursor-pointer transition-all hover:shadow-md active:scale-[0.99]",
        className
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-4">
        <div
          className="flex h-11 w-11 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${color}15` }}
        >
          <Icon className="h-5 w-5" style={{ color }} />
        </div>
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
          {isCredit ? "Credit Card" : accountType}
        </span>
      </div>
      <div>
        <p className="font-semibold text-foreground">{name}</p>
        <p className="text-sm text-muted-foreground mb-2">{bankName}</p>

        {isCredit ? (
          <div className="space-y-2">
            <div>
              <p className="text-xs text-muted-foreground">Outstanding</p>
              <p className="text-xl font-bold tracking-tight text-red-500">
                {formatCurrency(balance)}
              </p>
            </div>
            {creditLimit != null && creditLimit > 0 && (
              <>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Available</span>
                  <span className="font-medium">{formatCurrency(available ?? 0)}</span>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Limit {formatCurrency(creditLimit)}</span>
                  {utilization != null && <span>{utilization.toFixed(0)}% used</span>}
                </div>
                {utilization != null && (
                  <Progress value={utilization} className="h-1.5" />
                )}
              </>
            )}
            {(statementDay || paymentDueDay) && (
              <p className="text-xs text-muted-foreground">
                {statementDay ? `Statement: ${statementDay}` : ""}
                {statementDay && paymentDueDay ? " · " : ""}
                {paymentDueDay ? `Due: ${paymentDueDay}` : ""}
              </p>
            )}
          </div>
        ) : (
          <p className="text-xl font-bold tracking-tight">
            {formatCurrency(balance)}
          </p>
        )}
      </div>
    </Card>
  );
}
