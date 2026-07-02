"use client";

import { useDroppable } from "@dnd-kit/core";
import { AnimatePresence, motion } from "framer-motion";
import { formatUsd, MAX_ASSETS_PER_SIDE } from "@bazaarfi/shared";
import { cn } from "@/lib/cn";
import { AssetIcon } from "./asset-row";
import { builderValueUsd, type BuilderAsset, type BuilderSide } from "./builder-types";

function AmountEditor({
  item,
  onAmountChange,
}: {
  item: BuilderAsset;
  onAmountChange: (raw: string) => void;
}) {
  const { asset } = item;
  if (asset.kind === "nft" || asset.kind === "cnft") return null;

  const uiValue =
    item.amount === "0" ? "" : (Number(item.amount) / 10 ** asset.decimals).toString();
  const maxRaw = asset.amount !== "0" ? asset.amount : null;

  return (
    <span className="flex items-center gap-1.5">
      <input
        inputMode="decimal"
        value={uiValue}
        placeholder="0.0"
        aria-label={`Amount of ${asset.symbol ?? asset.name}`}
        onChange={(e) => {
          const v = e.target.value.replace(/[^0-9.]/g, "");
          const parsed = Number(v);
          if (!Number.isFinite(parsed)) return;
          onAmountChange(
            BigInt(Math.round(parsed * 10 ** asset.decimals)).toString()
          );
        }}
        className="h-8 w-28 rounded-lg border border-edge bg-white/[0.04] px-2.5 text-right font-mono text-[13px] tabular-nums text-fg outline-none focus:border-accent-edge"
      />
      {maxRaw && (
        <button
          type="button"
          onClick={() => onAmountChange(maxRaw)}
          className="rounded-md px-1.5 py-1 text-[11px] font-semibold uppercase text-accent-bright transition-colors hover:bg-accent-subtle"
        >
          Max
        </button>
      )}
    </span>
  );
}

export function BundleColumn({
  side,
  title,
  subtitle,
  items,
  onRemove,
  onAmountChange,
  emptyHint,
  children,
}: {
  side: BuilderSide;
  title: string;
  subtitle: string;
  items: BuilderAsset[];
  onRemove: (id: string) => void;
  onAmountChange: (id: string, raw: string) => void;
  emptyHint: string;
  children?: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `column-${side}` });
  const value = builderValueUsd(items);

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "glass flex h-full min-h-0 flex-col rounded-2xl transition-all duration-200",
        isOver && "border-accent-edge shadow-glow"
      )}
    >
      <div className="flex items-start justify-between border-b border-edge p-4">
        <div>
          <h2 className="text-[15px] font-semibold text-fg">{title}</h2>
          <p className="mt-0.5 text-[12px] text-fg-subtle">{subtitle}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-[15px] font-semibold tabular-nums text-fg">
            {value !== null ? formatUsd(value, true) : "—"}
          </p>
          <p className="text-[11px] text-fg-faint">
            {items.length}/{MAX_ASSETS_PER_SIDE} assets
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -6 }}
              transition={{ type: "spring", stiffness: 500, damping: 34 }}
              className="flex items-center gap-3 rounded-xl border border-edge bg-white/[0.03] px-3 py-2.5"
            >
              <AssetIcon asset={item.asset} size={32} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-fg">
                  {item.asset.name}
                </span>
                <span className="block text-[11px] text-fg-subtle">
                  {item.asset.kind === "sol"
                    ? "Native SOL"
                    : item.asset.kind === "spl"
                      ? item.asset.symbol ?? "Token"
                      : item.asset.collectionName ?? "NFT"}
                </span>
              </span>
              <AmountEditor item={item} onAmountChange={(raw) => onAmountChange(item.id, raw)} />
              <button
                type="button"
                onClick={() => onRemove(item.id)}
                aria-label={`Remove ${item.asset.name}`}
                className="rounded-lg p-1.5 text-fg-subtle transition-colors hover:bg-danger-subtle hover:text-danger"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
                  <path
                    d="M2.5 2.5l7 7M9.5 2.5l-7 7"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </motion.div>
          ))}
        </AnimatePresence>

        {items.length === 0 && (
          <div
            className={cn(
              "flex h-32 items-center justify-center rounded-xl border border-dashed text-center text-[13px] transition-colors",
              isOver ? "border-accent text-accent-bright" : "border-edge-strong text-fg-subtle"
            )}
          >
            {emptyHint}
          </div>
        )}

        {children}
      </div>
    </div>
  );
}
