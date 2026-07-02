"use client";

import Image from "next/image";
import { formatAmount, type TradeAsset } from "@bazaarfi/shared";
import { cn } from "@/lib/cn";
import { VerifiedMark } from "@/components/ui/verified-mark";

function SolGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M5.6 15.9h11.3c.2 0 .4.1.5.2l-2.4 2.5c-.1.1-.3.2-.5.2H3.2c-.2 0-.4-.1-.5-.2l2.4-2.5c.1-.1.3-.2.5-.2z" fill="#34d399" />
      <path d="M5.6 5.2h11.3c.2 0 .4.1.5.2L15 7.9c-.1.1-.3.2-.5.2H3.2c-.2 0-.4-.1-.5-.2l2.4-2.5c.1-.1.3-.2.5-.2z" fill="#34d399" opacity="0.85" />
      <path d="M18.4 10.5H7.1c-.2 0-.4.1-.5.2L4.2 13.2c-.1.1.1.2.3.2h11.3c.2 0 .4-.1.5-.2l2.4-2.5c.1-.1-.1-.2-.3-.2z" fill="#34d399" opacity="0.65" />
    </svg>
  );
}

/** Square asset thumbnail with amount/verified overlays. */
export function AssetThumb({
  asset,
  size = "md",
  className,
}: {
  asset: TradeAsset;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const isSol = asset.kind === "sol";
  const showAmount = asset.kind === "sol" || asset.kind === "spl";

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-xl border border-edge bg-surface",
        size === "sm" && "size-12",
        size === "md" && "aspect-square w-full",
        size === "lg" && "aspect-square w-full",
        className
      )}
    >
      {isSol ? (
        <div className="flex h-full w-full items-center justify-center bg-accent-subtle">
          <SolGlyph className={size === "sm" ? "size-6" : "size-10"} />
        </div>
      ) : asset.image ? (
        <Image
          src={asset.image}
          alt={asset.name}
          fill
          sizes={size === "sm" ? "48px" : "(max-width: 768px) 40vw, 200px"}
          className="object-cover"
          unoptimized={asset.image.endsWith(".gif")}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-white/[0.04] font-mono text-[11px] uppercase text-fg-subtle">
          {asset.symbol ?? asset.name.slice(0, 3)}
        </div>
      )}

      {asset.verified && size !== "sm" && (
        <span className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-0.5 backdrop-blur">
          <VerifiedMark size={12} />
        </span>
      )}

      {showAmount && size !== "sm" && (
        <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-[11px] font-medium text-fg backdrop-blur">
          {formatAmount(asset.amount, asset.decimals, 2)} {isSol ? "SOL" : asset.symbol ?? ""}
        </span>
      )}
    </div>
  );
}

/** Stack of up to 4 thumbnails representing one side of a bundle. */
export function AssetStack({
  assets,
  className,
}: {
  assets: TradeAsset[];
  className?: string;
}) {
  const shown = assets.slice(0, 4);
  const extra = assets.length - shown.length;
  const first = shown[0];

  if (!first) {
    return (
      <div
        className={cn(
          "flex aspect-square w-full items-center justify-center rounded-xl border border-dashed border-edge-strong text-[12px] text-fg-subtle",
          className
        )}
      >
        Empty
      </div>
    );
  }

  if (shown.length === 1) {
    return <AssetThumb asset={first} className={className} />;
  }

  return (
    <div className={cn("grid aspect-square w-full grid-cols-2 gap-1", className)}>
      {shown.map((asset, i) => (
        <div key={`${asset.mint}-${i}`} className="relative">
          <AssetThumb asset={asset} size="sm" className="size-full" />
          {i === 3 && extra > 0 && (
            <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/70 text-[13px] font-semibold text-fg backdrop-blur-sm">
              +{extra}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** One-line text summary of a bundle side: "Mad Lad #1234 + 2 more". */
export function bundleSummary(assets: TradeAsset[]): string {
  const first = assets[0];
  if (!first) return "Nothing";
  const label =
    first.kind === "sol"
      ? `${formatAmount(first.amount, 9, 2)} SOL`
      : first.kind === "spl"
        ? `${formatAmount(first.amount, first.decimals, 2)} ${first.symbol ?? first.name}`
        : first.name;
  return assets.length > 1 ? `${label} + ${assets.length - 1} more` : label;
}
