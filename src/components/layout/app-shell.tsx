import { Sidebar } from "@/components/layout/sidebar";
import { MobileNav } from "@/components/layout/mobile-nav";
import { TopBar } from "@/components/layout/top-bar";
import { InvestmentPriceReminderPrompt } from "@/components/layout/investment-price-reminder-prompt";
interface AppShellProps {
  children: React.ReactNode;
  user?: {
    name: string;
    email: string;
    image?: string | null;
  };
}

export function AppShell({ children, user }: AppShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <InvestmentPriceReminderPrompt />
      <Sidebar user={user} />      <main className="lg:pl-64">
        <TopBar />
        <div className="pb-20 lg:pb-0">{children}</div>
      </main>
      <MobileNav />
    </div>
  );
}
