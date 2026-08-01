"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format } from "date-fns";
import { Plus, ArrowRight, Banknote, Trash2 } from "lucide-react";
import {
  transferSchema,
  incomeAllocationSchema,
  type TransferFormInput,
  type IncomeAllocationFormInput,
} from "@/lib/validators";
import { createTransfer, processIncomeAllocation } from "@/features/transactions/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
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
import { EmptyState } from "@/components/shared/empty-state";
import { FadeIn } from "@/components/shared/motion";
import { formatCurrency } from "@/lib/utils";
import { decimalToNumber } from "@/lib/utils";
import type { BankAccount, Category } from "@prisma/client";

interface TransferWithAccounts {
  id: string;
  amount: { toString(): string };
  date: Date;
  description: string | null;
  fromAccount: { name: string; color: string };
  toAccount: { name: string; color: string };
}

interface TransfersPageClientProps {
  transfers: TransferWithAccounts[];
  accounts: BankAccount[];
  incomeCategories: Category[];
}

export function TransfersPageClient({
  transfers,
  accounts,
  incomeCategories,
}: TransfersPageClientProps) {
  const router = useRouter();
  const [showTransfer, setShowTransfer] = useState(false);
  const [showIncome, setShowIncome] = useState(false);
  const [loading, setLoading] = useState(false);

  const transferForm = useForm<TransferFormInput>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      fromAccountId: "",
      toAccountId: "",
      amount: 0,
      date: new Date(),
      description: "",
    },
  });

  const incomeForm = useForm<IncomeAllocationFormInput>({
    resolver: zodResolver(incomeAllocationSchema),
    defaultValues: {
      amount: 0,
      depositAccountId: accounts.find((a) => a.isDefault)?.id ?? accounts[0]?.id ?? "",
      categoryId: incomeCategories.find((c) => c.name === "Salary")?.id ?? incomeCategories[0]?.id ?? null,
      description: "",
      date: new Date(),
      transfers: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: incomeForm.control,
    name: "transfers",
  });

  const incomeAmount = Number(incomeForm.watch("amount")) || 0;
  const allocated = (incomeForm.watch("transfers") ?? []).reduce(
    (sum, t) => sum + (Number(t.amount) || 0),
    0
  );
  const remaining = incomeAmount - allocated;
  const depositAccountId = incomeForm.watch("depositAccountId");
  const depositAccount = accounts.find((a) => a.id === depositAccountId);

  async function handleTransfer(data: TransferFormInput) {
    setLoading(true);
    try {
      const validated = transferSchema.parse(data);
      const result = await createTransfer(validated);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Transfer completed");
      setShowTransfer(false);
      transferForm.reset();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleIncome(data: IncomeAllocationFormInput) {
    setLoading(true);
    try {
      const validated = incomeAllocationSchema.parse(data);
      const result = await processIncomeAllocation(validated);
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Income recorded");
      setShowIncome(false);
      incomeForm.reset();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const canUseIncome = accounts.length >= 1;

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Transfers</h1>
            <p className="text-muted-foreground mt-1">Move money between your accounts</p>
          </div>
          <div className="flex gap-2">
            {canUseIncome && (
              <Button variant="outline" onClick={() => setShowIncome(true)} className="gap-2">
                <Banknote className="h-4 w-4" />
                <span className="hidden sm:inline">Record Income</span>
              </Button>
            )}
            <Button
              onClick={() => setShowTransfer(true)}
              className="gap-2"
              disabled={accounts.length < 2}
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">New Transfer</span>
            </Button>
          </div>
        </div>
      </FadeIn>

      {accounts.length < 2 && (
        <Card className="border-dashed">
          <CardContent className="p-4 text-sm text-muted-foreground">
            Add at least two accounts to transfer between them. You can still record income
            into a single account.
          </CardContent>
        </Card>
      )}

      {transfers.length === 0 ? (
        <EmptyState
          title="No transfers yet"
          description="Record income and split it across accounts, or transfer between accounts."
          action={
            <div className="flex gap-2 flex-wrap justify-center">
              {canUseIncome && (
                <Button variant="outline" onClick={() => setShowIncome(true)}>
                  <Banknote className="h-4 w-4 mr-2" />
                  Record Income
                </Button>
              )}
              {accounts.length >= 2 && (
                <Button onClick={() => setShowTransfer(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  New Transfer
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="space-y-3">
          {transfers.map((transfer) => (
            <Card key={transfer.id}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-medium truncate">{transfer.fromAccount.name}</span>
                      <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="font-medium truncate">{transfer.toAccount.name}</span>
                    </div>
                    {transfer.description && (
                      <p className="text-xs text-muted-foreground mt-0.5">{transfer.description}</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {format(new Date(transfer.date), "MMM d, yyyy")}
                    </p>
                  </div>
                  <p className="text-lg font-bold text-blue-600">
                    {formatCurrency(decimalToNumber(transfer.amount))}
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Transfer Dialog */}
      <Dialog open={showTransfer} onOpenChange={setShowTransfer}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New Transfer</DialogTitle>
          </DialogHeader>
          <form onSubmit={transferForm.handleSubmit(handleTransfer)} className="space-y-4">
            <div className="space-y-2">
              <Label>From account</Label>
              <Select
                value={transferForm.watch("fromAccountId")}
                onValueChange={(v) => transferForm.setValue("fromAccountId", v)}
              >
                <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>To account</Label>
              <Select
                value={transferForm.watch("toAccountId")}
                onValueChange={(v) => transferForm.setValue("toAccountId", v)}
              >
                <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input type="number" className="text-xl font-bold h-12" {...transferForm.register("amount")} />
            </div>
            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={format(transferForm.watch("date"), "yyyy-MM-dd")}
                onChange={(e) => transferForm.setValue("date", new Date(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="Optional" {...transferForm.register("description")} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>Transfer</Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Income & Split Dialog */}
      <Dialog open={showIncome} onOpenChange={setShowIncome}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Record Income & Split</DialogTitle>
            <DialogDescription>
              Deposit income to an account, then optionally transfer portions to other accounts.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={incomeForm.handleSubmit(handleIncome)} className="space-y-4">
            <div className="space-y-2">
              <Label>Income amount</Label>
              <Input
                type="number"
                className="text-xl font-bold h-12"
                {...incomeForm.register("amount")}
              />
            </div>

            <div className="space-y-2">
              <Label>Deposit to</Label>
              <Select
                value={depositAccountId}
                onValueChange={(v) => incomeForm.setValue("depositAccountId", v)}
              >
                <SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger>
                <SelectContent>
                  {accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={incomeForm.watch("categoryId") ?? ""}
                onValueChange={(v) => incomeForm.setValue("categoryId", v || null)}
              >
                <SelectTrigger><SelectValue placeholder="Income category" /></SelectTrigger>
                <SelectContent>
                  {incomeCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Input placeholder="e.g. Monthly salary, Freelance" {...incomeForm.register("description")} />
            </div>

            <div className="space-y-2">
              <Label>Date</Label>
              <Input
                type="date"
                value={format(incomeForm.watch("date"), "yyyy-MM-dd")}
                onChange={(e) => incomeForm.setValue("date", new Date(e.target.value))}
              />
            </div>

            {accounts.length > 1 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Split to other accounts (optional)</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => append({ toAccountId: "", amount: 0, note: "" })}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Add split
                  </Button>
                </div>

                {fields.map((field, index) => (
                  <div key={field.id} className="flex gap-2 items-start">
                    <div className="flex-1 space-y-2">
                      <Select
                        value={incomeForm.watch(`transfers.${index}.toAccountId`)}
                        onValueChange={(v) =>
                          incomeForm.setValue(`transfers.${index}.toAccountId`, v)
                        }
                      >
                        <SelectTrigger><SelectValue placeholder="To account" /></SelectTrigger>
                        <SelectContent>
                          {accounts
                            .filter((a) => a.id !== depositAccountId)
                            .map((a) => (
                              <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      <Input
                        type="number"
                        placeholder="Amount"
                        {...incomeForm.register(`transfers.${index}.amount`)}
                      />
                    </div>
                    <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <Card className="bg-muted/50">
              <CardContent className="p-4">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Remaining in {depositAccount?.name ?? "account"}
                  </span>
                  <span className={`font-bold ${remaining < 0 ? "text-red-500" : "text-emerald-600"}`}>
                    {formatCurrency(Math.max(0, remaining))}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Button type="submit" className="w-full" disabled={loading || remaining < 0}>
              Record Income
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
