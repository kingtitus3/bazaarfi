"use client";

import Image from "next/image";
import { formatAmount, formatUsd, type PortfolioAsset } from "@bazaarfi/shared";
import { cn } from "@/lib/cn";
import { VerifiedMark } from "@/components/ui/verified-mark";
import { Tooltip } from "@/components/ui/tooltip";

export function AssetIcon({
  asset,
  size = 36,
}: {
  asset: PortfolioAsset;
  size?: number;
}) {
  if (asset.kind === "sol") {
    return (
      <span
        className="flex shrink-0 items-center justify-center rounded-lg bg-accent-subtle font-mono text-[11px] font-bold text-accent-bright"
        style={{ width: size, height: size }}
      >
        SOL
      </span>
    );
  }
  if (asset.image) {
    return (
      <span
        className="relative shrink-0 overflow-hidden rounded-lg bg-surface"
        style={{ width: size, height: size }}
      >
        <Image src={asset.image} alt="" fill sizes={`${size}px`} className="object-cover" />
      </span>
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-lg bg-white/[0.06] font-mono text-[10px] uppercase text-fg-subtle"
      style={{ width: size, height: size }}
    >
      {(asset.symbol ?? asset.name).slice(0, 3)}
    </span>
  );
}

/** Compact selectable row used in the portfolio panel and search results. */
export function AssetRow({
  asset,
  onSelect,
  disabled,
  disabledReason,
  selected,
}: {
  asset: PortfolioAsset;
  onSelect?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  selected?: boolean;
}) {
  const balance =
    asset.kind === "nft" || asset.kind === "cnft"
      ? null
      : formatAmount(asset.amount, asset.decimals, 4);

  const row = (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className={cn(
        "flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all duration-150",
        selected
          ? "border-accent-edge bg-accent-subtle"
          : "border-transparent hover:border-edge hover:bg-white/[0.04]",
        disabled && "cursor-not-allowed opacity-40"
      )}
    >
      <AssetIcon asset={asset} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] font-medium text-fg">
          <span className="truncate">{asset.name}</span>
          {asset.verified && <VerifiedMark size={12} />}
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-fg-subtle">
          {balance !== null
            ? `${balance} ${asset.symbol ?? ""}`
            : asset.collectionName ?? (asset.kind === "cnft" ? "Compressed NFT" : "NFT")}
        </span>
      </span>
      {asset.valueUsd !== null && (
        <span className="shrink-0 font-mono text-[12px] tabular-nums text-fg-muted">
          {formatUsd(asset.valueUsd, true)}
        </span>
      )}
    </button>
  );

  if (disabled && disabledReason) {
    return (
      <Tooltip label={disabledReason} className="w-full">
        {row}
      </Tooltip>
    );
  }
  return row;
}
