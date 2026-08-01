"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, Trash2, AlertTriangle } from "lucide-react";
import { budgetSchema, type BudgetInput } from "@/lib/validators";
import { createBudget, deleteBudget } from "@/features/budgets/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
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
import { EmptyState } from "@/components/shared/empty-state";
import { FadeIn } from "@/components/shared/motion";
import { formatCurrency } from "@/lib/utils";
import type { Category } from "@prisma/client";

interface BudgetWithActual {
  id: string;
  budgetAmount: number;
  actualAmount: number;
  percentage: number;
  remaining: number;
  isExceeded: boolean;
  category: { id: string; name: string; color: string; icon: string };
}

interface BudgetsPageClientProps {
  budgets: BudgetWithActual[];
  categories: Category[];
  month: number;
  year: number;
}

export function BudgetsPageClient({ budgets, categories, month, year }: BudgetsPageClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<BudgetInput>({
    resolver: zodResolver(budgetSchema),
    defaultValues: { categoryId: "", amount: 0, month, year },
  });

  async function onSubmit(data: BudgetInput) {
    setLoading(true);
    try {
      const result = await createBudget(data);
      if (!result.success) { toast.error(result.error); return; }
      toast.success("Budget set");
      setShowForm(false);
      form.reset({ categoryId: "", amount: 0, month, year });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    const result = await deleteBudget(id);
    if (!result.success) { toast.error(result.error); return; }
    toast.success("Budget removed");
    router.refresh();
  }

  const totalBudget = budgets.reduce((s, b) => s + b.budgetAmount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.actualAmount, 0);

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Budgets</h1>
            <p className="text-muted-foreground mt-1">
              {formatCurrency(totalSpent)} of {formatCurrency(totalBudget)} spent
            </p>
          </div>
          <Button onClick={() => setShowForm(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Set Budget</span>
          </Button>
        </div>
      </FadeIn>

      {budgets.length === 0 ? (
        <EmptyState
          title="No budgets set"
          description="Set monthly spending limits for your categories."
          action={<Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Set Budget</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {budgets.map((budget) => (
            <Card key={budget.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-semibold">{budget.category.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatCurrency(budget.actualAmount)} / {formatCurrency(budget.budgetAmount)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {budget.isExceeded && (
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                    )}
                    <button onClick={() => handleDelete(budget.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <Progress
                  value={Math.min(budget.percentage, 100)}
                  className={`h-2.5 ${budget.isExceeded ? "[&>div]:bg-red-500" : ""}`}
                />
                <div className="flex justify-between mt-2 text-xs text-muted-foreground">
                  <span>{budget.percentage.toFixed(0)}% used</span>
                  <span className={budget.remaining < 0 ? "text-red-500" : ""}>
                    {budget.remaining >= 0
                      ? `${formatCurrency(budget.remaining)} left`
                      : `${formatCurrency(Math.abs(budget.remaining))} over`}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Set Monthly Budget</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.watch("categoryId")} onValueChange={(v) => form.setValue("categoryId", v)}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {categories.filter((c) => c.type === "EXPENSE" || c.type === "BOTH").map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Monthly Limit</Label>
              <Input type="number" className="text-xl font-bold h-12" {...form.register("amount")} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>Set Budget</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
