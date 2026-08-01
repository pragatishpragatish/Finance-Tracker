import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth-server";
import { hasAccounts } from "@/features/accounts/actions";
import { SetupAccountsWizard } from "@/features/accounts/components/setup-accounts-wizard";

export default async function OnboardingPage() {
  const session = await getSession();
  if (!session?.user) redirect("/login");

  const userHasAccounts = await hasAccounts();
  if (userHasAccounts) redirect("/dashboard");

  return <SetupAccountsWizard userName={session.user.name} />;
}
