"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import type { TradeSummary, WalletReputation } from "@bazaarfi/shared";
import { useTrade } from "@/lib/hooks/use-trades";
import { useWsEvent } from "@/lib/ws/provider";
import { explorerUrl } from "@/lib/env";
import { Badge } from "@/components/ui/badge";
import { Countdown } from "@/components/ui/countdown";
import { AddressChip } from "@/components/ui/address-chip";
import { Skeleton } from "@/components/ui/skeleton";
import { AssetPanel } from "./asset-panel";
import { SwapGlyph } from "./swap-glyph";
import { CreatorCard } from "./creator-card";
import { TradeActions } from "./trade-actions";
import { TradeCard } from "./trade-card";

const statusTone = {
  initialized: { tone: "muted" as const, label: "Setting up" },
  active: { tone: "accent" as const, label: "Active" },
  completed: { tone: "default" as const, label: "Completed" },
  cancelled: { tone: "muted" as const, label: "Cancelled" },
  expired: { tone: "warning" as const, label: "Expired" },
};

function useCreatorReputation(address: string | undefined) {
  return useQuery({
    queryKey: ["wallet", address],
    queryFn: async () => {
      const res = await fetch(`/api/wallets/${address}`);
      if (!res.ok) return null;
      const json = (await res.json()) as { reputation: WalletReputation };
      return json.reputation;
    },
    enabled: !!address,
    staleTime: 60_000,
  });
}

export function TradeDetailsView({
  address,
  initialTrade,
}: {
  address: string;
  initialTrade: TradeSummary | null;
}) {
  const queryClient = useQueryClient();
  const query = useTrade(address);
  const trade = query.data?.trade ?? initialTrade;
  const counterOffers = query.data?.counterOffers ?? [];
  const reputation = useCreatorReputation(trade?.maker);

  useWsEvent(
    ["trade.accepted", "trade.cancelled", "trade.expired", "offer.countered"],
    (env) => {
      const data = env.data as { tradeAddress?: string };
      if (data.tradeAddress === address) {
        queryClient.invalidateQueries({ queryKey: ["trade", address] });
      }
    }
  );

  // The indexer may lag a freshly-created trade by a few seconds.
  useEffect(() => {
    if (!trade && !query.isLoading) {
      const timer = setInterval(
        () => queryClient.invalidateQueries({ queryKey: ["trade", address] }),
        3_000
      );
      return () => clearInterval(timer);
    }
  }, [trade, query.isLoading, queryClient, address]);

  if (!trade) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {query.isLoading ? (
          <>
            <Skeleton className="h-8 w-64" />
            <div className="mt-8 grid gap-4 lg:grid-cols-[1fr_56px_1fr]">
              <Skeleton className="h-72 rounded-2xl" />
              <div />
              <Skeleton className="h-72 rounded-2xl" />
            </div>
          </>
        ) : (
          <div className="glass rounded-2xl py-20 text-center">
            <p className="text-sm text-fg-muted">
              This trade hasn&apos;t been indexed yet — it will appear within a
              few seconds of confirmation.
            </p>
            <p className="mt-2 font-mono text-[12px] text-fg-faint">{address}</p>
          </div>
        )}
      </div>
    );
  }

  const status = statusTone[trade.status];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.21, 0.47, 0.32, 0.98] }}
      >
        <header className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Trade</h1>
          <AddressChip address={trade.address} chars={5} />
          <Badge tone={status.tone}>{status.label}</Badge>
          {trade.allowedTaker && <Badge tone="warning">Private</Badge>}
          {trade.counterTo && (
            <Link
              href={`/trade/${trade.counterTo}`}
              className="text-[13px] font-medium text-accent-bright hover:underline"
            >
              Counter to {trade.counterTo.slice(0, 4)}…{trade.counterTo.slice(-4)}
            </Link>
          )}
          <div className="ml-auto flex items-center gap-3 text-[13px] text-fg-subtle">
            {trade.status === "active" && (
              <Countdown expiresAt={trade.expiresAt} className="text-fg" />
            )}
            {trade.settleSignature && (
              <a
                href={explorerUrl("tx", trade.settleSignature)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-bright hover:underline"
              >
                Settlement tx ↗
              </a>
            )}
          </div>
        </header>

        <div className="mt-8 grid items-stretch gap-4 lg:grid-cols-[1fr_56px_1fr]">
          <AssetPanel
            title="They give"
            assets={trade.give}
            valueUsd={trade.giveValueUsd}
            highlight={trade.status === "active"}
          />
          <div className="flex items-center justify-center py-2">
            <SwapGlyph size={40} animated={trade.status === "active"} />
          </div>
          <AssetPanel
            title="They want"
            assets={trade.receive}
            valueUsd={trade.receiveValueUsd}
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            <TradeActions trade={trade} />
            <div className="glass rounded-2xl p-5">
              <h2 className="text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                How settlement works
              </h2>
              <ol className="mt-3 space-y-2.5 text-[13px] leading-6 text-fg-muted">
                <li>
                  <span className="font-medium text-fg">1.</span> The offered bundle
                  is already escrowed in a program-owned vault — verified on-chain,
                  not a promise.
                </li>
                <li>
                  <span className="font-medium text-fg">2.</span> Accepting signs one
                  atomic transaction: your assets go to the maker, the vault
                  releases to you.
                </li>
                <li>
                  <span className="font-medium text-fg">3.</span> If anything fails
                  — a balance, an ownership check, a frozen account — everything
                  reverts. Nobody can end up with both sides.
                </li>
              </ol>
            </div>
          </div>
          <CreatorCard address={trade.maker} reputation={reputation.data ?? null} />
        </div>

        {counterOffers.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight text-fg">
              Counter offers
              <span className="ml-2 text-sm font-normal text-fg-subtle">
                {counterOffers.length}
              </span>
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {counterOffers.map((offer) => (
                <TradeCard key={offer.address} trade={offer} />
              ))}
            </div>
          </section>
        )}
      </motion.div>
    </div>
  );
}
