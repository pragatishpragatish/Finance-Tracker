"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Wallet } from "lucide-react";
import { createAccountsBatch } from "@/features/accounts/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ACCOUNT_TYPES } from "@/lib/constants";
import { formatCurrency } from "@/lib/utils";
import type { AccountFormInput } from "@/lib/validators";

const COLORS = [
  "#10b981", "#3b82f6", "#8b5cf6", "#f97316",
  "#ef4444", "#06b6d4", "#ec4899", "#eab308",
];

const emptyAccount = (): AccountFormInput => ({
  name: "",
  bankName: "",
  accountType: "SAVINGS",
  openingBalance: 0,
  creditLimit: null,
  statementDay: null,
  paymentDueDay: null,
  color: COLORS[0],
  icon: "wallet",
});

interface SetupAccountsWizardProps {
  userName?: string;
}

export function SetupAccountsWizard({ userName }: SetupAccountsWizardProps) {
  const router = useRouter();
  const [accounts, setAccounts] = useState<AccountFormInput[]>([emptyAccount()]);
  const [loading, setLoading] = useState(false);

  function updateAccount(
    index: number,
    field: keyof AccountFormInput,
    value: string | number | null
  ) {
    setAccounts((prev) =>
      prev.map((acc, i) => (i === index ? { ...acc, [field]: value } : acc))
    );
  }

  function addAccount() {
    setAccounts((prev) => [
      ...prev,
      { ...emptyAccount(), color: COLORS[prev.length % COLORS.length] },
    ]);
  }

  function removeAccount(index: number) {
    if (accounts.length === 1) return;
    setAccounts((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleFinish() {
    const valid = accounts.filter((a) => a.name.trim() && a.bankName.trim());
    if (valid.length === 0) {
      toast.error("Add at least one account with a name and institution");
      return;
    }

    setLoading(true);
    try {
      const result = await createAccountsBatch(valid);
      if (!result.success) {
        toast.error(result.error ?? "Failed to save accounts");
        return;
      }
      toast.success(
        valid.length === 1
          ? "Account created!"
          : `${valid.length} accounts created!`
      );
      router.push("/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  function handleSkip() {
    router.push("/dashboard");
  }

  const totalBalance = accounts.reduce((sum, a) => {
    if (a.accountType === "CREDIT") return sum;
    return sum + (Number(a.openingBalance) || 0);
  }, 0);

  const totalCreditDebt = accounts.reduce((sum, a) => {
    if (a.accountType !== "CREDIT") return sum;
    return sum + (Number(a.openingBalance) || 0);
  }, 0);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Wallet className="h-7 w-7" />
            </div>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {userName ? `Welcome, ${userName.split(" ")[0]}!` : "Set up your accounts"}
          </h1>
          <p className="text-muted-foreground max-w-md mx-auto">
            Add your bank accounts, wallets, or cash. Enter each account&apos;s{" "}
            <strong>current balance</strong> today — you only need to do this once.
          </p>
        </div>

        <div className="space-y-4">
          {accounts.map((account, index) => (
            <Card key={index}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    Account {index + 1}
                  </p>
                  {accounts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAccount(index)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Account name</Label>
                    <Input
                      placeholder="e.g. Main Checking"
                      value={account.name}
                      onChange={(e) => updateAccount(index, "name", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Institution</Label>
                    <Input
                      placeholder="e.g. Chase, PayPal, Cash"
                      value={account.bankName}
                      onChange={(e) => updateAccount(index, "bankName", e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={account.accountType}
                      onValueChange={(v) =>
                        updateAccount(index, "accountType", v)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ACCOUNT_TYPES.map((type) => (
                          <SelectItem key={type.value} value={type.value}>
                            {type.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>
                      {account.accountType === "CREDIT"
                        ? "Current outstanding"
                        : "Current balance"}
                    </Label>
                    <Input
                      type="number"
                      step="any"
                      placeholder="0"
                      className="text-lg font-semibold"
                      value={account.openingBalance || ""}
                      onChange={(e) =>
                        updateAccount(
                          index,
                          "openingBalance",
                          e.target.value === "" ? 0 : Number(e.target.value)
                        )
                      }
                    />
                    <p className="text-xs text-muted-foreground">
                      {account.accountType === "CREDIT"
                        ? "Amount you currently owe on this card"
                        : "Balance as of today"}
                    </p>
                  </div>
                </div>

                {account.accountType === "CREDIT" && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-2">
                      <Label>Credit limit</Label>
                      <Input
                        type="number"
                        step="any"
                        placeholder="Optional"
                        value={account.creditLimit ?? ""}
                        onChange={(e) =>
                          updateAccount(
                            index,
                            "creditLimit",
                            e.target.value === "" ? null : Number(e.target.value)
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Statement day</Label>
                      <Input
                        type="number"
                        min={1}
                        max={31}
                        placeholder="1–31"
                        value={account.statementDay ?? ""}
                        onChange={(e) =>
                          updateAccount(
                            index,
                            "statementDay",
                            e.target.value === "" ? null : Number(e.target.value)
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Due day</Label>
                      <Input
                        type="number"
                        min={1}
                        max={31}
                        placeholder="1–31"
                        value={account.paymentDueDay ?? ""}
                        onChange={(e) =>
                          updateAccount(
                            index,
                            "paymentDueDay",
                            e.target.value === "" ? null : Number(e.target.value)
                          )
                        }
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>Color</Label>
                  <div className="flex gap-2 flex-wrap">
                    {COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => updateAccount(index, "color", color)}
                        className="h-7 w-7 rounded-full border-2 transition-transform hover:scale-110"
                        style={{
                          backgroundColor: color,
                          borderColor:
                            account.color === color ? color : "transparent",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          onClick={addAccount}
        >
          <Plus className="h-4 w-4" />
          Add another account
        </Button>

        {(totalBalance > 0 || totalCreditDebt > 0) && (
          <Card className="bg-muted/40">
            <CardContent className="p-4 space-y-1 text-sm">
              {totalBalance > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cash &amp; savings</span>
                  <span className="font-bold">{formatCurrency(totalBalance)}</span>
                </div>
              )}
              {totalCreditDebt > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Credit card debt</span>
                  <span className="font-bold text-red-500">
                    {formatCurrency(totalCreditDebt)}
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="ghost"
            className="sm:flex-1"
            onClick={handleSkip}
            disabled={loading}
          >
            Skip for now
          </Button>
          <Button
            className="sm:flex-[2]"
            onClick={handleFinish}
            disabled={loading}
          >
            {loading ? "Saving..." : "Save & continue"}
          </Button>
        </div>
      </div>
    </div>
  );
}
