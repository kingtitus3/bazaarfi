"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { solanaAddress, type PortfolioAsset } from "@bazaarfi/shared";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetRow } from "./asset-row";

async function searchTokens(q: string): Promise<PortfolioAsset[]> {
  if (solanaAddress.safeParse(q).success) {
    // Address pasted: resolve it directly (works for NFTs and any mint).
    const res = await fetch(`/api/assets/${q}`);
    if (res.ok) return [(await res.json()) as PortfolioAsset];
    return [];
  }
  const res = await fetch(`/api/tokens/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) return [];
  const json = (await res.json()) as { results: PortfolioAsset[] };
  return json.results;
}

export function ReceiveSearch({
  onAdd,
  usedMints,
}: {
  onAdd: (asset: PortfolioAsset) => void;
  usedMints: Set<string>;
}) {
  const [query, setQuery] = useState("");
  const trimmed = query.trim();

  const { data: results = [], isFetching } = useQuery({
    queryKey: ["receive-search", trimmed],
    queryFn: () => searchTokens(trimmed),
    enabled: trimmed.length >= 2,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  return (
    <div className="rounded-xl border border-edge bg-white/[0.02] p-3">
      <label className="text-[12px] font-medium text-fg-muted" htmlFor="receive-search">
        Add an asset you want — search tokens or paste any mint address
      </label>
      <input
        id="receive-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="SOL, USDC, BONK… or a mint address"
        className="mt-2 h-9 w-full rounded-lg border border-edge bg-white/[0.03] px-3 text-[13px] text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-accent-edge"
      />
      {trimmed.length >= 2 && (
        <div className="mt-2 max-h-56 space-y-0.5 overflow-y-auto">
          {isFetching && results.length === 0 ? (
            <>
              <Skeleton className="h-[52px] w-full rounded-xl" />
              <Skeleton className="h-[52px] w-full rounded-xl" />
            </>
          ) : results.length === 0 ? (
            <p className="px-2 py-4 text-center text-[12px] text-fg-subtle">
              Nothing found on this cluster. Paste a mint address to add it directly.
            </p>
          ) : (
            results.map((asset) => {
              const used = usedMints.has(asset.mint);
              const isCnft = asset.kind === "cnft";
              return (
                <AssetRow
                  key={asset.mint}
                  asset={asset}
                  onSelect={() => {
                    onAdd(asset);
                    setQuery("");
                  }}
                  disabled={used || isCnft}
                  disabledReason={
                    used
                      ? "Already requested"
                      : isCnft
                        ? "Compressed NFT escrow arrives in the next protocol upgrade"
                        : undefined
                  }
                />
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
