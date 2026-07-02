import {
  and,
  asc,
  desc,
  eq,
  gt,
  ilike,
  inArray,
  lt,
  or,
  sql as dsql,
} from "drizzle-orm";
import type {
  ActivityItem,
  Badge,
  ExploreQuery,
  Paginated,
  ProtocolStats,
  TradeAsset,
  TradeSummary,
  WalletReputation,
} from "@bazaarfi/shared";
import { db, schema } from "./client";

const { trades, tradeAssets, wallets, activities, collections, tokens, protocolStats } =
  schema;

type TradeRow = typeof trades.$inferSelect;
type AssetRow = typeof tradeAssets.$inferSelect;
type WalletRow = typeof wallets.$inferSelect;

function toTradeAsset(row: AssetRow): TradeAsset {
  return {
    kind: row.kind,
    mint: row.mint,
    amount: row.amount,
    decimals: row.decimals,
    name: row.name,
    symbol: row.symbol,
    image: row.image,
    collection: row.collection,
    collectionName: row.collectionName,
    verified: row.verified,
    valueUsd: row.valueUsd,
  };
}

export function toReputation(row: WalletRow): WalletReputation {
  const ageDays = row.firstSeenAt
    ? Math.floor((Date.now() - row.firstSeenAt.getTime()) / 86_400_000)
    : 0;
  return {
    address: row.address,
    firstSeenAt: row.firstSeenAt?.toISOString() ?? null,
    walletAgeDays: ageDays,
    completedTrades: row.completedTrades,
    volumeUsd: row.volumeUsd,
    trustScore: row.trustScore,
    badges: row.badges as Badge[],
  };
}

async function hydrateTrades(rows: TradeRow[]): Promise<TradeSummary[]> {
  if (rows.length === 0) return [];
  const addresses = rows.map((r) => r.address);
  const makers = [...new Set(rows.map((r) => r.maker))];

  const [assets, makerRows] = await Promise.all([
    db.select().from(tradeAssets).where(inArray(tradeAssets.tradeAddress, addresses)),
    db.select().from(wallets).where(inArray(wallets.address, makers)),
  ]);

  const assetsByTrade = new Map<string, AssetRow[]>();
  for (const asset of assets) {
    const list = assetsByTrade.get(asset.tradeAddress) ?? [];
    list.push(asset);
    assetsByTrade.set(asset.tradeAddress, list);
  }
  const walletsByAddress = new Map(makerRows.map((w) => [w.address, w]));

  return rows.map((row) => {
    const rowAssets = assetsByTrade.get(row.address) ?? [];
    const makerWallet = walletsByAddress.get(row.maker);
    return {
      address: row.address,
      maker: row.maker,
      taker: row.taker,
      allowedTaker: row.allowedTaker,
      counterTo: row.counterTo,
      status: row.status,
      give: rowAssets.filter((a) => a.side === "give").map(toTradeAsset),
      receive: rowAssets.filter((a) => a.side === "receive").map(toTradeAsset),
      giveValueUsd: row.giveValueUsd,
      receiveValueUsd: row.receiveValueUsd,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
      settledAt: row.settledAt?.toISOString() ?? null,
      createSignature: row.createSignature,
      settleSignature: row.settleSignature,
      makerReputation: makerWallet ? toReputation(makerWallet) : null,
    };
  });
}

export async function listTrades(query: ExploreQuery): Promise<Paginated<TradeSummary>> {
  const conditions = [];

  conditions.push(eq(trades.status, query.status ?? "active"));
  if (query.status !== "completed" && query.status !== "cancelled" && query.status !== "expired") {
    conditions.push(gt(trades.expiresAt, new Date()));
  }
  if (query.maker) conditions.push(eq(trades.maker, query.maker));

  if (query.assetKind || query.collection || query.token || query.verifiedOnly || query.q) {
    const assetConds = [];
    if (query.assetKind) assetConds.push(eq(tradeAssets.kind, query.assetKind));
    if (query.collection) assetConds.push(eq(tradeAssets.collection, query.collection));
    if (query.token) assetConds.push(eq(tradeAssets.mint, query.token));
    if (query.verifiedOnly) assetConds.push(eq(tradeAssets.verified, true));
    if (query.q) {
      assetConds.push(
        or(
          ilike(tradeAssets.name, `%${query.q}%`),
          ilike(tradeAssets.symbol, `%${query.q}%`),
          ilike(tradeAssets.collectionName, `%${query.q}%`)
        )!
      );
    }
    const matching = db
      .select({ addr: tradeAssets.tradeAddress })
      .from(tradeAssets)
      .where(and(...assetConds));
    conditions.push(inArray(trades.address, matching));
  }

  if (query.cursor) {
    const [cursorTs, cursorAddr] = query.cursor.split("_");
    if (cursorTs && cursorAddr) {
      const ts = new Date(Number(cursorTs));
      if (query.sort === "oldest") {
        conditions.push(
          or(gt(trades.createdAt, ts), and(eq(trades.createdAt, ts), gt(trades.address, cursorAddr)))!
        );
      } else {
        conditions.push(
          or(lt(trades.createdAt, ts), and(eq(trades.createdAt, ts), lt(trades.address, cursorAddr)))!
        );
      }
    }
  }

  const orderBy = (() => {
    switch (query.sort) {
      case "oldest":
        return [asc(trades.createdAt), asc(trades.address)];
      case "ending_soon":
        return [asc(trades.expiresAt)];
      case "value_desc":
        return [desc(dsql`coalesce(${trades.giveValueUsd}, 0)`)];
      case "value_asc":
        return [asc(dsql`coalesce(${trades.giveValueUsd}, 0)`)];
      case "reputation":
        return [desc(trades.makerTrustScore), desc(trades.createdAt)];
      default:
        return [desc(trades.createdAt), desc(trades.address)];
    }
  })();

  const rows = await db
    .select()
    .from(trades)
    .where(and(...conditions))
    .orderBy(...orderBy)
    .limit(query.limit + 1);

  const hasMore = rows.length > query.limit;
  const page = hasMore ? rows.slice(0, query.limit) : rows;
  const last = page[page.length - 1];
  // Cursor pagination is exact for newest/oldest; other sorts fall back to offset-free scroll.
  const nextCursor =
    hasMore && last && (query.sort === "newest" || query.sort === "oldest")
      ? `${last.createdAt.getTime()}_${last.address}`
      : null;

  return { items: await hydrateTrades(page), nextCursor };
}

export async function getTrade(address: string): Promise<TradeSummary | null> {
  const rows = await db.select().from(trades).where(eq(trades.address, address)).limit(1);
  const row = rows[0];
  if (!row) return null;
  const [hydrated] = await hydrateTrades([row]);
  return hydrated ?? null;
}

export async function getTradesByAddresses(addresses: string[]): Promise<TradeSummary[]> {
  if (addresses.length === 0) return [];
  const rows = await db.select().from(trades).where(inArray(trades.address, addresses));
  return hydrateTrades(rows);
}

/** Every trade a wallet participates in (as maker or taker), newest first. */
export async function listWalletTrades(address: string): Promise<TradeSummary[]> {
  const rows = await db
    .select()
    .from(trades)
    .where(or(eq(trades.maker, address), eq(trades.taker, address)))
    .orderBy(desc(trades.createdAt))
    .limit(200);
  return hydrateTrades(rows);
}

/** Active counter offers targeted at this wallet (private trades with counter linkage). */
export async function listCountersForWallet(address: string): Promise<TradeSummary[]> {
  const rows = await db
    .select()
    .from(trades)
    .where(
      and(
        eq(trades.allowedTaker, address),
        eq(trades.status, "active"),
        gt(trades.expiresAt, new Date())
      )
    )
    .orderBy(desc(trades.createdAt))
    .limit(100);
  return hydrateTrades(rows);
}

export async function getCounterOffers(tradeAddress: string): Promise<TradeSummary[]> {
  const rows = await db
    .select()
    .from(trades)
    .where(and(eq(trades.counterTo, tradeAddress), eq(trades.status, "active")))
    .orderBy(desc(trades.createdAt));
  return hydrateTrades(rows);
}

export async function getWalletReputation(address: string): Promise<WalletReputation> {
  const rows = await db.select().from(wallets).where(eq(wallets.address, address)).limit(1);
  const row = rows[0];
  if (!row) {
    return {
      address,
      firstSeenAt: null,
      walletAgeDays: 0,
      completedTrades: 0,
      volumeUsd: 0,
      trustScore: 0,
      badges: [],
    };
  }
  return toReputation(row);
}

export async function getStats(): Promise<ProtocolStats> {
  const rows = await db.select().from(protocolStats).where(eq(protocolStats.id, 1)).limit(1);
  const row = rows[0];
  return {
    tvlUsd: row?.tvlUsd ?? 0,
    volume24hUsd: row?.volume24hUsd ?? 0,
    completedTrades: row?.completedTrades ?? 0,
    activeTrades: row?.activeTrades ?? 0,
    uniqueWallets: row?.uniqueWallets ?? 0,
  };
}

export async function listActivity(opts: {
  limit: number;
  before?: number;
  wallet?: string;
}): Promise<Paginated<ActivityItem>> {
  const conditions = [];
  if (opts.before) conditions.push(lt(activities.id, opts.before));
  if (opts.wallet) {
    conditions.push(
      or(eq(activities.actor, opts.wallet), eq(activities.counterparty, opts.wallet))!
    );
  }

  const rows = await db
    .select()
    .from(activities)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(activities.id))
    .limit(opts.limit + 1);

  const hasMore = rows.length > opts.limit;
  const page = hasMore ? rows.slice(0, opts.limit) : rows;

  const tradeAddrs = [...new Set(page.map((r) => r.tradeAddress))];
  const tradeSummaries = await getTradesByAddresses(tradeAddrs);
  const tradeMap = new Map(tradeSummaries.map((t) => [t.address, t]));

  const items: ActivityItem[] = page.map((row) => {
    const trade = tradeMap.get(row.tradeAddress);
    return {
      id: String(row.id),
      kind: row.kind,
      tradeAddress: row.tradeAddress,
      actor: row.actor,
      counterparty: row.counterparty,
      valueUsd: row.valueUsd,
      signature: row.signature,
      createdAt: row.createdAt.toISOString(),
      trade: trade
        ? { give: trade.give, receive: trade.receive, status: trade.status }
        : null,
    };
  });

  const last = page[page.length - 1];
  return { items, nextCursor: hasMore && last ? String(last.id) : null };
}

export interface SearchResultItem {
  type: "trade" | "wallet" | "collection" | "token";
  id: string;
  label: string;
  sublabel: string | null;
  image: string | null;
}

export async function searchAll(q: string, limit: number): Promise<SearchResultItem[]> {
  const like = `%${q}%`;
  const results: SearchResultItem[] = [];

  const isAddressLike = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q);

  if (isAddressLike) {
    const [tradeRows, walletRows] = await Promise.all([
      db.select().from(trades).where(eq(trades.address, q)).limit(1),
      db.select().from(wallets).where(eq(wallets.address, q)).limit(1),
    ]);
    for (const t of tradeRows) {
      results.push({
        type: "trade",
        id: t.address,
        label: `Trade by ${t.maker.slice(0, 4)}…${t.maker.slice(-4)}`,
        sublabel: t.status,
        image: null,
      });
    }
    for (const w of walletRows) {
      results.push({
        type: "wallet",
        id: w.address,
        label: "Wallet",
        sublabel: w.address,
        image: null,
      });
    }
    // Address-like queries may also match a wallet we haven't indexed yet.
    if (walletRows.length === 0) {
      results.push({ type: "wallet", id: q, label: "Wallet", sublabel: q, image: null });
    }
  }

  const [collectionRows, tokenRows, assetRows] = await Promise.all([
    db
      .select()
      .from(collections)
      .where(ilike(collections.name, like))
      .orderBy(desc(collections.volumeUsd))
      .limit(limit),
    db
      .select()
      .from(tokens)
      .where(or(ilike(tokens.symbol, like), ilike(tokens.name, like)))
      .limit(limit),
    db
      .selectDistinctOn([tradeAssets.tradeAddress])
      .from(tradeAssets)
      .where(ilike(tradeAssets.name, like))
      .limit(limit),
  ]);

  for (const c of collectionRows) {
    results.push({
      type: "collection",
      id: c.id,
      label: c.name,
      sublabel: c.verified ? "Verified collection" : "Collection",
      image: c.image,
    });
  }
  for (const t of tokenRows) {
    results.push({
      type: "token",
      id: t.mint,
      label: t.symbol ?? t.name ?? t.mint,
      sublabel: t.name,
      image: t.logo,
    });
  }
  for (const a of assetRows) {
    results.push({
      type: "trade",
      id: a.tradeAddress,
      label: a.name,
      sublabel: "In an open trade",
      image: a.image,
    });
  }

  return results.slice(0, limit);
}

export async function listTrendingCollections(limit = 8) {
  return db
    .select()
    .from(collections)
    .orderBy(desc(collections.volumeUsd))
    .limit(limit);
}
