"use client";

import { formatUsd, type TradeSummary, type WalletReputation } from "@bazaarfi/shared";
import { motion } from "framer-motion";
import { GlassCard } from "@/components/ui/glass-card";
import { TrustRing } from "@/components/ui/trust-ring";
import { AddressChip } from "@/components/ui/address-chip";
import { ReputationBadge } from "@/components/ui/badge";
import { TradeCard } from "@/components/trade/trade-card";
import { explorerUrl } from "@/lib/env";

export function WalletProfile({
  address,
  reputation,
  openTrades,
  completedTrades,
}: {
  address: string;
  reputation: WalletReputation;
  openTrades: TradeSummary[];
  completedTrades: TradeSummary[];
}) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
      >
        <GlassCard className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-5">
            <TrustRing score={reputation.trustScore} size={72} />
            <div>
              <AddressChip address={address} chars={6} className="text-lg" />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {reputation.badges.map((b) => (
                  <ReputationBadge key={b} badge={b} />
                ))}
                {reputation.badges.length === 0 && (
                  <span className="text-[12px] text-fg-subtle">
                    No badges yet — earned by trading.
                  </span>
                )}
              </div>
              <a
                href={explorerUrl("account", address)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-[12px] text-accent-bright hover:underline"
              >
                View on Solscan ↗
              </a>
            </div>
          </div>
          <dl className="grid flex-1 grid-cols-2 gap-4 border-t border-edge pt-5 text-center sm:grid-cols-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-fg-faint">
                Trust score
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-accent-bright">
                {Math.round(reputation.trustScore)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-fg-faint">
                Completed
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-fg">
                {reputation.completedTrades}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-fg-faint">Volume</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-fg">
                {formatUsd(reputation.volumeUsd, true)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wide text-fg-faint">
                Wallet age
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-fg">
                {reputation.walletAgeDays}d
              </dd>
            </div>
          </dl>
        </GlassCard>

        <section className="mt-10">
          <h2 className="text-lg font-semibold tracking-tight text-fg">
            Open trades
            <span className="ml-2 text-sm font-normal text-fg-subtle">
              {openTrades.length}
            </span>
          </h2>
          {openTrades.length === 0 ? (
            <p className="mt-4 text-sm text-fg-subtle">No open trades right now.</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {openTrades.map((t) => (
                <TradeCard key={t.address} trade={t} />
              ))}
            </div>
          )}
        </section>

        {completedTrades.length > 0 && (
          <section className="mt-10">
            <h2 className="text-lg font-semibold tracking-tight text-fg">
              Recently completed
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {completedTrades.map((t) => (
                <TradeCard key={t.address} trade={t} />
              ))}
            </div>
          </section>
        )}
      </motion.div>
    </div>
  );
}
