"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { format } from "date-fns";
import { Plus, Trash2, Target } from "lucide-react";
import { goalSchema, type GoalFormInput } from "@/lib/validators";
import { createGoal, deleteGoal, updateGoalProgress } from "@/features/goals/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { FadeIn } from "@/components/shared/motion";
import { formatCurrency } from "@/lib/utils";

const GOAL_PRESETS = [
  { name: "Emergency Fund", icon: "shield", color: "#ef4444" },
  { name: "Vacation", icon: "plane", color: "#06b6d4" },
  { name: "Laptop", icon: "laptop", color: "#8b5cf6" },
  { name: "Bike", icon: "bike", color: "#f97316" },
  { name: "House", icon: "home", color: "#10b981" },
];

interface GoalItem {
  id: string;
  name: string;
  target: number;
  current: number;
  progress: number;
  deadline: Date | null;
  color: string;
  isCompleted: boolean;
}

interface GoalsPageClientProps {
  goals: GoalItem[];
}

export function GoalsPageClient({ goals }: GoalsPageClientProps) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [showContribute, setShowContribute] = useState<string | null>(null);
  const [contributeAmount, setContributeAmount] = useState(0);
  const [loading, setLoading] = useState(false);

  const form = useForm<GoalFormInput>({
    resolver: zodResolver(goalSchema),
    defaultValues: { name: "", target: 0, current: 0, icon: "target", color: "#10b981" },
  });

  async function onSubmit(data: GoalFormInput) {
    setLoading(true);
    try {
      const validated = goalSchema.parse(data);
      const result = await createGoal(validated);
      if (!result.success) { toast.error(result.error); return; }
      toast.success("Goal created");
      setShowForm(false);
      form.reset();
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleContribute(goalId: string) {
    if (contributeAmount <= 0) return;
    const result = await updateGoalProgress(goalId, contributeAmount);
    if (!result.success) { toast.error(result.error); return; }
    toast.success("Contribution added!");
    setShowContribute(null);
    setContributeAmount(0);
    router.refresh();
  }

  async function handleDelete(id: string) {
    const result = await deleteGoal(id);
    if (!result.success) { toast.error(result.error); return; }
    toast.success("Goal removed");
    router.refresh();
  }

  const activeGoals = goals.filter((g) => !g.isCompleted);
  const completedGoals = goals.filter((g) => g.isCompleted);

  return (
    <div className="space-y-6 p-4 lg:p-8 max-w-7xl mx-auto">
      <FadeIn>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold tracking-tight">Goals</h1>
            <p className="text-muted-foreground mt-1">{activeGoals.length} active goals</p>
          </div>
          <Button onClick={() => setShowForm(true)} className="gap-2">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New Goal</span>
          </Button>
        </div>
      </FadeIn>

      {goals.length === 0 ? (
        <EmptyState
          title="No goals yet"
          description="Set savings goals to stay motivated and track your progress."
          action={<Button onClick={() => setShowForm(true)}><Plus className="h-4 w-4 mr-2" />Create Goal</Button>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            {activeGoals.map((goal) => (
              <Card key={goal.id}>
                <CardContent className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${goal.color}15`, color: goal.color }}>
                        <Target className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold">{goal.name}</p>
                        {goal.deadline && (
                          <p className="text-xs text-muted-foreground">
                            Due {format(new Date(goal.deadline), "MMM d, yyyy")}
                          </p>
                        )}
                      </div>
                    </div>
                    <button onClick={() => handleDelete(goal.id)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mb-3">
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-medium">{formatCurrency(goal.current)}</span>
                      <span className="text-muted-foreground">of {formatCurrency(goal.target)}</span>
                    </div>
                    <Progress value={Math.min(goal.progress, 100)} className="h-2.5" />
                    <p className="text-xs text-muted-foreground mt-1">{goal.progress.toFixed(1)}% complete</p>
                  </div>
                  <Button size="sm" variant="outline" className="w-full" onClick={() => setShowContribute(goal.id)}>
                    Add Contribution
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>

          {completedGoals.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold mb-3">Completed 🎉</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {completedGoals.map((goal) => (
                  <Card key={goal.id} className="opacity-75">
                    <CardContent className="p-4 flex items-center justify-between">
                      <span className="font-medium">{goal.name}</span>
                      <span className="text-emerald-600 font-bold">{formatCurrency(goal.target)}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Create Goal</DialogTitle></DialogHeader>
          <div className="flex flex-wrap gap-2 mb-4">
            {GOAL_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => {
                  form.setValue("name", preset.name);
                  form.setValue("color", preset.color);
                  form.setValue("icon", preset.icon);
                }}
                className="px-3 py-1.5 rounded-lg border text-sm hover:bg-muted transition-colors"
              >
                {preset.name}
              </button>
            ))}
          </div>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2"><Label>Goal Name</Label><Input {...form.register("name")} /></div>
            <div className="space-y-2"><Label>Target Amount</Label><Input type="number" className="text-xl font-bold h-12" {...form.register("target")} /></div>
            <div className="space-y-2"><Label>Current Amount</Label><Input type="number" {...form.register("current")} /></div>
            <div className="space-y-2">
              <Label>Deadline</Label>
              <Input type="date" onChange={(e) => form.setValue("deadline", new Date(e.target.value))} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>Create Goal</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!showContribute} onOpenChange={() => setShowContribute(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Add Contribution</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input
              type="number"
              className="text-xl font-bold h-12"
              placeholder="Amount"
              value={contributeAmount || ""}
              onChange={(e) => setContributeAmount(Number(e.target.value))}
            />
            <Button className="w-full" onClick={() => showContribute && handleContribute(showContribute)}>
              Contribute
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
