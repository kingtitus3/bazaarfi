import { eq, sql } from "drizzle-orm";
import { PublicKey } from "@solana/web3.js";
import { db, schema } from "@bazaarfi/db";
import type { BazaarFiClient } from "@bazaarfi/sdk";
import { shortAddress } from "@bazaarfi/shared";
import { enrichAssets, sideValueUsd, type RawAsset } from "../enrich/assets";
import { broadcast } from "../ws/server";

const { trades, tradeAssets, wallets, tokens, collections, activities, notifications } =
  schema;

function toRaw(assets: Array<{ kind: string; mint?: PublicKey; amount: bigint }>): RawAsset[] {
  return assets.map((a) => ({
    kind: a.kind as RawAsset["kind"],
    mint: a.mint?.toBase58() ?? null,
    amount: a.amount,
  }));
}

async function ensureWallet(address: string, seenAt: Date): Promise<void> {
  await db
    .insert(wallets)
    .values({ address, firstSeenAt: seenAt })
    .onConflictDoNothing();
}

async function upsertTokenAndCollectionCaches(
  enriched: Awaited<ReturnType<typeof enrichAssets>>
): Promise<void> {
  for (const asset of enriched) {
    if (asset.kind === "spl") {
      await db
        .insert(tokens)
        .values({
          mint: asset.mint,
          symbol: asset.symbol,
          name: asset.name,
          decimals: asset.decimals,
          logo: asset.image,
          priceUsd: asset.priceUsd,
          priceUpdatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: tokens.mint,
          set: { priceUsd: asset.priceUsd, priceUpdatedAt: new Date() },
        });
    }
    if (asset.kind === "nft" && asset.collection) {
      await db
        .insert(collections)
        .values({
          id: asset.collection,
          name: asset.collectionName ?? asset.name.replace(/#\d+$/, "").trim(),
          image: asset.image,
          verified: asset.verified,
          tradeCount: 1,
        })
        .onConflictDoUpdate({
          target: collections.id,
          set: {
            tradeCount: sql`${collections.tradeCount} + 1`,
            updatedAt: new Date(),
          },
        });
    }
  }
}

async function recordActivity(entry: {
  kind: (typeof schema.activityKindEnum.enumValues)[number];
  tradeAddress: string;
  actor: string;
  counterparty?: string | null;
  valueUsd?: number | null;
  signature?: string | null;
  at: Date;
}): Promise<void> {
  await db
    .insert(activities)
    .values({
      kind: entry.kind,
      tradeAddress: entry.tradeAddress,
      actor: entry.actor,
      counterparty: entry.counterparty ?? null,
      valueUsd: entry.valueUsd ?? null,
      signature: entry.signature ?? null,
      createdAt: entry.at,
    })
    .onConflictDoNothing();
}

async function notify(entry: {
  wallet: string;
  kind: (typeof schema.notificationKindEnum.enumValues)[number];
  title: string;
  body: string;
  tradeAddress?: string;
}): Promise<void> {
  const [row] = await db
    .insert(notifications)
    .values({
      wallet: entry.wallet,
      kind: entry.kind,
      title: entry.title,
      body: entry.body,
      tradeAddress: entry.tradeAddress ?? null,
    })
    .returning();
  if (row) {
    broadcast("notification", {
      id: String(row.id),
      wallet: row.wallet,
      kind: row.kind,
      title: row.title,
      body: row.body,
      tradeAddress: row.tradeAddress,
      read: false,
      createdAt: row.createdAt.toISOString(),
    });
  }
}

export interface ChainEvent {
  name: string;
  data: Record<string, any>;
  signature: string;
  slot: number;
  blockTime: number | null;
}

export async function applyEvent(client: BazaarFiClient, event: ChainEvent): Promise<void> {
  const at = event.blockTime ? new Date(event.blockTime * 1000) : new Date();

  switch (event.name) {
    case "tradeCreated": {
      const tradeAddress = (event.data.trade as PublicKey).toBase58();
      const maker = (event.data.maker as PublicKey).toBase58();
      const onChain = await client.fetchTrade(new PublicKey(tradeAddress));
      if (!onChain) return;

      const [giveEnriched, receiveEnriched] = await Promise.all([
        enrichAssets(toRaw(onChain.give)),
        enrichAssets(toRaw(onChain.receive)),
      ]);

      await ensureWallet(maker, at);
      const [makerWallet] = await db
        .select()
        .from(wallets)
        .where(eq(wallets.address, maker))
        .limit(1);

      await db
        .insert(trades)
        .values({
          address: tradeAddress,
          maker,
          allowedTaker: onChain.allowedTaker?.toBase58() ?? null,
          counterTo: onChain.counterTo?.toBase58() ?? null,
          seed: onChain.seed,
          status: "initialized",
          giveValueUsd: sideValueUsd(giveEnriched),
          receiveValueUsd: sideValueUsd(receiveEnriched),
          expiresAt: new Date(onChain.expiresAt * 1000),
          createdAt: at,
          createSignature: event.signature,
          makerTrustScore: makerWallet?.trustScore ?? 0,
          lastSlot: BigInt(event.slot),
        })
        .onConflictDoNothing();

      const rows = [
        ...giveEnriched.map((a) => ({ side: "give" as const, a })),
        ...receiveEnriched.map((a) => ({ side: "receive" as const, a })),
      ];
      for (const { side, a } of rows) {
        await db
          .insert(tradeAssets)
          .values({
            tradeAddress,
            side,
            kind: a.kind,
            mint: a.mint,
            amount: a.amount,
            decimals: a.decimals,
            name: a.name,
            symbol: a.symbol,
            image: a.image,
            collection: a.collection,
            collectionName: a.collectionName,
            verified: a.verified,
            valueUsd: a.valueUsd,
          })
          .onConflictDoNothing();
      }
      await upsertTokenAndCollectionCaches([...giveEnriched, ...receiveEnriched]);

      await recordActivity({
        kind: "trade_created",
        tradeAddress,
        actor: maker,
        valueUsd: sideValueUsd(giveEnriched),
        signature: event.signature,
        at,
      });

      // Counter offers point at the original trade; tell its maker.
      if (onChain.counterTo && onChain.allowedTaker) {
        const target = onChain.allowedTaker.toBase58();
        await recordActivity({
          kind: "counter_offer",
          tradeAddress,
          actor: maker,
          counterparty: target,
          signature: event.signature,
          at,
        });
        await notify({
          wallet: target,
          kind: "counter_offer",
          title: "Counter offer received",
          body: `${shortAddress(maker)} sent you a counter offer.`,
          tradeAddress,
        });
        broadcast("offer.countered", { tradeAddress, counterTo: onChain.counterTo.toBase58() });
      }
      break;
    }

    case "tradeActivated": {
      const tradeAddress = (event.data.trade as PublicKey).toBase58();
      const maker = (event.data.maker as PublicKey).toBase58();
      await db
        .update(trades)
        .set({ status: "active", activatedAt: at, lastSlot: BigInt(event.slot) })
        .where(eq(trades.address, tradeAddress));
      await recordActivity({
        kind: "trade_activated",
        tradeAddress,
        actor: maker,
        signature: event.signature,
        at,
      });
      broadcast("trade.activated", { tradeAddress });
      break;
    }

    case "tradeAccepted": {
      const tradeAddress = (event.data.trade as PublicKey).toBase58();
      const maker = (event.data.maker as PublicKey).toBase58();
      const taker = (event.data.taker as PublicKey).toBase58();
      await ensureWallet(taker, at);
      await db
        .update(trades)
        .set({
          status: "completed",
          taker,
          settledAt: at,
          settleSignature: event.signature,
          lastSlot: BigInt(event.slot),
        })
        .where(eq(trades.address, tradeAddress));

      const [row] = await db
        .select()
        .from(trades)
        .where(eq(trades.address, tradeAddress))
        .limit(1);
      const volume = (row?.giveValueUsd ?? 0) + (row?.receiveValueUsd ?? 0);

      await recordActivity({
        kind: "trade_accepted",
        tradeAddress,
        actor: taker,
        counterparty: maker,
        valueUsd: volume > 0 ? volume : null,
        signature: event.signature,
        at,
      });
      await notify({
        wallet: maker,
        kind: "trade_accepted",
        title: "Trade completed",
        body: `${shortAddress(taker)} accepted your trade. Assets are in your wallet.`,
        tradeAddress,
      });
      broadcast("trade.accepted", { tradeAddress, maker, taker });
      break;
    }

    case "tradeCancelled": {
      const tradeAddress = (event.data.trade as PublicKey).toBase58();
      const maker = (event.data.maker as PublicKey).toBase58();
      await db
        .update(trades)
        .set({ status: "cancelled", lastSlot: BigInt(event.slot) })
        .where(eq(trades.address, tradeAddress));
      await recordActivity({
        kind: "trade_cancelled",
        tradeAddress,
        actor: maker,
        signature: event.signature,
        at,
      });
      broadcast("trade.cancelled", { tradeAddress });
      break;
    }

    case "tradeExpiredEvent": {
      const tradeAddress = (event.data.trade as PublicKey).toBase58();
      const maker = (event.data.maker as PublicKey).toBase58();
      await db
        .update(trades)
        .set({ status: "expired", lastSlot: BigInt(event.slot) })
        .where(eq(trades.address, tradeAddress));
      await recordActivity({
        kind: "trade_expired",
        tradeAddress,
        actor: maker,
        signature: event.signature,
        at,
      });
      await notify({
        wallet: maker,
        kind: "trade_expired",
        title: "Trade expired",
        body: "Your trade expired. Reclaim any escrowed assets from the trade page.",
        tradeAddress,
      });
      broadcast("trade.expired", { tradeAddress });
      break;
    }

    default:
      // assetDeposited and future events need no DB projection yet.
      break;
  }
}
