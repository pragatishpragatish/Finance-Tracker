"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Plus, Trash2, TrendingUp, TrendingDown } from "lucide-react";
import { investmentSchema, type InvestmentFormInput } from "@/lib/validators";
import { createInvestment, deleteInvestment } from "@/features/investments/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AllocationPieChart } from "@/components/charts/finance-charts";
import { EmptyState } from "@/components/shared/empty-state";
import { FadeIn } from "@/components/shared/motion";
import { formatCurrency, formatPercentage } from "@/lib/utils";

const INVESTMENT_TYPES = [
  { value: "MUTUAL_FUND", label: "Mutual Fund" },
  { value: "STOCK", label: "Stock" },
  { value: "CRYPTO", label: "Crypto" },
  { value: "BOND", label: "Bond" },
  { value: "GOLD", label: "Gold" },
  { value: "OTHER", label: "Other" },
] as const;

interface InvestmentItem {
  id: string;
  type: string;
  name: string;
  ticker?: string | null;
  coin?: string | null;
  scheme?: string | null;
  units: number;
  averageCost: number;
  currentPrice: number;
  currentValue: number;
  gain: number;
  gainPercent: number;
  portfolioPercent: number;
}

interface InvestmentSummary {
  totalValue: number;
  totalCost: number;
  totalGain: number;
  totalGainPercent: number;
  byType: { type: string; value: number; percentage: number }[];
  count: number;
}

interface InvestmentsPageClientProps {
  investments: InvestmentItem[];
  summary: InvestmentSummary;
}

export function InvestmentsPageClient({ investments, summary }: InvestmentsPageClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("all");

  const form = useForm<InvestmentFormInput>({
    resolver: zodResolver(investmentSchema),
    defaultValues: {
      type: "MUTUAL_FUND",
      name: "",
      purchaseDate: new Date(),
      units: 0,
      averageCost: 0,
      currentPrice: 0,
    },
  });

  const selectedType = form.watch("type");

  const filtered = activeTab === "all"
    ? investments
    : investments.filter((i) => i.type === activeTab);

  async function onSubmit(data: InvestmentFormInput) {
    setLoading(true);
    try {
      const validated = investmentSchema.parse(data);
      const result = await createInvestment(validated);
      if (!result.success) { toast.error(result.error); return; }
      toast.success("Investment added");
      setShowForm(false);
      form.reset();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id: string) {
    const result = await deleteInvestment(id);
    if (!result.success) { toast.error(result.error); return; }
    toast.success("Investment removed");
    router.refresh();
  }

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Investments</h1>
            <p className="text-muted-foreground mt-1">{summary.count} holdings</p>
          </div>
          <Button onClick={() => setShowForm(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">Add Investment</span>
          </Button>
        </div>
      </FadeIn>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Value</p>
            <p className="text-2xl font-bold mt-1">{formatCurrency(summary.totalValue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-muted-foreground">Total Gain/Loss</p>
            <p className={`text-2xl font-bold mt-1 flex items-center gap-1 ${summary.totalGain >= 0 ? "text-emerald-600" : "text-red-500"}`}>
              {summary.totalGain >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
              {formatCurrency(summary.totalGain)}
            </p>
            <p className="text-xs text-muted-foreground">{formatPercentage(summary.totalGainPercent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-0"><CardTitle className="text-sm text-muted-foreground font-normal">Allocation</CardTitle></CardHeader>
          <CardContent className="pt-0">
            <AllocationPieChart data={summary.byType} />
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="rounded-xl">
          <TabsTrigger value="all" className="rounded-lg">All</TabsTrigger>
          {INVESTMENT_TYPES.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="rounded-lg">{t.label}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={activeTab} className="mt-4">
          {filtered.length === 0 ? (
            <EmptyState
              title="No investments"
              description="Add your first investment to track your portfolio."
              action={<Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Add Investment</Button>}
            />
          ) : (
            <div className="space-y-3">
              {filtered.map((inv) => (
                <Card key={inv.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold">{inv.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {inv.ticker || inv.coin || inv.scheme || inv.type.replace("_", " ")}
                          {" · "}{inv.units} units @ {formatCurrency(inv.averageCost)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{formatCurrency(inv.currentValue)}</p>
                        <p className={`text-xs font-medium ${inv.gain >= 0 ? "text-emerald-600" : "text-red-500"}`}>
                          {formatPercentage(inv.gainPercent)} ({formatCurrency(inv.gain)})
                        </p>
                        <p className="text-xs text-muted-foreground">{inv.portfolioPercent.toFixed(1)}% of portfolio</p>
                      </div>
                      <button onClick={() => handleDelete(inv.id)} className="ml-2 text-muted-foreground hover:text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Add Investment</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={selectedType} onValueChange={(v) => form.setValue("type", v as InvestmentFormInput["type"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {INVESTMENT_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Name</Label>
              <Input {...form.register("name")} placeholder="e.g. Nifty 50 Index Fund" />
            </div>
            {selectedType === "MUTUAL_FUND" && (
              <>
                <div className="space-y-2"><Label>AMC</Label><Input {...form.register("amc")} /></div>
                <div className="space-y-2"><Label>Scheme</Label><Input {...form.register("scheme")} /></div>
                <div className="space-y-2"><Label>Folio</Label><Input {...form.register("folio")} /></div>
              </>
            )}
            {selectedType === "STOCK" && (
              <>
                <div className="space-y-2"><Label>Ticker</Label><Input {...form.register("ticker")} placeholder="RELIANCE" /></div>
                <div className="space-y-2"><Label>Exchange</Label><Input {...form.register("exchange")} placeholder="NSE" /></div>
              </>
            )}
            {selectedType === "CRYPTO" && (
              <>
                <div className="space-y-2"><Label>Coin</Label><Input {...form.register("coin")} placeholder="BTC" /></div>
                <div className="space-y-2"><Label>Network</Label><Input {...form.register("network")} /></div>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2"><Label>Units</Label><Input type="number" step="any" {...form.register("units")} /></div>
              <div className="space-y-2"><Label>Avg Cost</Label><Input type="number" {...form.register("averageCost")} /></div>
            </div>
            <div className="space-y-2"><Label>Current Price</Label><Input type="number" {...form.register("currentPrice")} /></div>
            <div className="space-y-2">
              <Label>Purchase Date</Label>
              <Input type="date" onChange={(e) => form.setValue("purchaseDate", new Date(e.target.value))} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>Add Investment</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
