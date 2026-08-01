"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format } from "date-fns";
import { Plus, Trash2, CheckCircle, Calculator } from "lucide-react";
import { loanSchema, type LoanFormInput } from "@/lib/validators";
import { createLoan, deleteLoan, payEmi } from "@/features/loans/actions";
import { LoanPartPaymentPanel } from "@/features/loans/components/loan-part-payment-panel";
import {
  calculateEMI,
  calculateTenureMonths,
  addMonths,
} from "@/lib/loan-calculator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/shared/empty-state";
import { FadeIn } from "@/components/shared/motion";
import { formatCurrency } from "@/lib/utils";

const LOAN_TYPES = [
  { value: "HOME", label: "Home Loan" },
  { value: "CAR", label: "Car Loan" },
  { value: "EDUCATION", label: "Education Loan" },
  { value: "PERSONAL", label: "Personal Loan" },
  { value: "OTHER", label: "Other" },
] as const;

type LoanInputMode = "duration" | "emi";

interface LoanItem {
  id: string;
  name: string;
  type: string;
  lender: string | null;
  principal: number;
  outstanding: number;
  emi: { toString(): string };
  interestRate: { toString(): string };
  remainingMonths: number;
  progress: number;
  nextEmiDate: Date | null;
  partPaymentCount?: number;
  totalPartPayments?: number;
}

interface LoansPageClientProps {
  loans: LoanItem[];
}

export function LoansPageClient({ loans }: LoansPageClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [partPaymentLoan, setPartPaymentLoan] = useState<LoanItem | null>(null);
  const [loading, setLoading] = useState(false);
  const [inputMode, setInputMode] = useState<LoanInputMode>("duration");

  const form = useForm<LoanFormInput>({
    resolver: zodResolver(loanSchema),
    defaultValues: {
      name: "",
      type: "PERSONAL",
      principal: 0,
      interestRate: 0,
      emi: 0,
      outstanding: 0,
      remainingMonths: 0,
      startDate: new Date(),
    },
  });

  const principal = Number(form.watch("principal")) || 0;
  const interestRate = Number(form.watch("interestRate")) || 0;
  const emi = Number(form.watch("emi")) || 0;
  const remainingMonths = Number(form.watch("remainingMonths")) || 0;

  const computed = useMemo(() => {
    if (inputMode === "duration") {
      if (principal > 0 && interestRate >= 0 && remainingMonths > 0) {
        const calculatedEmi = calculateEMI(principal, interestRate, remainingMonths);
        return {
          emi: Math.round(calculatedEmi * 100) / 100,
          remainingMonths,
        };
      }
    } else {
      if (principal > 0 && interestRate >= 0 && emi > 0) {
        const months = calculateTenureMonths(principal, interestRate, emi);
        return {
          emi,
          remainingMonths: months,
        };
      }
    }
    return { emi: 0, remainingMonths: 0 };
  }, [inputMode, principal, interestRate, emi, remainingMonths]);

  useEffect(() => {
    if (computed.emi > 0) {
      form.setValue("emi", computed.emi, { shouldValidate: false });
    }
    if (computed.remainingMonths > 0) {
      form.setValue("remainingMonths", computed.remainingMonths, {
        shouldValidate: false,
      });
    }
    if (principal > 0) {
      form.setValue("outstanding", principal, { shouldValidate: false });
    }
  }, [computed.emi, computed.remainingMonths, principal, form]);

  async function onSubmit(data: LoanFormInput) {
    setLoading(true);
    try {
      const validated = loanSchema.parse(data);
      const tenure =
        inputMode === "duration"
          ? validated.remainingMonths
          : calculateTenureMonths(
              validated.principal,
              validated.interestRate,
              validated.emi
            );
      const monthlyEmi =
        inputMode === "duration"
          ? calculateEMI(
              validated.principal,
              validated.interestRate,
              tenure
            )
          : validated.emi;

      if (tenure <= 0 || monthlyEmi <= 0) {
        toast.error("Check loan details — EMI or duration could not be calculated");
        return;
      }

      const result = await createLoan({
        ...validated,
        emi: Math.round(monthlyEmi * 100) / 100,
        remainingMonths: tenure,
        outstanding: validated.principal,
        nextEmiDate: addMonths(validated.startDate, 1),
      });
      if (!result.success) { toast.error(result.error); return; }
      toast.success("Loan added with amortization schedule");
      setShowForm(false);
      form.reset();
      setInputMode("duration");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handlePayEmi(id: string) {
    const result = await payEmi(id);
    if (!result.success) { toast.error(result.error); return; }
    toast.success("EMI marked as paid");
    router.refresh();
  }

  async function handleDelete(id: string) {
    const result = await deleteLoan(id);
    if (!result.success) { toast.error(result.error); return; }
    toast.success("Loan removed");
    router.refresh();
  }

  const totalOutstanding = loans.reduce((s, l) => s + l.outstanding, 0);

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Loans</h1>
            <p className="text-muted-foreground mt-1">
              Total outstanding: {formatCurrency(totalOutstanding)}
            </p>
          </div>
          <Button onClick={() => setShowForm(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Loan</span>
          </Button>
        </div>
      </FadeIn>

      {loans.length === 0 ? (
        <EmptyState
          title="No loans tracked"
          description="Add your loans to track EMI payments and outstanding balance."
          action={<Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Add Loan</Button>}
        />
      ) : (
        <div className="space-y-4">
          {loans.map((loan) => (
            <Card key={loan.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="font-semibold">{loan.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {loan.type.replace("_", " ")} · {loan.lender || "—"} · {Number(loan.interestRate)}% p.a.
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setPartPaymentLoan(loan)}
                      className="gap-1"
                    >
                      <Calculator className="h-3.5 w-3.5" />
                      Part Payment
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handlePayEmi(loan.id)} className="gap-1">
                      <CheckCircle className="h-3.5 w-3.5" />
                      Pay EMI
                    </Button>
                    <button onClick={() => handleDelete(loan.id)} className="text-muted-foreground hover:text-destructive p-1">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mb-4 text-sm">
                  <div>
                    <p className="text-muted-foreground">Outstanding</p>
                    <p className="font-bold text-red-500">{formatCurrency(loan.outstanding)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">EMI</p>
                    <p className="font-bold">{formatCurrency(Number(loan.emi))}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Remaining</p>
                    <p className="font-bold">{loan.remainingMonths} months</p>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs text-muted-foreground mb-1">
                    <span>Repayment progress</span>
                    <span>{loan.progress.toFixed(1)}%</span>
                  </div>
                  <Progress value={loan.progress} className="h-2.5" />
                </div>
                {loan.nextEmiDate && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Next EMI: {format(new Date(loan.nextEmiDate), "MMM d, yyyy")}
                  </p>
                )}
                {(loan.totalPartPayments ?? 0) > 0 && (
                  <p className="text-xs text-emerald-600 mt-1">
                    {loan.partPaymentCount} part payment
                    {loan.partPaymentCount === 1 ? "" : "s"} ·{" "}
                    {formatCurrency(loan.totalPartPayments ?? 0)} prepaid
                  </p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Loan</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2"><Label>Name</Label><Input {...form.register("name")} placeholder="Education Loan" /></div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={form.watch("type")} onValueChange={(v) => form.setValue("type", v as LoanFormInput["type"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LOAN_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2"><Label>Lender</Label><Input {...form.register("lender")} /></div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Principal</Label><Input type="number" step="any" {...form.register("principal")} /></div>
              <div className="space-y-2"><Label>Interest Rate (% p.a.)</Label><Input type="number" step="0.1" {...form.register("interestRate")} /></div>
            </div>

            <Tabs value={inputMode} onValueChange={(v) => setInputMode(v as LoanInputMode)}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="duration">By duration</TabsTrigger>
                <TabsTrigger value="emi">By EMI</TabsTrigger>
              </TabsList>
              <TabsContent value="duration" className="mt-4 space-y-2">
                <Label>Loan duration (months)</Label>
                <Input type="number" {...form.register("remainingMonths")} placeholder="e.g. 60" />
                {computed.emi > 0 && (
                  <p className="text-sm rounded-lg bg-muted/50 p-3">
                    Calculated EMI:{" "}
                    <span className="font-semibold">{formatCurrency(computed.emi)}</span>
                  </p>
                )}
              </TabsContent>
              <TabsContent value="emi" className="mt-4 space-y-2">
                <Label>Monthly EMI</Label>
                <Input type="number" step="any" {...form.register("emi")} placeholder="e.g. 15000" />
                {computed.remainingMonths > 0 && (
                  <p className="text-sm rounded-lg bg-muted/50 p-3">
                    Calculated duration:{" "}
                    <span className="font-semibold">{computed.remainingMonths} months</span>
                    {" "}({(computed.remainingMonths / 12).toFixed(1)} years)
                  </p>
                )}
              </TabsContent>
            </Tabs>

            <div className="space-y-2">
              <Label>Start date</Label>
              <Input
                type="date"
                defaultValue={format(new Date(), "yyyy-MM-dd")}
                onChange={(e) => form.setValue("startDate", new Date(e.target.value))}
              />
              <p className="text-xs text-muted-foreground">
                First EMI is scheduled one month after the start date.
              </p>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>Add Loan</Button>
          </form>
        </DialogContent>
      </Dialog>

      <LoanPartPaymentPanel
        loan={partPaymentLoan}
        open={!!partPaymentLoan}
        onOpenChange={(open) => !open && setPartPaymentLoan(null)}
      />
    </div>
  );
}
