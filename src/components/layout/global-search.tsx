"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Search, ArrowLeftRight, Wallet, TrendingUp, Landmark } from "lucide-react";
import { globalSearch } from "@/features/analytics/actions";
import { formatCurrency } from "@/lib/utils";
import { decimalToNumber } from "@/lib/utils";

interface GlobalSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GlobalSearch({ open, onOpenChange }: GlobalSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Awaited<ReturnType<typeof globalSearch>> | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults(null);
    }
  }, [open]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.length < 2) {
        setResults(null);
        return;
      }
      setLoading(true);
      try {
        const data = await globalSearch(query);
        setResults(data);
      } finally {
        setLoading(false);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onOpenChange(!open);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onOpenChange]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => onOpenChange(false)}
      />
      <div className="fixed left-1/2 top-[20%] z-50 w-full max-w-lg -translate-x-1/2 px-4">
        <Command className="rounded-2xl border bg-background shadow-2xl overflow-hidden">
          <div className="flex items-center gap-3 border-b px-4">
            <Search className="h-4 w-4 text-muted-foreground shrink-0" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Search transactions, accounts, investments..."
              className="flex h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              autoFocus
            />
            <kbd className="hidden sm:inline text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">ESC</kbd>
          </div>
          <Command.List className="max-h-80 overflow-y-auto p-2">
            {loading && (
              <div className="py-6 text-center text-sm text-muted-foreground">Searching...</div>
            )}
            {!loading && query.length >= 2 && results && (
              <>
                {results.transactions.length > 0 && (
                  <Command.Group heading="Transactions" className="text-xs text-muted-foreground px-2 py-1.5">
                    {results.transactions.map((t) => (
                      <Command.Item
                        key={t.id}
                        value={t.id}
                        onSelect={() => {
                          router.push("/transactions");
                          onOpenChange(false);
                        }}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer hover:bg-muted aria-selected:bg-muted"
                      >
                        <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />
                        <div className="flex-1 min-w-0">
                          <p className="truncate font-medium">{t.merchant || t.description || "Transaction"}</p>
                          <p className="text-xs text-muted-foreground">{t.category?.name} · {t.account?.name}</p>
                        </div>
                        <span className="text-sm font-medium">{formatCurrency(decimalToNumber(t.amount))}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.accounts.length > 0 && (
                  <Command.Group heading="Accounts" className="text-xs text-muted-foreground px-2 py-1.5">
                    {results.accounts.map((a) => (
                      <Command.Item
                        key={a.id}
                        value={a.id}
                        onSelect={() => { router.push("/accounts"); onOpenChange(false); }}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer hover:bg-muted"
                      >
                        <Wallet className="h-4 w-4 text-muted-foreground" />
                        <span>{a.name}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.investments.length > 0 && (
                  <Command.Group heading="Investments" className="text-xs text-muted-foreground px-2 py-1.5">
                    {results.investments.map((inv) => (
                      <Command.Item
                        key={inv.id}
                        value={inv.id}
                        onSelect={() => { router.push("/investments"); onOpenChange(false); }}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer hover:bg-muted"
                      >
                        <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        <span>{inv.name}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {results.loans.length > 0 && (
                  <Command.Group heading="Loans" className="text-xs text-muted-foreground px-2 py-1.5">
                    {results.loans.map((l) => (
                      <Command.Item
                        key={l.id}
                        value={l.id}
                        onSelect={() => { router.push("/loans"); onOpenChange(false); }}
                        className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm cursor-pointer hover:bg-muted"
                      >
                        <Landmark className="h-4 w-4 text-muted-foreground" />
                        <span>{l.name}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                {!results.transactions.length && !results.accounts.length &&
                 !results.investments.length && !results.loans.length && (
                  <div className="py-6 text-center text-sm text-muted-foreground">No results found</div>
                )}
              </>
            )}
            {query.length < 2 && (
              <div className="py-6 text-center text-sm text-muted-foreground">
                Type at least 2 characters to search
              </div>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
