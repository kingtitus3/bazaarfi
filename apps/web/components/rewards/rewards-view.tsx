"use client";

import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { motion } from "framer-motion";
import { formatUsd, type WalletReputation } from "@bazaarfi/shared";
import { GlassCard } from "@/components/ui/glass-card";
import { TrustRing } from "@/components/ui/trust-ring";
import { ReputationBadge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";

const TIERS = [
  {
    name: "Trader",
    minScore: 0,
    perks: ["Full marketplace access", "Standard trade visibility"],
  },
  {
    name: "Merchant",
    minScore: 25,
    perks: ["Reputation ring on your trades", "Priority in reputation sort"],
  },
  {
    name: "Broker",
    minScore: 50,
    perks: ["Verified Trader badge eligibility", "Featured trade placement"],
  },
  {
    name: "Whale",
    minScore: 75,
    perks: ["Whale badge at $100k volume", "Institution badge at $1M volume"],
  },
] as const;

const EARNING = [
  {
    title: "Settle trades",
    detail: "Each completed trade adds up to 4 points, capped at 40.",
  },
  {
    title: "Build volume",
    detail: "USD volume compounds logarithmically, up to 30 points.",
  },
  {
    title: "Stay active",
    detail: "Wallet age earns up to 30 points over time — trust is patient.",
  },
] as const;

export function RewardsView() {
  const { publicKey, connected } = useWallet();
  const address = publicKey?.toBase58();

  const { data: reputation } = useQuery({
    queryKey: ["wallet", address],
    queryFn: async () => {
      const res = await fetch(`/api/wallets/${address}`);
      if (!res.ok) return null;
      const json = (await res.json()) as { reputation: WalletReputation };
      return json.reputation;
    },
    enabled: !!address,
    staleTime: 30_000,
  });

  const score = reputation?.trustScore ?? 0;
  const currentTier = [...TIERS].reverse().find((t) => score >= t.minScore) ?? TIERS[0];
  const nextTier = TIERS.find((t) => t.minScore > score) ?? null;

  return (
    <div className="space-y-8">
      <GlassCard className="p-6">
        {connected && reputation ? (
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <TrustRing score={score} size={88} />
            <div className="flex-1 text-center sm:text-left">
              <p className="text-[13px] uppercase tracking-wider text-fg-faint">
                Your tier
              </p>
              <h2 className="mt-1 text-2xl font-semibold text-fg">{currentTier.name}</h2>
              <div className="mt-2 flex flex-wrap justify-center gap-1.5 sm:justify-start">
                {reputation.badges.map((b) => (
                  <ReputationBadge key={b} badge={b} />
                ))}
              </div>
              {nextTier && (
                <div className="mt-4">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, (score / nextTier.minScore) * 100)}%` }}
                      transition={{ duration: 0.8, ease: "easeOut" }}
                      className="h-full rounded-full bg-accent"
                    />
                  </div>
                  <p className="mt-1.5 text-[12px] text-fg-subtle">
                    {Math.round(score)} / {nextTier.minScore} points to{" "}
                    <span className="text-fg-muted">{nextTier.name}</span>
                  </p>
                </div>
              )}
            </div>
            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-center">
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-fg-faint">
                  Completed
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-fg">
                  {reputation.completedTrades}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wide text-fg-faint">
                  Volume
                </dt>
                <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-fg">
                  {formatUsd(reputation.volumeUsd, true)}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-fg-muted">
            Connect your wallet to see your tier and progress.
          </p>
        )}
      </GlassCard>

      <section>
        <h2 className="text-lg font-semibold tracking-tight text-fg">Tiers</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((tier) => {
            const reached = score >= tier.minScore;
            const isCurrent = tier.name === currentTier.name && connected;
            return (
              <div
                key={tier.name}
                className={cn(
                  "glass rounded-2xl p-4",
                  isCurrent && "border-accent-edge shadow-glow"
                )}
              >
                <div className="flex items-center justify-between">
                  <h3
                    className={cn(
                      "text-[15px] font-semibold",
                      reached && connected ? "text-accent-bright" : "text-fg"
                    )}
                  >
                    {tier.name}
                  </h3>
                  <span className="font-mono text-[12px] tabular-nums text-fg-subtle">
                    {tier.minScore}+
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5">
                  {tier.perks.map((perk) => (
                    <li key={perk} className="flex gap-2 text-[13px] leading-5 text-fg-muted">
                      <span aria-hidden className="text-accent">✓</span>
                      {perk}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold tracking-tight text-fg">
          How points are earned
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {EARNING.map((item) => (
            <GlassCard key={item.title} className="p-4">
              <h3 className="text-[14px] font-semibold text-fg">{item.title}</h3>
              <p className="mt-1.5 text-[13px] leading-5 text-fg-muted">{item.detail}</p>
            </GlassCard>
          ))}
        </div>
        <p className="mt-4 text-[12px] leading-5 text-fg-faint">
          Scores are recomputed continuously from on-chain settlement data by the
          BazaarFi indexer. There is nothing to claim and nothing to stake — your
          reputation follows your wallet.
        </p>
      </section>
    </div>
  );
}
