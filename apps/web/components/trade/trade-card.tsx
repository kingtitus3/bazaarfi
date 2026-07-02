"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { formatUsd, shortAddress, type TradeSummary } from "@bazaarfi/shared";
import { Countdown } from "@/components/ui/countdown";
import { TrustRing } from "@/components/ui/trust-ring";
import { Tooltip } from "@/components/ui/tooltip";
import { useToast } from "@/components/ui/toast";
import { AssetStack, bundleSummary } from "./asset-thumb";
import { SwapGlyph } from "./swap-glyph";
import { FavoriteButton } from "./favorite-button";

export function TradeCard({ trade }: { trade: TradeSummary }) {
  const { toast } = useToast();

  const share = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = `${window.location.origin}/trade/${trade.address}`;
    await navigator.clipboard.writeText(url);
    toast({ kind: "success", title: "Trade link copied" });
  };

  return (
    <motion.article
      whileHover={{ y: -3 }}
      transition={{ type: "spring", stiffness: 400, damping: 28 }}
      className="group relative"
    >
      <Link
        href={`/trade/${trade.address}`}
        className="glass block rounded-2xl p-4 transition-[border-color,box-shadow] duration-300 hover:border-accent-edge hover:shadow-card-hover"
        aria-label={`Trade: ${bundleSummary(trade.give)} for ${bundleSummary(trade.receive)}`}
      >
        {/* Creator row */}
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2">
            <TrustRing score={trade.makerReputation?.trustScore ?? 0} size={24} />
            <span className="font-mono text-[12px] text-fg-muted">
              {shortAddress(trade.maker)}
            </span>
          </span>
          <Countdown expiresAt={trade.expiresAt} />
        </div>

        {/* Assets */}
        <div className="mt-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
          <AssetStack assets={trade.give} />
          <SwapGlyph size={28} />
          <AssetStack assets={trade.receive} />
        </div>

        {/* Summaries */}
        <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2.5 text-[12px]">
          <div className="min-w-0">
            <p className="truncate font-medium text-fg">{bundleSummary(trade.give)}</p>
            <p className="mt-0.5 text-fg-subtle">
              {trade.giveValueUsd !== null ? formatUsd(trade.giveValueUsd, true) : "—"}
            </p>
          </div>
          <span aria-hidden />
          <div className="min-w-0 text-right">
            <p className="truncate font-medium text-fg">{bundleSummary(trade.receive)}</p>
            <p className="mt-0.5 text-fg-subtle">
              {trade.receiveValueUsd !== null ? formatUsd(trade.receiveValueUsd, true) : "—"}
            </p>
          </div>
        </div>

        {/* CTA — appears on hover, space reserved to avoid layout shift */}
        <div className="mt-3.5 h-9">
          <span className="flex h-9 w-full items-center justify-center rounded-xl bg-white/[0.05] text-[13px] font-medium text-fg-muted opacity-100 transition-all duration-200 group-hover:bg-accent group-hover:font-semibold group-hover:text-black">
            View Trade
          </span>
        </div>
      </Link>

      {/* Floating actions */}
      <div className="absolute right-3 top-3 z-10 flex gap-1.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
        <FavoriteButton tradeAddress={trade.address} />
        <Tooltip label="Copy link">
          <button
            onClick={share}
            aria-label="Copy trade link"
            className="flex size-8 items-center justify-center rounded-lg border border-edge bg-black/40 text-fg-subtle backdrop-blur transition-colors hover:border-edge-strong hover:text-fg"
          >
            <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path
                d="M6.5 9.5l3-3M7.5 4.5l.7-.7a2.83 2.83 0 014 4l-.7.7M8.5 11.5l-.7.7a2.83 2.83 0 01-4-4l.7-.7"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </Tooltip>
      </div>
    </motion.article>
  );
}
