"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Paginated, TradeSummary } from "@bazaarfi/shared";

export interface ExploreFilters {
  sort?: string;
  status?: string;
  assetKind?: string;
  collection?: string;
  token?: string;
  verifiedOnly?: boolean;
  q?: string;
  maker?: string;
}

function buildParams(filters: ExploreFilters, cursor?: string): string {
  const params = new URLSearchParams();
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.status) params.set("status", filters.status);
  if (filters.assetKind) params.set("assetKind", filters.assetKind);
  if (filters.collection) params.set("collection", filters.collection);
  if (filters.token) params.set("token", filters.token);
  if (filters.verifiedOnly) params.set("verifiedOnly", "true");
  if (filters.q) params.set("q", filters.q);
  if (filters.maker) params.set("maker", filters.maker);
  if (cursor) params.set("cursor", cursor);
  params.set("limit", "24");
  return params.toString();
}

async function fetchTrades(
  filters: ExploreFilters,
  cursor?: string
): Promise<Paginated<TradeSummary>> {
  const res = await fetch(`/api/trades?${buildParams(filters, cursor)}`);
  if (!res.ok) throw new Error("Failed to load trades");
  return res.json();
}

export function useInfiniteTrades(filters: ExploreFilters) {
  return useInfiniteQuery({
    queryKey: ["trades", filters],
    queryFn: ({ pageParam }) => fetchTrades(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 10_000,
  });
}

export function useTrade(address: string) {
  return useQuery({
    queryKey: ["trade", address],
    queryFn: async () => {
      const res = await fetch(`/api/trades/${address}`);
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to load trade");
      return res.json() as Promise<{
        trade: TradeSummary;
        counterOffers: TradeSummary[];
      }>;
    },
    staleTime: 5_000,
  });
}
