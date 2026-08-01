"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { accountSchema, type AccountFormInput } from "@/lib/validators";
import { createAccount, updateAccount } from "@/features/accounts/actions";
import { ACCOUNT_TYPES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import type { BankAccount } from "@prisma/client";

interface AccountFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: BankAccount;
  onSuccess?: () => void;
}

const COLORS = [
  "#10b981", "#3b82f6", "#8b5cf6", "#f97316",
  "#ef4444", "#06b6d4", "#ec4899", "#eab308",
];

export function AccountFormDialog({
  open,
  onOpenChange,
  account,
  onSuccess,
}: AccountFormDialogProps) {
  const [isLoading, setIsLoading] = useState(false);
  const isEditing = !!account;

  const form = useForm<AccountFormInput>({
    resolver: zodResolver(accountSchema),
    defaultValues: {
      name: account?.name ?? "",
      bankName: account?.bankName ?? "",
      accountType: account?.accountType ?? "SAVINGS",
      openingBalance: account ? Number(account.currentBalance) : 0,
      creditLimit: account?.creditLimit != null ? Number(account.creditLimit) : null,
      statementDay: account?.statementDay ?? null,
      paymentDueDay: account?.paymentDueDay ?? null,
      color: account?.color ?? "#10b981",
      icon: account?.icon ?? "wallet",
      isDefault: account?.isDefault ?? false,
    },
  });

  const accountType = form.watch("accountType");
  const isCredit = accountType === "CREDIT";

  async function onSubmit(data: AccountFormInput) {
    setIsLoading(true);
    try {
      const validated = accountSchema.parse(data);
      const result = isEditing
        ? await updateAccount(account.id, validated)
        : await createAccount(validated);

      if (!result.success) {
        toast.error(result.error ?? "Something went wrong");
        return;
      }

      toast.success(isEditing ? "Account updated" : "Account created");
      onOpenChange(false);
      form.reset();
      onSuccess?.();
    } catch {
      toast.error("Something went wrong");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {isEditing ? "Edit Account" : "Add Account"}
          </DialogTitle>
          {!isEditing && (
            <DialogDescription>
              {isCredit
                ? "Enter your current outstanding balance and credit limit."
                : "Enter your current balance today. You only set this once when adding the account."}
            </DialogDescription>
          )}
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Account name</Label>
            <Input
              placeholder="e.g. Main Checking, Cash"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-sm text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Institution</Label>
            <Input
              placeholder="e.g. Chase, PayPal, Revolut"
              {...form.register("bankName")}
            />
            {form.formState.errors.bankName && (
              <p className="text-sm text-destructive">
                {form.formState.errors.bankName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Account type</Label>
            <Select
              value={form.watch("accountType")}
              onValueChange={(value) =>
                form.setValue("accountType", value as AccountFormInput["accountType"])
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

          {!isEditing && (
            <div className="space-y-2 rounded-xl border bg-muted/30 p-4">
              <Label>{isCredit ? "Current outstanding" : "Current balance"}</Label>
              <Input
                type="number"
                step="any"
                placeholder="0"
                className="text-xl font-bold h-12 bg-background"
                {...form.register("openingBalance")}
              />
              <p className="text-xs text-muted-foreground">
                {isCredit
                  ? "How much do you currently owe on this card? Expenses will increase this amount."
                  : "How much is in this account right now? Future changes come from your transactions."}
              </p>
            </div>
          )}

          {isCredit && (
            <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
              <div className="space-y-2">
                <Label>Credit limit</Label>
                <Input
                  type="number"
                  step="any"
                  placeholder="e.g. 50000"
                  {...form.register("creditLimit")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Statement day</Label>
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="1–31"
                    {...form.register("statementDay")}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Payment due day</Label>
                  <Input
                    type="number"
                    min={1}
                    max={31}
                    placeholder="1–31"
                    {...form.register("paymentDueDay")}
                  />
                </div>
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
                  onClick={() => form.setValue("color", color)}
                  className="h-8 w-8 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: color,
                    borderColor:
                      form.watch("color") === color ? color : "transparent",
                    boxShadow:
                      form.watch("color") === color
                        ? `0 0 0 2px white, 0 0 0 4px ${color}`
                        : undefined,
                  }}
                />
              ))}
            </div>
          </div>

          {!isEditing && (
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.watch("isDefault")}
                onChange={(e) => form.setValue("isDefault", e.target.checked)}
                className="rounded"
              />
              Set as default account for new transactions
            </label>
          )}

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? "Update Account" : "Create Account"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
