import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import { checkInvestmentPriceReminders } from "@/features/settings/actions";
import { AppShell } from "@/components/layout/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  if (!session?.user) {
    redirect("/login");
  }

  try {
    await checkInvestmentPriceReminders();
  } catch (error) {
    console.error("Investment reminder check failed:", error);
  }

  return (    <AppShell
      user={{
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
      }}
    >
      {children}
    </AppShell>
  );
}
