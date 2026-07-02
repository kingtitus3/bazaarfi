"use client";

import Link from "next/link";
import { formatUsd, type WalletReputation } from "@bazaarfi/shared";
import { GlassCard } from "@/components/ui/glass-card";
import { TrustRing } from "@/components/ui/trust-ring";
import { AddressChip } from "@/components/ui/address-chip";
import { ReputationBadge } from "@/components/ui/badge";

export function CreatorCard({
  address,
  reputation,
}: {
  address: string;
  reputation: WalletReputation | null;
}) {
  const rep = reputation ?? {
    address,
    firstSeenAt: null,
    walletAgeDays: 0,
    completedTrades: 0,
    volumeUsd: 0,
    trustScore: 0,
    badges: [],
  };

  return (
    <GlassCard className="p-5">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
        Creator
      </h2>
      <div className="mt-3 flex items-center gap-3">
        <TrustRing score={rep.trustScore} size={44} />
        <div>
          <AddressChip address={address} chars={5} className="text-[15px]" />
          {rep.badges.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {rep.badges.map((b) => (
                <ReputationBadge key={b} badge={b} />
              ))}
            </div>
          )}
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-edge pt-4 text-center">
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-fg-faint">Trades</dt>
          <dd className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-fg">
            {rep.completedTrades}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-fg-faint">Volume</dt>
          <dd className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-fg">
            {formatUsd(rep.volumeUsd, true)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-fg-faint">Wallet age</dt>
          <dd className="mt-1 font-mono text-[15px] font-semibold tabular-nums text-fg">
            {rep.walletAgeDays}d
          </dd>
        </div>
      </dl>
      <Link
        href={`/wallet/${address}`}
        className="mt-4 block text-center text-[13px] font-medium text-accent-bright transition-colors hover:text-accent"
      >
        View full profile →
      </Link>
    </GlassCard>
  );
}
