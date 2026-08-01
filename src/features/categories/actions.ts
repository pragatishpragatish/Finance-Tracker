"use server";

import { revalidatePath } from "next/cache";
import prisma from "@/lib/db";
import { requireAuth } from "@/lib/auth-server";
import { DEFAULT_CATEGORIES } from "@/lib/constants";

export async function getCategories(type?: "INCOME" | "EXPENSE") {
  const session = await requireAuth();
  const where = {
    OR: [{ userId: session.user.id }, { isDefault: true }],
    ...(type && { type: { in: [type, "BOTH" as const] } }),
  };

  return prisma.category.findMany({
    where,
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function createCategory(data: {
  name: string;
  icon?: string;
  color?: string;
  type: "INCOME" | "EXPENSE" | "BOTH";
}) {
  const session = await requireAuth();

  const category = await prisma.category.create({
    data: {
      userId: session.user.id,
      name: data.name,
      icon: data.icon ?? "tag",
      color: data.color ?? "#64748b",
      type: data.type,
    },
  });

  revalidatePath("/settings");
  return category;
}

/** Seeds shared default categories only — accounts are always user-created. */
export async function seedUserDefaults(userId: string) {
  void userId;

  const existingCategories = await prisma.category.count({
    where: { isDefault: true },
  });

  if (existingCategories === 0) {
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((cat) => ({
        name: cat.name,
        icon: cat.icon,
        color: cat.color,
        type: cat.type,
        isDefault: true,
      })),
    });
  }
}
