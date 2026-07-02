"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import {
  formatAmount,
  formatUsd,
  PROTOCOL_FEE_BPS,
  relativeTime,
} from "@bazaarfi/shared";
import type { SdkAsset } from "@bazaarfi/sdk";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useBazaarFiClient } from "@/lib/wallet/use-client";
import { signAndSendStaged } from "@/lib/wallet/send";
import { explorerUrl } from "@/lib/env";
import { cn } from "@/lib/cn";
import { AssetIcon } from "./asset-row";
import { builderValueUsd, type BuilderAsset } from "./builder-types";

type Phase =
  | { name: "review" }
  | { name: "signing"; stage: number; total: number; label: string }
  | { name: "success"; tradeAddress: string; signature: string }
  | { name: "error"; message: string };

function toSdkAsset(item: BuilderAsset): SdkAsset {
  const { asset } = item;
  if (asset.kind === "sol") return { kind: "sol", amount: BigInt(item.amount) };
  if (asset.kind === "spl") {
    return { kind: "spl", mint: new PublicKey(asset.mint), amount: BigInt(item.amount) };
  }
  return { kind: "nft", mint: new PublicKey(asset.mint), amount: 1n };
}

function SideSummary({ label, items }: { label: string; items: BuilderAsset[] }) {
  const value = builderValueUsd(items);
  return (
    <div className="rounded-xl border border-edge bg-white/[0.02] p-3">
      <p className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
        {label}
        <span className="font-mono text-fg-muted">
          {value !== null ? formatUsd(value, true) : ""}
        </span>
      </p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-2.5">
            <AssetIcon asset={item.asset} size={26} />
            <span className="min-w-0 flex-1 truncate text-[13px] text-fg">
              {item.asset.name}
            </span>
            {item.asset.kind !== "nft" && item.asset.kind !== "cnft" && (
              <span className="font-mono text-[12px] tabular-nums text-fg-muted">
                {formatAmount(item.amount, item.asset.decimals, 4)}{" "}
                {item.asset.symbol ?? ""}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReviewDialog({
  open,
  onClose,
  give,
  receive,
  expiresAt,
  allowedTaker,
  counterTo,
  onPublished,
}: {
  open: boolean;
  onClose: () => void;
  give: BuilderAsset[];
  receive: BuilderAsset[];
  expiresAt: number;
  allowedTaker: string | null;
  counterTo?: string | null;
  onPublished: () => void;
}) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const client = useBazaarFiClient();
  const { toast } = useToast();
  const [phase, setPhase] = useState<Phase>({ name: "review" });

  const solLegLamports =
    [...give, ...receive]
      .filter((i) => i.asset.kind === "sol")
      .reduce((acc, i) => acc + BigInt(i.amount), 0n);
  const feeLamports = (solLegLamports * BigInt(PROTOCOL_FEE_BPS)) / 10_000n;
  const tokenAssetCount = give.filter((i) => i.asset.kind !== "sol").length;
  // Trade account rent + one vault ATA per escrowed token (recovered on settle/cancel).
  const rentEstimateLamports = 15_000_000 + tokenAssetCount * 2_040_000;

  const publish = useCallback(async () => {
    if (!wallet.publicKey) return;
    try {
      const built = await client.buildCreateTrade(wallet.publicKey, {
        give: give.map(toSdkAsset),
        receive: receive.map(toSdkAsset),
        expiresAt,
        allowedTaker: allowedTaker ? new PublicKey(allowedTaker) : null,
        counterTo: counterTo ? new PublicKey(counterTo) : null,
      });
      setPhase({
        name: "signing",
        stage: 0,
        total: built.transactions.length,
        label: built.transactions[0]?.label ?? "",
      });
      const signatures = await signAndSendStaged(
        connection,
        wallet,
        built.transactions,
        (u) => setPhase({ name: "signing", stage: u.stage, total: u.total, label: u.label })
      );
      setPhase({
        name: "success",
        tradeAddress: built.tradeAddress.toBase58(),
        signature: signatures[signatures.length - 1] ?? "",
      });
      onPublished();
      toast({
        kind: "success",
        title: "Trade published",
        body: "Your assets are escrowed on-chain and the trade is live.",
        href: explorerUrl("account", built.tradeAddress.toBase58()),
        hrefLabel: "View on Solscan",
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Transaction failed";
      setPhase({ name: "error", message });
      toast({ kind: "error", title: "Trade not published", body: message });
    }
  }, [wallet, client, connection, give, receive, expiresAt, allowedTaker, counterTo, onPublished, toast]);

  const close = () => {
    setPhase({ name: "review" });
    onClose();
  };

  return (
    <Dialog open={open} onClose={close} title="Review your trade" wide>
      <AnimatePresence mode="wait">
        {phase.name === "review" && (
          <motion.div
            key="review"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <SideSummary label="You give — escrowed on-chain" items={give} />
              <SideSummary label="You receive — required to settle" items={receive} />
            </div>

            <dl className="mt-4 space-y-2 rounded-xl border border-edge bg-white/[0.02] p-3 text-[13px]">
              <div className="flex justify-between">
                <dt className="text-fg-subtle">Expires</dt>
                <dd className="text-fg">{relativeTime(new Date(expiresAt * 1000))}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fg-subtle">Protocol fee ({PROTOCOL_FEE_BPS / 100}% of SOL legs, paid by taker)</dt>
                <dd className="font-mono tabular-nums text-fg">
                  {formatAmount(feeLamports.toString(), 9, 5)} SOL
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-fg-subtle">Refundable rent (returned on settle/cancel)</dt>
                <dd className="font-mono tabular-nums text-fg">
                  ~{formatAmount(rentEstimateLamports.toString(), 9, 3)} SOL
                </dd>
              </div>
              {allowedTaker && (
                <div className="flex justify-between">
                  <dt className="text-fg-subtle">Private trade — only acceptable by</dt>
                  <dd className="font-mono text-fg">
                    {allowedTaker.slice(0, 4)}…{allowedTaker.slice(-4)}
                  </dd>
                </div>
              )}
            </dl>

            <p className="mt-4 rounded-xl border border-accent-edge bg-accent-subtle p-3 text-[12px] leading-5 text-fg-muted">
              Your offered assets move into a vault controlled only by the
              BazaarFi program. Nobody — including BazaarFi — can touch them.
              They return to you instantly if you cancel or the trade expires.
              Settlement is atomic: the swap happens entirely or not at all.
            </p>

            <div className="mt-5 flex justify-end gap-2.5">
              <Button variant="ghost" onClick={close}>
                Back
              </Button>
              <Button onClick={publish}>Sign &amp; Publish Trade</Button>
            </div>
          </motion.div>
        )}

        {phase.name === "signing" && (
          <motion.div
            key="signing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="py-4"
          >
            <p className="text-center text-sm text-fg-muted">
              Approve the transaction batch in your wallet, then keep this open
              while each step lands on-chain.
            </p>
            <div className="mx-auto mt-6 max-w-sm space-y-3">
              {Array.from({ length: phase.total }).map((_, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-6 items-center justify-center rounded-full border text-[11px] font-semibold",
                      i < phase.stage
                        ? "border-accent bg-accent text-black"
                        : i === phase.stage
                          ? "border-accent text-accent-bright"
                          : "border-edge-strong text-fg-faint"
                    )}
                  >
                    {i < phase.stage ? "✓" : i + 1}
                  </span>
                  <span
                    className={cn(
                      "text-[13px]",
                      i <= phase.stage ? "text-fg" : "text-fg-faint"
                    )}
                  >
                    {i === phase.stage ? phase.label : `Step ${i + 1}`}
                  </span>
                  {i === phase.stage && (
                    <span
                      aria-hidden
                      className="ml-auto size-3.5 animate-spin rounded-full border-2 border-accent border-t-transparent"
                    />
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {phase.name === "success" && (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center py-6 text-center"
          >
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.1 }}
              className="flex size-16 items-center justify-center rounded-full bg-accent-subtle shadow-glow"
            >
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden>
                <motion.path
                  d="M7 14.5l5 5 9-11"
                  stroke="var(--color-accent-bright)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                />
              </svg>
            </motion.span>
            <h3 className="mt-4 text-xl font-semibold text-fg">Trade is live</h3>
            <p className="mt-1.5 max-w-sm text-sm leading-6 text-fg-muted">
              Your assets are escrowed by the program and the trade is now
              discoverable in the marketplace.
            </p>
            <div className="mt-6 flex gap-2.5">
              <Link href={`/trade/${phase.tradeAddress}`}>
                <Button>View Trade</Button>
              </Link>
              <a
                href={explorerUrl("tx", phase.signature)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="secondary">View Transaction</Button>
              </a>
            </div>
          </motion.div>
        )}

        {phase.name === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="py-4 text-center"
          >
            <p className="text-sm font-medium text-danger">Nothing was published</p>
            <p className="mx-auto mt-2 max-w-md break-words text-[13px] leading-6 text-fg-muted">
              {phase.message}
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <Button variant="ghost" onClick={close}>
                Close
              </Button>
              <Button onClick={() => setPhase({ name: "review" })}>Try Again</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Dialog>
  );
}
