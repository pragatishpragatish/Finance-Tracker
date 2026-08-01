"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlobalSearch } from "@/components/layout/global-search";
import { NotificationBell } from "@/components/layout/notification-bell";

export function TopBar() {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b bg-background/95 backdrop-blur px-4 py-3 lg:px-8">
        <Button
          variant="outline"
          className="flex-1 max-w-md justify-start gap-2 text-muted-foreground rounded-xl h-9"
          onClick={() => setSearchOpen(true)}
        >
          <Search className="h-4 w-4" />
          <span className="text-sm">Search...</span>
          <kbd className="ml-auto hidden sm:inline text-xs bg-muted px-1.5 py-0.5 rounded">⌘K</kbd>
        </Button>
        <NotificationBell />
      </header>
      <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  );
}
