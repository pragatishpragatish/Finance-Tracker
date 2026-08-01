"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format } from "date-fns";
import { transactionSchema, type TransactionInput } from "@/lib/validators";
import { createTransaction } from "@/features/transactions/actions";
import { TRANSACTION_TYPES } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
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
import type { BankAccount, Category } from "@prisma/client";

interface TransactionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: BankAccount[];
  categories: Category[];
  onSuccess?: () => void;
  defaultType?: TransactionInput["type"];
}

export function TransactionFormDialog({
  open,
  onOpenChange,
  accounts,
  categories,
  onSuccess,
  defaultType = "EXPENSE",
}: TransactionFormDialogProps) {
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<TransactionInput>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      amount: 0,
      type: defaultType,
      accountId: "",
      categoryId: null,
      date: new Date(),
      merchant: "",
      description: "",
      notes: "",
    },
  });

  const selectedType = form.watch("type");

  const filteredCategories = categories.filter(
    (cat) =>
      cat.type === "BOTH" ||
      cat.type === selectedType ||
      (selectedType === "REFUND" && cat.type === "INCOME")
  );

  useEffect(() => {
    if (open) {
      form.reset({
        amount: 0,
        type: defaultType,
        accountId: accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id ?? "",
        categoryId: null,
        date: new Date(),
        merchant: "",
        description: "",
        notes: "",
      });
    }
  }, [open, defaultType, accounts, form]);

  // Keyboard shortcut: Cmd/Ctrl + Enter to save
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (open && (e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void form.handleSubmit(onSubmit)();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  async function onSubmit(data: TransactionInput) {
    setIsLoading(true);
    try {
      const result = await createTransaction(data);

      if (!result.success) {
        toast.error(result.error ?? "Something went wrong");
        return;
      }

      toast.success("Transaction added");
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
          <DialogTitle>Quick Add</DialogTitle>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Amount</Label>
            <Input
              type="number"
              placeholder="0"
              className="text-2xl font-bold h-14"
              autoFocus
              {...form.register("amount")}
            />
            {form.formState.errors.amount && (
              <p className="text-sm text-destructive">
                {form.formState.errors.amount.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {TRANSACTION_TYPES.filter((t) =>
              ["INCOME", "EXPENSE", "TRANSFER"].includes(t.value)
            ).map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() =>
                  form.setValue("type", type.value as TransactionInput["type"])
                }
                className={`px-3 py-2 rounded-xl text-sm font-medium border transition-all ${
                  selectedType === type.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:bg-muted"
                }`}
              >
                {type.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <Select
              value={form.watch("categoryId") ?? ""}
              onValueChange={(value) =>
                form.setValue("categoryId", value || null)
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {filteredCategories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Account</Label>
            <Select
              value={form.watch("accountId")}
              onValueChange={(value) => form.setValue("accountId", value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select account" />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {account.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {form.formState.errors.accountId && (
              <p className="text-sm text-destructive">
                {form.formState.errors.accountId.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Date</Label>
            <Input
              type="date"
              value={format(form.watch("date"), "yyyy-MM-dd")}
              onChange={(e) =>
                form.setValue("date", new Date(e.target.value))
              }
            />
          </div>

          <div className="space-y-2">
            <Label>Merchant</Label>
            <Input
              placeholder="e.g. Swiggy, Amazon"
              {...form.register("merchant")}
            />
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Input
              placeholder="Optional notes"
              {...form.register("notes")}
            />
          </div>

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            Save
            <span className="text-xs opacity-60 ml-2">⌘↵</span>
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
