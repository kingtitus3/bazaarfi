import type { PublicKey } from "@solana/web3.js";
import type BN from "bn.js";

/** Asset kinds the on-chain program can escrow today. */
export type ProgramAssetKind = "sol" | "spl" | "nft";

export interface SdkAsset {
  kind: ProgramAssetKind;
  /** Mint address; ignored for SOL. */
  mint?: PublicKey;
  /** Base units (lamports for SOL). NFTs are always 1. */
  amount: bigint;
}

/** Anchor-shaped AssetSpec argument. */
export type AssetSpecArg =
  | { sol: { lamports: BN } }
  | { spl: { mint: PublicKey; amount: BN } }
  | { nft: { mint: PublicKey } };

export interface OnChainTrade {
  address: PublicKey;
  maker: PublicKey;
  seed: bigint;
  status: "initialized" | "active" | "completed" | "cancelled" | "expired";
  createdAt: number;
  expiresAt: number;
  escrowedLamports: bigint;
  allowedTaker: PublicKey | null;
  counterTo: PublicKey | null;
  taker: PublicKey | null;
  give: SdkAsset[];
  receive: SdkAsset[];
  deposited: boolean[];
}

export interface CreateTradeParams {
  give: SdkAsset[];
  receive: SdkAsset[];
  /** Unix seconds. */
  expiresAt: number;
  allowedTaker?: PublicKey | null;
  counterTo?: PublicKey | null;
  seed?: bigint;
}
