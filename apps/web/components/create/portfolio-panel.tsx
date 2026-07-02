"use client";

import { useMemo, useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { useWallet } from "@solana/wallet-adapter-react";
import { NATIVE_SOL_MINT, type Portfolio, type PortfolioAsset } from "@bazaarfi/shared";
import { usePortfolio, PortfolioError } from "@/lib/hooks/use-portfolio";
import { Tabs } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetRow } from "./asset-row";

type Tab = "nfts" | "tokens";

function solAsAsset(portfolio: Portfolio): PortfolioAsset {
  return {
    kind: "sol",
    mint: NATIVE_SOL_MINT,
    amount: portfolio.solBalance,
    decimals: 9,
    name: "Solana",
    symbol: "SOL",
    image: null,
    collection: null,
    collectionName: null,
    verified: true,
    priceUsd:
      portfolio.solValueUsd !== null && Number(portfolio.solBalance) > 0
        ? portfolio.solValueUsd / (Number(portfolio.solBalance) / 1e9)
        : null,
    valueUsd: portfolio.solValueUsd,
    tokenProgram: null,
    compression: null,
  };
}

function DraggableAssetRow({
  asset,
  onSelect,
  disabled,
  disabledReason,
}: {
  asset: PortfolioAsset;
  onSelect: () => void;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `portfolio-${asset.mint}`,
    data: { asset },
    disabled,
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={isDragging ? "opacity-40" : undefined}
    >
      <AssetRow
        asset={asset}
        onSelect={onSelect}
        disabled={disabled}
        disabledReason={disabledReason}
      />
    </div>
  );
}

export function PortfolioPanel({
  onAdd,
  usedMints,
}: {
  onAdd: (asset: PortfolioAsset) => void;
  usedMints: Set<string>;
}) {
  const { connected } = useWallet();
  const { data: portfolio, isLoading, error } = usePortfolio();
  const [tab, setTab] = useState<Tab>("nfts");
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    if (!portfolio) return [];
    const base =
      tab === "nfts" ? portfolio.nfts : [solAsAsset(portfolio), ...portfolio.tokens];
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.symbol?.toLowerCase().includes(q) ?? false) ||
        a.mint.toLowerCase().startsWith(q)
    );
  }, [portfolio, tab, query]);

  return (
    <div className="glass flex h-full min-h-0 flex-col rounded-2xl">
      <div className="border-b border-edge p-4">
        <h2 className="text-[15px] font-semibold text-fg">Your assets</h2>
        <p className="mt-0.5 text-[12px] text-fg-subtle">
          Click or drag assets into your offer.
        </p>
        <div className="mt-3 flex items-center gap-2">
          <Tabs
            tabs={[
              { id: "nfts", label: "NFTs", count: portfolio?.nfts.length },
              { id: "tokens", label: "Tokens", count: portfolio ? portfolio.tokens.length + 1 : undefined },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search your assets…"
          aria-label="Search your assets"
          className="mt-3 h-9 w-full rounded-lg border border-edge bg-white/[0.03] px-3 text-[13px] text-fg outline-none transition-colors placeholder:text-fg-faint focus:border-accent-edge"
        />
      </div>

      <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
        {!connected ? (
          <p className="px-3 py-10 text-center text-[13px] text-fg-subtle">
            Connect your wallet to load your portfolio.
          </p>
        ) : isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[52px] w-full rounded-xl" />
          ))
        ) : error ? (
          <p className="px-3 py-10 text-center text-[13px] leading-6 text-fg-subtle">
            {error instanceof PortfolioError && error.status === 503
              ? "Asset metadata is unavailable — the server is missing a Helius API key."
              : "Could not load your portfolio. Please retry shortly."}
          </p>
        ) : items.length === 0 ? (
          <p className="px-3 py-10 text-center text-[13px] text-fg-subtle">
            {query ? "No assets match your search." : "No assets found in this wallet."}
          </p>
        ) : (
          items.map((asset) => {
            const used = usedMints.has(asset.mint);
            const isCnft = asset.kind === "cnft";
            return (
              <DraggableAssetRow
                key={asset.mint}
                asset={asset}
                onSelect={() => onAdd(asset)}
                disabled={used || isCnft}
                disabledReason={
                  used
                    ? "Already in your offer"
                    : isCnft
                      ? "Compressed NFT escrow arrives in the next protocol upgrade"
                      : undefined
                }
              />
            );
          })
        )}
      </div>
    </div>
  );
}
