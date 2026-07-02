import type {
  ACTIVITY_KINDS,
  ASSET_KINDS,
  BADGES,
  TRADE_STATUSES,
  WS_EVENTS,
} from "./constants";

export type TradeStatus = (typeof TRADE_STATUSES)[number];
export type AssetKind = (typeof ASSET_KINDS)[number];
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export type Badge = (typeof BADGES)[number];
export type WsEventName = (typeof WS_EVENTS)[number];
export type TradeSide = "give" | "receive";

/** A single asset inside a trade bundle, as displayed across the app. */
export interface TradeAsset {
  kind: AssetKind;
  /** Mint address for sol/spl/nft, DAS asset id for cnft. */
  mint: string;
  /** Raw amount in base units as a decimal string (lamports for SOL). "1" for NFTs. */
  amount: string;
  decimals: number;
  name: string;
  symbol: string | null;
  image: string | null;
  collection: string | null;
  collectionName: string | null;
  verified: boolean;
  /** USD value of this line item, if a price/floor is known. */
  valueUsd: number | null;
}

export interface WalletReputation {
  address: string;
  firstSeenAt: string | null;
  walletAgeDays: number;
  completedTrades: number;
  volumeUsd: number;
  trustScore: number;
  badges: Badge[];
}

export interface TradeSummary {
  address: string;
  maker: string;
  taker: string | null;
  /** Restricted counterparty for private/counter trades. */
  allowedTaker: string | null;
  counterTo: string | null;
  status: TradeStatus;
  give: TradeAsset[];
  receive: TradeAsset[];
  giveValueUsd: number | null;
  receiveValueUsd: number | null;
  expiresAt: string;
  createdAt: string;
  settledAt: string | null;
  createSignature: string | null;
  settleSignature: string | null;
  makerReputation: WalletReputation | null;
}

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  tradeAddress: string;
  actor: string;
  counterparty: string | null;
  valueUsd: number | null;
  signature: string | null;
  createdAt: string;
  trade: Pick<TradeSummary, "give" | "receive" | "status"> | null;
}

export interface ProtocolStats {
  tvlUsd: number;
  volume24hUsd: number;
  completedTrades: number;
  activeTrades: number;
  uniqueWallets: number;
}

export interface NotificationItem {
  id: string;
  wallet: string;
  kind:
    | "trade_accepted"
    | "trade_expired"
    | "counter_offer"
    | "offer_cancelled"
    | "tx_confirmed"
    | "tx_failed";
  title: string;
  body: string;
  tradeAddress: string | null;
  read: boolean;
  createdAt: string;
}

/** Portfolio item returned by the DAS-backed portfolio endpoint. */
export interface PortfolioAsset {
  kind: AssetKind;
  mint: string;
  amount: string;
  decimals: number;
  name: string;
  symbol: string | null;
  image: string | null;
  collection: string | null;
  collectionName: string | null;
  verified: boolean;
  priceUsd: number | null;
  valueUsd: number | null;
  tokenProgram: string | null;
  /** cNFT proof context, required to escrow it. */
  compression: { tree: string; leafId: number } | null;
}

export interface Portfolio {
  address: string;
  solBalance: string;
  solValueUsd: number | null;
  totalValueUsd: number;
  nfts: PortfolioAsset[];
  tokens: PortfolioAsset[];
}

export interface WsEnvelope<T = unknown> {
  event: WsEventName;
  data: T;
  ts: number;
}

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}
