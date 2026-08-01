"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { goalSchema, type GoalInput } from "@/lib/validators";
import type { ActionResult } from "@/features/accounts/actions";
import { decimalToNumber } from "@/lib/utils";

export async function getGoals() {
  const session = await requireAuth();
  const goals = await prisma.goal.findMany({
    where: { userId: session.user.id },
    orderBy: [{ isCompleted: "asc" }, { deadline: "asc" }],
  });

  return goals.map((goal) => {
    const target = decimalToNumber(goal.target);
    const current = decimalToNumber(goal.current);
    const progress = target > 0 ? (current / target) * 100 : 0;
    return { ...goal, target, current, progress };
  });
}

export async function createGoal(input: GoalInput): Promise<ActionResult<{ id: string }>> {
  try {
    const session = await requireAuth();
    const validated = goalSchema.parse(input);

    const goal = await prisma.goal.create({
      data: {
        userId: session.user.id,
        name: validated.name,
        target: validated.target,
        current: validated.current,
        deadline: validated.deadline,
        icon: validated.icon,
        color: validated.color,
      },
    });

    revalidatePath("/goals");
    revalidatePath("/dashboard");
    return { success: true, data: { id: goal.id } };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to create goal" };
  }
}

export async function updateGoalProgress(
  id: string,
  amount: number
): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    const goal = await prisma.goal.findFirst({
      where: { id, userId: session.user.id },
    });
    if (!goal) return { success: false, error: "Goal not found" };

    const newCurrent = decimalToNumber(goal.current) + amount;
    const target = decimalToNumber(goal.target);
    const isCompleted = newCurrent >= target;

    await prisma.goal.update({
      where: { id },
      data: { current: newCurrent, isCompleted },
    });

    if (isCompleted) {
      await prisma.notification.create({
        data: {
          userId: session.user.id,
          type: "GOAL_ACHIEVED",
          title: "Goal Achieved! 🎉",
          message: `You've reached your "${goal.name}" goal!`,
          link: "/goals",
        },
      });
    }

    revalidatePath("/goals");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to update goal" };
  }
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  try {
    const session = await requireAuth();
    await prisma.goal.deleteMany({
      where: { id, userId: session.user.id },
    });
    revalidatePath("/goals");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : "Failed to delete goal" };
  }
}
