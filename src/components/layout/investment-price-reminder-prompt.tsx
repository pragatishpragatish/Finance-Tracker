"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  getPendingInvestmentPriceReminder,
  markNotificationRead,
} from "@/features/settings/actions";

export function InvestmentPriceReminderPrompt() {
  const router = useRouter();

  useEffect(() => {
    async function showReminder() {
      const reminder = await getPendingInvestmentPriceReminder();
      if (!reminder) return;

      const storageKey = `investment-price-reminder-${reminder.id}`;
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, "1");

      toast.info(reminder.title, {
        description: reminder.message,
        duration: 12000,
        action: {
          label: "Update prices",
          onClick: () => {
            void markNotificationRead(reminder.id);
            router.push("/investments");
          },
        },
      });
    }

    void showReminder();
  }, [router]);

  return null;
}
