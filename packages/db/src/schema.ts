import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const tradeStatusEnum = pgEnum("trade_status", [
  "initialized",
  "active",
  "completed",
  "cancelled",
  "expired",
]);

export const assetKindEnum = pgEnum("asset_kind", ["sol", "spl", "nft", "cnft"]);

export const tradeSideEnum = pgEnum("trade_side", ["give", "receive"]);

export const activityKindEnum = pgEnum("activity_kind", [
  "trade_created",
  "trade_activated",
  "trade_accepted",
  "trade_cancelled",
  "trade_expired",
  "counter_offer",
]);

export const notificationKindEnum = pgEnum("notification_kind", [
  "trade_accepted",
  "trade_expired",
  "counter_offer",
  "offer_cancelled",
  "tx_confirmed",
  "tx_failed",
]);

export const trades = pgTable(
  "trades",
  {
    address: text("address").primaryKey(),
    maker: text("maker").notNull(),
    taker: text("taker"),
    allowedTaker: text("allowed_taker"),
    counterTo: text("counter_to"),
    seed: bigint("seed", { mode: "bigint" }).notNull(),
    status: tradeStatusEnum("status").notNull().default("initialized"),
    giveValueUsd: doublePrecision("give_value_usd"),
    receiveValueUsd: doublePrecision("receive_value_usd"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createSignature: text("create_signature"),
    settleSignature: text("settle_signature"),
    /** Highest reputation score of the maker at index time, for sorting. */
    makerTrustScore: doublePrecision("maker_trust_score").notNull().default(0),
    lastSlot: bigint("last_slot", { mode: "bigint" }).notNull().default(sql`0`),
  },
  (t) => [
    index("trades_status_created_idx").on(t.status, t.createdAt),
    index("trades_maker_idx").on(t.maker),
    index("trades_expires_idx").on(t.expiresAt),
    index("trades_value_idx").on(t.giveValueUsd),
    index("trades_counter_to_idx").on(t.counterTo),
  ]
);

export const tradeAssets = pgTable(
  "trade_assets",
  {
    id: serial("id").primaryKey(),
    tradeAddress: text("trade_address")
      .notNull()
      .references(() => trades.address, { onDelete: "cascade" }),
    side: tradeSideEnum("side").notNull(),
    kind: assetKindEnum("kind").notNull(),
    mint: text("mint").notNull(),
    amount: text("amount").notNull(),
    decimals: integer("decimals").notNull().default(0),
    name: text("name").notNull().default(""),
    symbol: text("symbol"),
    image: text("image"),
    collection: text("collection"),
    collectionName: text("collection_name"),
    verified: boolean("verified").notNull().default(false),
    valueUsd: doublePrecision("value_usd"),
  },
  (t) => [
    index("trade_assets_trade_idx").on(t.tradeAddress),
    index("trade_assets_mint_idx").on(t.mint),
    index("trade_assets_collection_idx").on(t.collection),
    index("trade_assets_kind_idx").on(t.kind),
  ]
);

export const wallets = pgTable(
  "wallets",
  {
    address: text("address").primaryKey(),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }),
    completedTrades: integer("completed_trades").notNull().default(0),
    volumeUsd: doublePrecision("volume_usd").notNull().default(0),
    trustScore: doublePrecision("trust_score").notNull().default(0),
    badges: jsonb("badges").$type<string[]>().notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("wallets_trust_idx").on(t.trustScore)]
);

export const collections = pgTable(
  "collections",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    image: text("image"),
    verified: boolean("verified").notNull().default(false),
    floorPriceUsd: doublePrecision("floor_price_usd"),
    volumeUsd: doublePrecision("volume_usd").notNull().default(0),
    tradeCount: integer("trade_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("collections_volume_idx").on(t.volumeUsd)]
);

export const tokens = pgTable("tokens", {
  mint: text("mint").primaryKey(),
  symbol: text("symbol"),
  name: text("name"),
  decimals: integer("decimals").notNull().default(0),
  logo: text("logo"),
  priceUsd: doublePrecision("price_usd"),
  priceUpdatedAt: timestamp("price_updated_at", { withTimezone: true }),
});

export const activities = pgTable(
  "activities",
  {
    id: serial("id").primaryKey(),
    kind: activityKindEnum("kind").notNull(),
    tradeAddress: text("trade_address").notNull(),
    actor: text("actor").notNull(),
    counterparty: text("counterparty"),
    valueUsd: doublePrecision("value_usd"),
    signature: text("signature"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("activities_created_idx").on(t.createdAt),
    index("activities_trade_idx").on(t.tradeAddress),
    index("activities_actor_idx").on(t.actor),
    uniqueIndex("activities_dedupe_idx").on(t.kind, t.tradeAddress, t.signature),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    wallet: text("wallet").notNull(),
    kind: notificationKindEnum("kind").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    tradeAddress: text("trade_address"),
    read: boolean("read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_wallet_idx").on(t.wallet, t.read, t.createdAt)]
);

export const favorites = pgTable(
  "favorites",
  {
    wallet: text("wallet").notNull(),
    tradeAddress: text("trade_address").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.wallet, t.tradeAddress] })]
);

export const protocolStats = pgTable("protocol_stats", {
  id: integer("id").primaryKey().default(1),
  tvlUsd: doublePrecision("tvl_usd").notNull().default(0),
  volume24hUsd: doublePrecision("volume_24h_usd").notNull().default(0),
  completedTrades: integer("completed_trades").notNull().default(0),
  activeTrades: integer("active_trades").notNull().default(0),
  uniqueWallets: integer("unique_wallets").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Indexer bookkeeping: last processed signature per program. */
export const indexerCursors = pgTable("indexer_cursors", {
  id: text("id").primaryKey(),
  lastSignature: text("last_signature"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
