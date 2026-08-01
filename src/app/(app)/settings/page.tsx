import { Suspense } from "react";
import { getUserSettings } from "@/features/settings/actions";
import { SettingsPageClient } from "@/features/settings/components/settings-page-client";
import { Skeleton } from "@/components/ui/skeleton";

async function SettingsContent() {
  const user = await getUserSettings();
  return <SettingsPageClient user={user} />;
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="p-8 max-w-2xl mx-auto space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>}>
      <SettingsContent />
    </Suspense>
  );
}
