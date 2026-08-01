"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  Calculator,
  Loader2,
  Pencil,
  Trash2,
  TrendingDown,
  Calendar,
  IndianRupee,
} from "lucide-react";
import {
  getLoanWithSchedule,
  recordPartPayment,
  updatePartPayment,
  deletePartPayment,
} from "@/features/loans/actions";
import {
  simulatePartPayment,
  type PartPaymentStrategy,
} from "@/lib/loan-calculator";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency } from "@/lib/utils";

type LoanSummary = {
  id: string;
  name: string;
  outstanding: number;
  emi: number | { toString(): string };
  interestRate: number | { toString(): string };
  remainingMonths: number;
};

type PartPaymentItem = {
  id: string;
  amount: number;
  paymentDate: Date;
  strategy: PartPaymentStrategy;
  notes: string | null;
};

type LoanDetails = {
  id: string;
  name: string;
  outstanding: number;
  emi: number;
  interestRate: number;
  remainingMonths: number;
  principal: number;
  partPayments: PartPaymentItem[];
};

interface LoanPartPaymentPanelProps {
  loan: LoanSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STRATEGY_LABELS: Record<PartPaymentStrategy, string> = {
  REDUCE_TENURE: "Reduce tenure (same EMI)",
  REDUCE_EMI: "Reduce EMI (same tenure)",
};

export function LoanPartPaymentPanel({
  loan,
  open,
  onOpenChange,
}: LoanPartPaymentPanelProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [details, setDetails] = useState<LoanDetails | null>(null);
  const [simAmount, setSimAmount] = useState("");
  const [simStrategy, setSimStrategy] =
    useState<PartPaymentStrategy>("REDUCE_TENURE");
  const [paymentDate, setPaymentDate] = useState(
    format(new Date(), "yyyy-MM-dd")
  );
  const [notes, setNotes] = useState("");
  const [editingPayment, setEditingPayment] = useState<PartPaymentItem | null>(
    null
  );

  useEffect(() => {
    if (!open || !loan) {
      setDetails(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    getLoanWithSchedule(loan.id).then((data) => {
      if (cancelled) return;
      if (data) {
        setDetails({
          id: data.id,
          name: data.name,
          outstanding: data.outstanding,
          emi: data.emi,
          interestRate: data.interestRate,
          remainingMonths: data.remainingMonths,
          principal: data.principal,
          partPayments: data.partPayments,
        });
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [open, loan]);

  const simulation = useMemo(() => {
    if (!details) return null;
    const amount = Number(simAmount);
    if (!amount || amount <= 0) return null;
    return simulatePartPayment({
      outstanding: details.outstanding,
      annualRatePercent: details.interestRate,
      emi: details.emi,
      remainingMonths: details.remainingMonths,
      partPayment: amount,
      strategy: simStrategy,
    });
  }, [details, simAmount, simStrategy]);

  const totalPartPaid = useMemo(
    () => details?.partPayments.reduce((s, p) => s + p.amount, 0) ?? 0,
    [details]
  );

  async function handleRecord() {
    if (!details || !simulation) {
      toast.error("Enter a valid part payment amount");
      return;
    }

    setSaving(true);
    try {
      const result = await recordPartPayment({
        loanId: details.id,
        amount: Number(simAmount),
        paymentDate: new Date(paymentDate),
        strategy: simStrategy,
        notes: notes.trim() || null,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Part payment recorded");
      setSimAmount("");
      setNotes("");
      onOpenChange(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdatePayment() {
    if (!editingPayment) return;
    setSaving(true);
    try {
      const result = await updatePartPayment(editingPayment.id, {
        amount: editingPayment.amount,
        paymentDate: editingPayment.paymentDate,
        strategy: editingPayment.strategy,
        notes: editingPayment.notes,
      });
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Part payment updated");
      setEditingPayment(null);
      if (loan) {
        const data = await getLoanWithSchedule(loan.id);
        if (data) {
          setDetails({
            id: data.id,
            name: data.name,
            outstanding: data.outstanding,
            emi: data.emi,
            interestRate: data.interestRate,
            remainingMonths: data.remainingMonths,
            principal: data.principal,
            partPayments: data.partPayments,
          });
        }
      }
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePayment(id: string) {
    const result = await deletePartPayment(id);
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success("Part payment removed");
    if (loan) {
      const data = await getLoanWithSchedule(loan.id);
      if (data) {
        setDetails({
          id: data.id,
          name: data.name,
          outstanding: data.outstanding,
          emi: data.emi,
          interestRate: data.interestRate,
          remainingMonths: data.remainingMonths,
          principal: data.principal,
          partPayments: data.partPayments,
        });
      }
    }
    router.refresh();
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calculator className="h-5 w-5" />
              Part Payment — {loan?.name}
            </DialogTitle>
            <DialogDescription>
              Simulate prepayments and record part payments to update your loan
              schedule.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : details ? (
            <div className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Outstanding</p>
                    <p className="text-lg font-bold text-red-500">
                      {formatCurrency(details.outstanding)}
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Monthly EMI</p>
                    <p className="text-lg font-bold">
                      {formatCurrency(details.emi)}
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Remaining</p>
                    <p className="text-lg font-bold">
                      {details.remainingMonths} mo
                    </p>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <p className="text-xs text-muted-foreground">Total prepaid</p>
                    <p className="text-lg font-bold text-emerald-600">
                      {formatCurrency(totalPartPaid)}
                    </p>
                  </CardContent>
                </Card>
              </div>

              <Tabs defaultValue="simulator">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="simulator">Simulator</TabsTrigger>
                  <TabsTrigger value="history">
                    History ({details.partPayments.length})
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="simulator" className="space-y-4 mt-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Part payment amount</Label>
                      <Input
                        type="number"
                        step="any"
                        placeholder="e.g. 50000"
                        value={simAmount}
                        onChange={(e) => setSimAmount(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Strategy</Label>
                      <Select
                        value={simStrategy}
                        onValueChange={(v) =>
                          setSimStrategy(v as PartPaymentStrategy)
                        }
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="REDUCE_TENURE">
                            Reduce tenure (keep EMI)
                          </SelectItem>
                          <SelectItem value="REDUCE_EMI">
                            Reduce EMI (keep tenure)
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {simulation ? (
                    <div className="rounded-xl border bg-muted/20 p-4 space-y-4">
                      <p className="text-sm font-medium flex items-center gap-2">
                        <TrendingDown className="h-4 w-4 text-emerald-600" />
                        Simulation overview
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2 text-sm">
                        <div className="space-y-2">
                          <p className="text-muted-foreground text-xs uppercase tracking-wide">
                            Before
                          </p>
                          <p>
                            Outstanding:{" "}
                            <span className="font-medium">
                              {formatCurrency(details.outstanding)}
                            </span>
                          </p>
                          <p>
                            EMI:{" "}
                            <span className="font-medium">
                              {formatCurrency(details.emi)}
                            </span>
                          </p>
                          <p>
                            Tenure:{" "}
                            <span className="font-medium">
                              {details.remainingMonths} months
                            </span>
                          </p>
                          <p>
                            Interest left:{" "}
                            <span className="font-medium">
                              {formatCurrency(simulation.totalInterestBefore)}
                            </span>
                          </p>
                        </div>
                        <div className="space-y-2">
                          <p className="text-muted-foreground text-xs uppercase tracking-wide">
                            After
                          </p>
                          <p>
                            Outstanding:{" "}
                            <span className="font-medium text-emerald-600">
                              {formatCurrency(simulation.newOutstanding)}
                            </span>
                          </p>
                          <p>
                            EMI:{" "}
                            <span className="font-medium">
                              {formatCurrency(simulation.newEmi)}
                            </span>
                          </p>
                          <p>
                            Tenure:{" "}
                            <span className="font-medium">
                              {simulation.newRemainingMonths} months
                            </span>
                          </p>
                          <p>
                            Interest left:{" "}
                            <span className="font-medium">
                              {formatCurrency(simulation.totalInterestAfter)}
                            </span>
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-4 pt-2 border-t text-sm">
                        <div>
                          <p className="text-muted-foreground">Interest saved</p>
                          <p className="font-bold text-emerald-600">
                            {formatCurrency(simulation.interestSaved)}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Months saved</p>
                          <p className="font-bold text-emerald-600">
                            {simulation.monthsSaved} months
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : simAmount ? (
                    <p className="text-sm text-destructive">
                      Amount must be between 1 and {formatCurrency(details.outstanding)}
                    </p>
                  ) : null}

                  <div className="rounded-xl border p-4 space-y-4">
                    <p className="text-sm font-medium">Record this payment</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Payment date</Label>
                        <Input
                          type="date"
                          value={paymentDate}
                          onChange={(e) => setPaymentDate(e.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Notes (optional)</Label>
                        <Input
                          placeholder="e.g. Annual bonus prepayment"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>
                    </div>
                    <Button
                      className="w-full"
                      disabled={!simulation || saving}
                      onClick={handleRecord}
                    >
                      {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                      Record part payment of{" "}
                      {simAmount ? formatCurrency(Number(simAmount)) : "—"}
                    </Button>
                  </div>
                </TabsContent>

                <TabsContent value="history" className="mt-4 space-y-3">
                  {details.partPayments.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No part payments recorded yet. Use the simulator to plan
                      and record one.
                    </p>
                  ) : (
                    details.partPayments.map((payment) => (
                      <div
                        key={payment.id}
                        className="flex items-center justify-between rounded-lg border p-3 text-sm"
                      >
                        <div className="space-y-1">
                          <p className="font-semibold flex items-center gap-1.5">
                            <IndianRupee className="h-3.5 w-3.5" />
                            {formatCurrency(payment.amount)}
                          </p>
                          <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                            <Calendar className="h-3 w-3" />
                            {format(new Date(payment.paymentDate), "MMM d, yyyy")}
                            {" · "}
                            {STRATEGY_LABELS[payment.strategy]}
                          </p>
                          {payment.notes && (
                            <p className="text-xs text-muted-foreground">
                              {payment.notes}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => setEditingPayment(payment)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-destructive"
                            onClick={() => handleDeletePayment(payment.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>
              </Tabs>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!editingPayment}
        onOpenChange={(v) => !v && setEditingPayment(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit part payment</DialogTitle>
          </DialogHeader>
          {editingPayment && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Amount</Label>
                <Input
                  type="number"
                  step="any"
                  value={editingPayment.amount}
                  onChange={(e) =>
                    setEditingPayment({
                      ...editingPayment,
                      amount: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Payment date</Label>
                <Input
                  type="date"
                  value={format(
                    new Date(editingPayment.paymentDate),
                    "yyyy-MM-dd"
                  )}
                  onChange={(e) =>
                    setEditingPayment({
                      ...editingPayment,
                      paymentDate: new Date(e.target.value),
                    })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Strategy</Label>
                <Select
                  value={editingPayment.strategy}
                  onValueChange={(v) =>
                    setEditingPayment({
                      ...editingPayment,
                      strategy: v as PartPaymentStrategy,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="REDUCE_TENURE">Reduce tenure</SelectItem>
                    <SelectItem value="REDUCE_EMI">Reduce EMI</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input
                  value={editingPayment.notes ?? ""}
                  onChange={(e) =>
                    setEditingPayment({
                      ...editingPayment,
                      notes: e.target.value || null,
                    })
                  }
                />
              </div>
              <Button
                className="w-full"
                disabled={saving}
                onClick={handleUpdatePayment}
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save changes
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
