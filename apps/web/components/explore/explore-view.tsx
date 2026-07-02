"use client";

import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useWsEvent } from "@/lib/ws/provider";
import { useInfiniteTrades, type ExploreFilters } from "@/lib/hooks/use-trades";
import { FilterSidebar } from "./filter-sidebar";
import { TradeGrid } from "./trade-grid";

function filtersFromParams(params: URLSearchParams): ExploreFilters {
  return {
    sort: params.get("sort") ?? undefined,
    status: params.get("status") ?? undefined,
    assetKind: params.get("assetKind") ?? undefined,
    collection: params.get("collection") ?? undefined,
    token: params.get("token") ?? undefined,
    verifiedOnly: params.get("verifiedOnly") === "true",
    q: params.get("q") ?? undefined,
  };
}

export function ExploreView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const urlFilters = useMemo(() => filtersFromParams(searchParams), [searchParams]);
  const [search, setSearch] = useState(urlFilters.q ?? "");
  const deferredSearch = useDeferredValue(search);

  const filters = useMemo(
    () => ({ ...urlFilters, q: deferredSearch.trim() || undefined }),
    [urlFilters, deferredSearch]
  );

  const setFilters = useCallback(
    (next: ExploreFilters) => {
      const params = new URLSearchParams();
      if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
      if (next.status) params.set("status", next.status);
      if (next.assetKind) params.set("assetKind", next.assetKind);
      if (next.collection) params.set("collection", next.collection);
      if (next.token) params.set("token", next.token);
      if (next.verifiedOnly) params.set("verifiedOnly", "true");
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    },
    [router, pathname]
  );

  const query = useInfiniteTrades(filters);
  const trades = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data]
  );

  // Keep the grid live: any settlement/cancellation refreshes the list.
  useWsEvent(
    ["trade.activated", "trade.accepted", "trade.cancelled", "trade.expired"],
    () => {
      queryClient.invalidateQueries({ queryKey: ["trades"] });
    }
  );

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-fg">Explore</h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            Every open trade, escrowed and verified on-chain.
          </p>
        </div>
        <div className="relative w-full max-w-sm">
          <svg
            width="15"
            height="15"
            viewBox="0 0 15 15"
            fill="none"
            aria-hidden
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle"
          >
            <circle cx="6.5" cy="6.5" r="4.75" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.5 10.5l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assets, collections, tokens…"
            aria-label="Search trades"
            className="h-11 w-full rounded-xl border border-edge bg-white/[0.03] pl-10 pr-4 text-sm text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-accent-edge"
          />
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <FilterSidebar filters={urlFilters} onChange={setFilters} />
        <TradeGrid
          trades={trades}
          isLoading={query.isLoading}
          hasNextPage={query.hasNextPage ?? false}
          isFetchingNextPage={query.isFetchingNextPage}
          fetchNextPage={query.fetchNextPage}
        />
      </div>
    </div>
  );
}
