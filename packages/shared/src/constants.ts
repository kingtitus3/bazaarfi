/** Program ID for the BazaarFi Anchor program (devnet + mainnet use the same address). */
export const BAZAARFI_PROGRAM_ID = "EmM2mjKXruMuSHWJmRiFZed9vypWn7oxL1CzgBws3Rhp";

/** Maximum assets per side of a trade, enforced on-chain. */
export const MAX_ASSETS_PER_SIDE = 16;

/**
 * Practical per-transaction ceiling for the accept-trade settlement.
 * Larger bundles are allowed on-chain for the maker (multi-tx deposit),
 * but the taker settlement must fit one versioned tx with ALTs.
 */
export const MAX_SETTLEMENT_ASSETS = 12;

/** Protocol fee in basis points, charged on the SOL leg (if any) at settlement. */
export const PROTOCOL_FEE_BPS = 50;

/** Native SOL pseudo-mint used across UI and DB. */
export const NATIVE_SOL_MINT = "So11111111111111111111111111111111111111112";

export const LAMPORTS_PER_SOL = 1_000_000_000;

/** Minimum trade duration in seconds (1 hour). */
export const MIN_TRADE_DURATION = 3_600;

/** Maximum trade duration in seconds (90 days). */
export const MAX_TRADE_DURATION = 90 * 24 * 3_600;

export const TRADE_STATUSES = [
  "initialized",
  "active",
  "completed",
  "cancelled",
  "expired",
] as const;

export const ASSET_KINDS = ["sol", "spl", "nft", "cnft"] as const;

export const ACTIVITY_KINDS = [
  "trade_created",
  "trade_activated",
  "trade_accepted",
  "trade_cancelled",
  "trade_expired",
  "counter_offer",
] as const;

export const BADGES = ["whale", "og", "verified_trader", "institution"] as const;

export const WS_EVENTS = [
  "trade.created",
  "trade.activated",
  "trade.accepted",
  "trade.cancelled",
  "trade.expired",
  "offer.countered",
  "stats.updated",
  "notification",
] as const;
