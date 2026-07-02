"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useWallet } from "@solana/wallet-adapter-react";
import {
  formatUsd,
  MAX_ASSETS_PER_SIDE,
  MAX_SETTLEMENT_ASSETS,
  solanaAddress,
  shortAddress,
  type PortfolioAsset,
  type TradeAsset,
  type TradeSummary,
} from "@bazaarfi/shared";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { SwapGlyph } from "@/components/trade/swap-glyph";
import { cn } from "@/lib/cn";
import { PortfolioPanel } from "./portfolio-panel";
import { BundleColumn } from "./bundle-column";
import { ReceiveSearch } from "./receive-search";
import { ReviewDialog } from "./review-dialog";
import { AssetRow } from "./asset-row";
import { builderValueUsd, type BuilderAsset } from "./builder-types";

const EXPIRY_OPTIONS = [
  { label: "1 day", seconds: 86_400 },
  { label: "3 days", seconds: 3 * 86_400 },
  { label: "7 days", seconds: 7 * 86_400 },
  { label: "30 days", seconds: 30 * 86_400 },
] as const;

function tradeAssetToBuilder(asset: TradeAsset): BuilderAsset {
  return {
    id: asset.mint,
    amount: asset.amount,
    asset: {
      kind: asset.kind,
      mint: asset.mint,
      amount: asset.amount,
      decimals: asset.decimals,
      name: asset.name,
      symbol: asset.symbol,
      image: asset.image,
      collection: asset.collection,
      collectionName: asset.collectionName,
      verified: asset.verified,
      priceUsd: null,
      valueUsd: asset.valueUsd,
      tokenProgram: null,
      compression: null,
    },
  };
}

function toBuilderAsset(asset: PortfolioAsset, side: "give" | "receive"): BuilderAsset {
  const isNftLike = asset.kind === "nft" || asset.kind === "cnft";
  return {
    id: asset.mint,
    asset,
    // Give side defaults to full balance for tokens; receive side starts empty.
    amount: isNftLike ? "1" : side === "give" ? asset.amount : "0",
  };
}

export function CreateTradeBuilder() {
  const { connected } = useWallet();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const counterTo = searchParams.get("counter");
  const [give, setGive] = useState<BuilderAsset[]>([]);
  const [receive, setReceive] = useState<BuilderAsset[]>([]);
  const [expirySeconds, setExpirySeconds] = useState<number>(7 * 86_400);
  const [privateTaker, setPrivateTaker] = useState("");
  const [counterLoaded, setCounterLoaded] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [dragged, setDragged] = useState<PortfolioAsset | null>(null);

  // Countering an existing trade: request their offered bundle, restrict
  // acceptance to the original maker, and link the trades on-chain.
  useEffect(() => {
    if (!counterTo || counterLoaded) return;
    let cancelled = false;
    (async () => {
      const res = await fetch(`/api/trades/${counterTo}`);
      if (!res.ok || cancelled) return;
      const json = (await res.json()) as { trade: TradeSummary };
      if (cancelled || !json.trade) return;
      setReceive(json.trade.give.map(tradeAssetToBuilder));
      setPrivateTaker(json.trade.maker);
      setCounterLoaded(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [counterTo, counterLoaded]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const addTo = useCallback(
    (side: "give" | "receive") => (asset: PortfolioAsset) => {
      const [list, setList] =
        side === "give"
          ? ([give, setGive] as const)
          : ([receive, setReceive] as const);
      if (list.some((i) => i.asset.mint === asset.mint)) return;
      if (list.length >= MAX_ASSETS_PER_SIDE) {
        toast({
          kind: "warning",
          title: `Bundle limit reached`,
          body: `A trade side holds at most ${MAX_ASSETS_PER_SIDE} assets.`,
        });
        return;
      }
      if (asset.kind === "cnft") return;
      setList([...list, toBuilderAsset(asset, side)]);
    },
    [give, receive, toast]
  );

  const onDragStart = (e: DragStartEvent) => {
    setDragged((e.active.data.current?.asset as PortfolioAsset) ?? null);
  };

  const onDragEnd = (e: DragEndEvent) => {
    setDragged(null);
    if (e.over?.id === "column-give" && e.active.data.current?.asset) {
      addTo("give")(e.active.data.current.asset as PortfolioAsset);
    }
  };

  const giveMints = useMemo(() => new Set(give.map((i) => i.asset.mint)), [give]);
  const receiveMints = useMemo(() => new Set(receive.map((i) => i.asset.mint)), [receive]);

  const giveValue = builderValueUsd(give);
  const receiveValue = builderValueUsd(receive);
  const imbalanced =
    giveValue !== null &&
    receiveValue !== null &&
    giveValue > 0 &&
    (receiveValue < giveValue * 0.5 || receiveValue > giveValue * 2);

  const settlementTooLarge =
    give.filter((i) => i.asset.kind !== "sol").length +
      receive.filter((i) => i.asset.kind !== "sol").length >
    MAX_SETTLEMENT_ASSETS;

  const zeroAmount = [...give, ...receive].find((i) => BigInt(i.amount) === 0n);
  const overBalance = give.find(
    (i) =>
      i.asset.kind !== "nft" &&
      i.asset.amount !== "0" &&
      BigInt(i.amount) > BigInt(i.asset.amount)
  );
  const privateTakerInvalid =
    privateTaker.trim() !== "" && !solanaAddress.safeParse(privateTaker.trim()).success;

  const blocker = !connected
    ? "Connect your wallet to create a trade"
    : give.length === 0
      ? "Add at least one asset to your offer"
      : receive.length === 0
        ? "Add at least one asset you want in return"
        : zeroAmount
          ? `Set an amount for ${zeroAmount.asset.symbol ?? zeroAmount.asset.name}`
          : overBalance
            ? `You don't hold that much ${overBalance.asset.symbol ?? overBalance.asset.name}`
            : settlementTooLarge
              ? `Keep the combined bundle at ${MAX_SETTLEMENT_ASSETS} token assets or fewer so settlement fits one atomic transaction`
              : privateTakerInvalid
                ? "The private-taker address is not a valid Solana address"
                : null;

  return (
    <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd}>
      <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-6">
          <h1 className="text-3xl font-semibold tracking-tight text-fg">
            {counterTo ? "Counter Offer" : "Create Trade"}
          </h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            {counterTo ? (
              <>
                Propose different terms for{" "}
                <Link
                  href={`/trade/${counterTo}`}
                  className="font-mono text-accent-bright hover:underline"
                >
                  {shortAddress(counterTo)}
                </Link>
                {" — "}their offered bundle is prefilled as what you&apos;ll
                receive, and only the original maker can accept.
              </>
            ) : (
              <>
                Offer any bundle of assets, request any bundle in return. The
                swap settles atomically on-chain — or not at all.
              </>
            )}
          </p>
        </header>

        <div className="grid min-h-[560px] gap-4 lg:grid-cols-[340px_1fr_1fr]">
          <PortfolioPanel onAdd={addTo("give")} usedMints={giveMints} />

          <div className="relative">
            <BundleColumn
              side="give"
              title="You give"
              subtitle="Escrowed by the program until settled or cancelled"
              items={give}
              onRemove={(id) => setGive(give.filter((i) => i.id !== id))}
              onAmountChange={(id, raw) =>
                setGive(give.map((i) => (i.id === id ? { ...i, amount: raw } : i)))
              }
              emptyHint="Drag assets here, or click them in your portfolio"
            />
            <span className="absolute -right-[26px] top-1/2 z-10 hidden -translate-y-1/2 lg:block">
              <SwapGlyph size={36} animated />
            </span>
          </div>

          <BundleColumn
            side="receive"
            title="You receive"
            subtitle="What the taker must pay to settle the trade"
            items={receive}
            onRemove={(id) => setReceive(receive.filter((i) => i.id !== id))}
            onAmountChange={(id, raw) =>
              setReceive(receive.map((i) => (i.id === id ? { ...i, amount: raw } : i)))
            }
            emptyHint="Search below for the assets you want"
          >
            <ReceiveSearch onAdd={addTo("receive")} usedMints={receiveMints} />
          </BundleColumn>
        </div>

        {/* Settings + publish bar */}
        <div className="glass mt-4 flex flex-col gap-4 rounded-2xl p-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2">
            <span className="text-[13px] text-fg-subtle">Expires in</span>
            {EXPIRY_OPTIONS.map((opt) => (
              <button
                key={opt.seconds}
                type="button"
                onClick={() => setExpirySeconds(opt.seconds)}
                className={cn(
                  "rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                  expirySeconds === opt.seconds
                    ? "border-accent-edge bg-accent-subtle text-accent-bright"
                    : "border-edge text-fg-subtle hover:text-fg-muted"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-1 items-center gap-2">
            <span className="text-[13px] text-fg-subtle">Private to</span>
            <input
              value={privateTaker}
              onChange={(e) => setPrivateTaker(e.target.value)}
              placeholder="Optional wallet address"
              aria-label="Restrict trade to a specific wallet (optional)"
              className={cn(
                "h-9 w-full max-w-xs rounded-lg border bg-white/[0.03] px-3 font-mono text-[12px] text-fg outline-none transition-colors placeholder:font-sans placeholder:text-fg-faint",
                privateTakerInvalid ? "border-danger/40" : "border-edge focus:border-accent-edge"
              )}
            />
          </div>

          <div className="flex items-center gap-4">
            {imbalanced && (
              <span className="flex items-center gap-1.5 text-[12px] text-warning">
                <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden>
                  <path d="M7 1.5L13 12H1L7 1.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
                  <path d="M7 6v2.5M7 10.4v.1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
                Sides differ {giveValue !== null ? formatUsd(giveValue, true) : ""} vs{" "}
                {receiveValue !== null ? formatUsd(receiveValue, true) : ""}
              </span>
            )}
            <Button
              size="lg"
              disabled={!!blocker}
              onClick={() => setReviewOpen(true)}
              title={blocker ?? undefined}
            >
              Review Trade
            </Button>
          </div>
        </div>
        {blocker && connected && (give.length > 0 || receive.length > 0) && (
          <p className="mt-2 text-right text-[12px] text-fg-subtle">{blocker}</p>
        )}
      </div>

      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="w-80 rotate-2 opacity-95 shadow-dialog">
            <div className="glass rounded-xl">
              <AssetRow asset={dragged} />
            </div>
          </div>
        )}
      </DragOverlay>

      <ReviewDialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        give={give}
        receive={receive}
        expiresAt={Math.floor(Date.now() / 1000) + expirySeconds}
        allowedTaker={privateTaker.trim() || null}
        counterTo={counterTo}
        onPublished={() => {
          setGive([]);
          setReceive([]);
          setPrivateTaker("");
        }}
      />
    </DndContext>
  );
}
