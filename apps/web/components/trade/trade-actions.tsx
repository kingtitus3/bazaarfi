"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { useQueryClient } from "@tanstack/react-query";
import {
  formatAmount,
  PROTOCOL_FEE_BPS,
  shortAddress,
  type TradeSummary,
} from "@bazaarfi/shared";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useBazaarFiClient } from "@/lib/wallet/use-client";
import { signAndSendStaged, signAndSendVersioned } from "@/lib/wallet/send";
import { explorerUrl } from "@/lib/env";
import { FavoriteButton } from "./favorite-button";

type AcceptPhase =
  | { name: "confirm" }
  | { name: "working"; label: string }
  | { name: "done"; signature: string };

function AssetLine({ asset, direction }: { asset: TradeSummary["give"][number]; direction: "in" | "out" }) {
  return (
    <li className="flex items-center justify-between gap-3 text-[13px]">
      <span className="flex items-center gap-2 text-fg">
        <span
          aria-hidden
          className={direction === "in" ? "text-accent-bright" : "text-danger"}
        >
          {direction === "in" ? "↓" : "↑"}
        </span>
        <span className="truncate">{asset.name}</span>
      </span>
      <span className="shrink-0 font-mono tabular-nums text-fg-muted">
        {asset.kind === "sol" || asset.kind === "spl"
          ? `${formatAmount(asset.amount, asset.decimals, 4)} ${asset.kind === "sol" ? "SOL" : asset.symbol ?? ""}`
          : "1"}
      </span>
    </li>
  );
}

export function TradeActions({ trade }: { trade: TradeSummary }) {
  const wallet = useWallet();
  const { connection } = useConnection();
  const client = useBazaarFiClient();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [acceptOpen, setAcceptOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [phase, setPhase] = useState<AcceptPhase>({ name: "confirm" });
  const [busy, setBusy] = useState(false);

  const me = wallet.publicKey?.toBase58();
  const isMaker = me === trade.maker;
  const isAllowedTaker = !trade.allowedTaker || trade.allowedTaker === me;
  const isActive = trade.status === "active";

  const feeLamports =
    ([...trade.give, ...trade.receive]
      .filter((a) => a.kind === "sol")
      .reduce((acc, a) => acc + BigInt(a.amount), 0n) *
      BigInt(PROTOCOL_FEE_BPS)) /
    10_000n;

  const refresh = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["trade", trade.address] });
    queryClient.invalidateQueries({ queryKey: ["trades"] });
  }, [queryClient, trade.address]);

  const accept = useCallback(async () => {
    if (!wallet.publicKey) return;
    try {
      setPhase({ name: "working", label: "Building settlement…" });
      const built = await client.buildAcceptTrade(
        new PublicKey(trade.address),
        wallet.publicKey
      );
      if (built.setup.length > 0) {
        setPhase({ name: "working", label: "Preparing lookup table…" });
        await signAndSendStaged(connection, wallet, built.setup, (u) =>
          setPhase({ name: "working", label: u.label })
        );
        // The lookup table must be active for one slot before use.
        await new Promise((r) => setTimeout(r, 1_500));
      }
      setPhase({ name: "working", label: "Settling atomically…" });
      const { blockhash } = await connection.getLatestBlockhash("confirmed");
      const settleTx = await built.buildSettle(blockhash);
      const signature = await signAndSendVersioned(connection, wallet, settleTx);
      setPhase({ name: "done", signature });
      refresh();
      toast({
        kind: "success",
        title: "Trade settled",
        body: "The swap executed atomically. Assets are in your wallet.",
        href: explorerUrl("tx", signature),
      });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Settlement failed";
      setPhase({ name: "confirm" });
      toast({ kind: "error", title: "Nothing was exchanged", body: message });
    }
  }, [wallet, client, connection, trade.address, refresh, toast]);

  const cancel = useCallback(async () => {
    if (!wallet.publicKey) return;
    setBusy(true);
    try {
      const tx = await client.buildCancelTrade(
        new PublicKey(trade.address),
        wallet.publicKey
      );
      await signAndSendStaged(connection, wallet, [{ label: "Cancel & reclaim", tx }], () => {});
      setCancelOpen(false);
      refresh();
      toast({
        kind: "success",
        title: "Trade cancelled",
        body: "All escrowed assets and rent are back in your wallet.",
      });
    } catch (e) {
      toast({
        kind: "error",
        title: "Cancel failed",
        body: e instanceof Error ? e.message : "Transaction failed",
      });
    } finally {
      setBusy(false);
    }
  }, [wallet, client, connection, trade.address, refresh, toast]);

  const share = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/trade/${trade.address}`);
    toast({ kind: "success", title: "Trade link copied" });
  };

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {isActive && !isMaker && (
        <Button
          size="lg"
          disabled={!wallet.connected || !isAllowedTaker}
          onClick={() => {
            setPhase({ name: "confirm" });
            setAcceptOpen(true);
          }}
          title={
            !wallet.connected
              ? "Connect your wallet"
              : !isAllowedTaker
                ? `Private trade for ${shortAddress(trade.allowedTaker!)}`
                : undefined
          }
        >
          Accept Trade
        </Button>
      )}
      {isActive && !isMaker && wallet.connected && (
        <Link href={`/create?counter=${trade.address}`}>
          <Button size="lg" variant="secondary">
            Counter Offer
          </Button>
        </Link>
      )}
      {isMaker && (trade.status === "active" || trade.status === "initialized") && (
        <Button size="lg" variant="danger" onClick={() => setCancelOpen(true)}>
          Cancel Trade
        </Button>
      )}
      {isMaker && (trade.status === "cancelled" || trade.status === "expired") && (
        <Button size="lg" variant="secondary" onClick={cancel} loading={busy}>
          Reclaim Assets
        </Button>
      )}
      <FavoriteButton tradeAddress={trade.address} className="size-12 rounded-xl" />
      <Button size="lg" variant="ghost" onClick={share}>
        Share
      </Button>

      {/* ---- Accept confirmation ---- */}
      <Dialog
        open={acceptOpen}
        onClose={() => phase.name !== "working" && setAcceptOpen(false)}
        title="Confirm atomic swap"
      >
        {phase.name === "confirm" && (
          <>
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
                  Leaves your wallet
                </p>
                <ul className="mt-2 space-y-1.5">
                  {trade.receive.map((a, i) => (
                    <AssetLine key={i} asset={a} direction="out" />
                  ))}
                  {feeLamports > 0n && (
                    <li className="flex items-center justify-between text-[13px]">
                      <span className="flex items-center gap-2 text-fg-subtle">
                        <span aria-hidden className="text-danger">↑</span> Protocol fee
                      </span>
                      <span className="font-mono tabular-nums text-fg-subtle">
                        {formatAmount(feeLamports.toString(), 9, 5)} SOL
                      </span>
                    </li>
                  )}
                </ul>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
                  Enters your wallet
                </p>
                <ul className="mt-2 space-y-1.5">
                  {trade.give.map((a, i) => (
                    <AssetLine key={i} asset={a} direction="in" />
                  ))}
                </ul>
              </div>
            </div>
            <p className="mt-4 rounded-xl border border-accent-edge bg-accent-subtle p-3 text-[12px] leading-5 text-fg-muted">
              This is one atomic transaction verified by the BazaarFi program.
              If any single check fails, the entire swap reverts and nothing
              leaves your wallet.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <Button variant="ghost" onClick={() => setAcceptOpen(false)}>
                Cancel
              </Button>
              <Button onClick={accept}>Sign &amp; Swap</Button>
            </div>
          </>
        )}
        {phase.name === "working" && (
          <div className="flex flex-col items-center py-8">
            <span
              aria-hidden
              className="size-8 animate-spin rounded-full border-2 border-accent border-t-transparent"
            />
            <p className="mt-4 text-sm text-fg-muted">{phase.label}</p>
          </div>
        )}
        {phase.name === "done" && (
          <div className="flex flex-col items-center py-6 text-center">
            <span className="flex size-14 items-center justify-center rounded-full bg-accent-subtle shadow-glow">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M6 12.5l4 4 8-9"
                  stroke="var(--color-accent-bright)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <h3 className="mt-3 text-lg font-semibold text-fg">Swap complete</h3>
            <p className="mt-1 text-[13px] text-fg-muted">
              Both bundles moved in a single transaction.
            </p>
            <div className="mt-5 flex gap-2.5">
              <a
                href={explorerUrl("tx", phase.signature)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button variant="secondary">View Transaction</Button>
              </a>
              <Button onClick={() => setAcceptOpen(false)}>Done</Button>
            </div>
          </div>
        )}
      </Dialog>

      {/* ---- Cancel confirmation ---- */}
      <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this trade?">
        <p className="text-sm leading-6 text-fg-muted">
          Your escrowed assets and all rent return to your wallet in one
          transaction. The trade closes permanently and can no longer be
          accepted.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="ghost" onClick={() => setCancelOpen(false)}>
            Keep it open
          </Button>
          <Button variant="danger" onClick={cancel} loading={busy}>
            Cancel &amp; Reclaim
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
