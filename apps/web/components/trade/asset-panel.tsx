"use client";

import { formatAmount, formatUsd, type TradeAsset } from "@bazaarfi/shared";
import { cn } from "@/lib/cn";
import { VerifiedMark } from "@/components/ui/verified-mark";
import { AssetThumb } from "./asset-thumb";

/** Full asset listing for one side of a trade on the details page. */
export function AssetPanel({
  title,
  assets,
  valueUsd,
  highlight,
}: {
  title: string;
  assets: TradeAsset[];
  valueUsd: number | null;
  highlight?: boolean;
}) {
  return (
    <section
      className={cn(
        "glass flex-1 rounded-2xl p-5",
        highlight && "border-accent-edge"
      )}
      aria-label={title}
    >
      <header className="flex items-baseline justify-between">
        <h2 className="text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
          {title}
        </h2>
        <p className="font-mono text-[15px] font-semibold tabular-nums text-fg">
          {valueUsd !== null ? formatUsd(valueUsd, true) : "—"}
        </p>
      </header>

      <ul className="mt-4 space-y-3">
        {assets.map((asset, i) => (
          <li key={`${asset.mint}-${i}`} className="flex items-center gap-3.5">
            <div className="w-16 shrink-0">
              <AssetThumb asset={asset} size="sm" className="size-16" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[15px] font-medium text-fg">
                <span className="truncate">{asset.name}</span>
                {asset.verified && <VerifiedMark size={13} />}
              </p>
              <p className="mt-0.5 text-[13px] text-fg-subtle">
                {asset.kind === "sol"
                  ? "Native SOL"
                  : asset.kind === "spl"
                    ? asset.symbol ?? "Token"
                    : asset.collectionName ?? (asset.kind === "cnft" ? "Compressed NFT" : "NFT")}
              </p>
            </div>
            <div className="text-right">
              {(asset.kind === "sol" || asset.kind === "spl") && (
                <p className="font-mono text-[15px] font-semibold tabular-nums text-fg">
                  {formatAmount(asset.amount, asset.decimals, 4)}{" "}
                  <span className="text-[12px] font-normal text-fg-subtle">
                    {asset.kind === "sol" ? "SOL" : asset.symbol ?? ""}
                  </span>
                </p>
              )}
              {asset.valueUsd !== null && (
                <p className="mt-0.5 font-mono text-[12px] tabular-nums text-fg-subtle">
                  {formatUsd(asset.valueUsd, true)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
