"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  formatAmount,
  formatUsd,
  type TradeSummary,
} from "@bazaarfi/shared";
import { usePortfolio } from "@/lib/hooks/use-portfolio";
import { Tabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GlassCard } from "@/components/ui/glass-card";
import { TradeCard } from "@/components/trade/trade-card";
import { AssetRow } from "@/components/create/asset-row";
import { ActivityFeed } from "@/components/activity/activity-feed";

function useWalletTrades(address: string | undefined) {
  return useQuery({
    queryKey: ["wallet-trades", address],
    queryFn: async () => {
      const res = await fetch(`/api/wallets/${address}/trades`);
      if (!res.ok) throw new Error("Failed to load trades");
      return res.json() as Promise<{ trades: TradeSummary[]; counters: TradeSummary[] }>;
    },
    enabled: !!address,
    staleTime: 10_000,
  });
}

function useFavoriteTrades(address: string | undefined) {
  return useQuery({
    queryKey: ["favorite-trades", address],
    queryFn: async () => {
      const res = await fetch(`/api/favorites?wallet=${address}`);
      if (!res.ok) return [] as TradeSummary[];
      const json = (await res.json()) as { items: TradeSummary[] };
      return json.items;
    },
    enabled: !!address,
    staleTime: 10_000,
  });
}

function TradeGridSection({
  trades,
  empty,
}: {
  trades: TradeSummary[];
  empty: string;
}) {
  if (trades.length === 0) {
    return (
      <div className="glass rounded-2xl py-14 text-center">
        <p className="text-sm text-fg-muted">{empty}</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {trades.map((t) => (
        <TradeCard key={t.address} trade={t} />
      ))}
    </div>
  );
}

export function PortfolioView() {
  const { publicKey, connected } = useWallet();
  const address = publicKey?.toBase58();
  const portfolio = usePortfolio(address);
  const walletTrades = useWalletTrades(address);
  const favorites = useFavoriteTrades(address);
  const [tab, setTab] = useState("assets");

  const counters = walletTrades.data?.counters ?? [];

  const buckets = useMemo(() => {
    const trades = walletTrades.data?.trades ?? [];
    return {
      open: trades.filter((t) => t.status === "active" || t.status === "initialized"),
      completed: trades.filter((t) => t.status === "completed"),
      closed: trades.filter((t) => t.status === "cancelled" || t.status === "expired"),
    };
  }, [walletTrades.data]);

  const settledVolume = useMemo(
    () =>
      buckets.completed.reduce(
        (acc, t) => acc + (t.giveValueUsd ?? 0) + (t.receiveValueUsd ?? 0),
        0
      ),
    [buckets.completed]
  );

  if (!connected) {
    return (
      <div className="glass mx-auto max-w-md rounded-2xl py-16 text-center">
        <p className="text-sm text-fg-muted">
          Connect your wallet to see your assets and trades.
        </p>
      </div>
    );
  }

  const tabs = [
    { id: "assets", label: "Assets" },
    { id: "trades", label: `Trades${buckets.open.length > 0 ? ` (${buckets.open.length})` : ""}` },
    { id: "counters", label: `Counters${counters.length > 0 ? ` (${counters.length})` : ""}` },
    { id: "favorites", label: "Favorites" },
    { id: "history", label: "History" },
  ];

  return (
    <div>
      {/* Analytics header */}
      <div className="grid gap-3 sm:grid-cols-4">
        <GlassCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
            Portfolio value
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-fg">
            {portfolio.data ? formatUsd(portfolio.data.totalValueUsd, true) : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
            SOL balance
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-fg">
            {portfolio.data ? formatAmount(portfolio.data.solBalance, 9, 3) : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
            Open trades
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-fg">
            {walletTrades.data ? buckets.open.length : "—"}
          </p>
        </GlassCard>
        <GlassCard className="p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
            Settled volume
          </p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-accent-bright">
            {walletTrades.data ? formatUsd(settledVolume, true) : "—"}
          </p>
        </GlassCard>
      </div>

      <div className="mt-8">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
      </div>

      <div className="mt-6">
        {tab === "assets" &&
          (portfolio.isLoading ? (
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-16 rounded-xl" />
              ))}
            </div>
          ) : portfolio.data ? (
            <div className="grid grid-cols-1 gap-x-6 lg:grid-cols-2">
              <section>
                <h2 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Tokens
                </h2>
                {portfolio.data.tokens.map((asset) => (
                  <AssetRow key={asset.mint} asset={asset} />
                ))}
                {portfolio.data.tokens.length === 0 && (
                  <p className="py-6 text-[13px] text-fg-subtle">No tokens found.</p>
                )}
              </section>
              <section className="mt-6 lg:mt-0">
                <h2 className="mb-2 text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                  NFTs
                </h2>
                {portfolio.data.nfts.map((asset) => (
                  <AssetRow key={asset.mint} asset={asset} />
                ))}
                {portfolio.data.nfts.length === 0 && (
                  <p className="py-6 text-[13px] text-fg-subtle">No NFTs found.</p>
                )}
              </section>
            </div>
          ) : (
            <p className="py-6 text-center text-[13px] text-fg-subtle">
              Could not load portfolio.
            </p>
          ))}

        {tab === "trades" && (
          <div className="space-y-8">
            <section>
              <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                Open
              </h2>
              <TradeGridSection
                trades={buckets.open}
                empty="No open trades. Create one to get started."
              />
            </section>
            {buckets.completed.length > 0 && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Completed
                </h2>
                <TradeGridSection trades={buckets.completed} empty="" />
              </section>
            )}
            {buckets.closed.length > 0 && (
              <section>
                <h2 className="mb-3 text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                  Cancelled &amp; expired
                </h2>
                <TradeGridSection trades={buckets.closed} empty="" />
              </section>
            )}
            {buckets.open.length === 0 &&
              buckets.completed.length === 0 &&
              buckets.closed.length === 0 && (
                <div className="flex justify-center">
                  <Link href="/create">
                    <Button>Create your first trade</Button>
                  </Link>
                </div>
              )}
          </div>
        )}

        {tab === "counters" && (
          <TradeGridSection
            trades={counters}
            empty="No counter offers waiting on you."
          />
        )}

        {tab === "favorites" && (
          <TradeGridSection
            trades={favorites.data ?? []}
            empty="No favorites yet. Tap the heart on any trade to keep it here."
          />
        )}

        {tab === "history" && <ActivityFeed wallet={address} />}
      </div>
    </div>
  );
}
