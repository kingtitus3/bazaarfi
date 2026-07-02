import "server-only";

import type { Portfolio, PortfolioAsset } from "@bazaarfi/shared";
import { LAMPORTS_PER_SOL } from "@bazaarfi/shared";
import { heliusRpc } from "./client";
import { getSolPriceUsd, getTokenPrices } from "@/lib/prices";

interface DasAsset {
  id: string;
  interface: string;
  content?: {
    metadata?: { name?: string; symbol?: string };
    links?: { image?: string };
    files?: Array<{ uri?: string; cdn_uri?: string }>;
  };
  compression?: { compressed: boolean; tree: string; leaf_id: number };
  grouping?: Array<{ group_key: string; group_value: string; verified?: boolean }>;
  ownership: { owner: string; delegated: boolean };
  token_info?: {
    balance?: number;
    decimals?: number;
    symbol?: string;
    token_program?: string;
    associated_token_address?: string;
    price_info?: { price_per_token?: number; total_price?: number; currency?: string };
  };
  creators?: Array<{ address: string; verified: boolean }>;
  burnt?: boolean;
}

interface SearchAssetsResult {
  items: DasAsset[];
  total: number;
  nativeBalance?: { lamports: number; price_per_sol?: number; total_price?: number };
}

function assetImage(asset: DasAsset): string | null {
  return (
    asset.content?.files?.find((f) => f.cdn_uri)?.cdn_uri ??
    asset.content?.links?.image ??
    asset.content?.files?.[0]?.uri ??
    null
  );
}

function assetCollection(asset: DasAsset): { id: string; verified: boolean } | null {
  const group = asset.grouping?.find((g) => g.group_key === "collection");
  if (!group) return null;
  return { id: group.group_value, verified: group.verified ?? false };
}

const FUNGIBLE_INTERFACES = new Set(["FungibleToken", "FungibleAsset"]);

export async function getPortfolio(owner: string): Promise<Portfolio> {
  const result = await heliusRpc<SearchAssetsResult>("searchAssets", {
    ownerAddress: owner,
    tokenType: "all",
    displayOptions: { showNativeBalance: true, showCollectionMetadata: true },
    page: 1,
    limit: 1000,
  });

  const nfts: PortfolioAsset[] = [];
  const tokens: PortfolioAsset[] = [];
  const fungibleMints: string[] = [];

  for (const asset of result.items) {
    if (asset.burnt) continue;
    const isFungible = FUNGIBLE_INTERFACES.has(asset.interface);
    const collection = assetCollection(asset);
    const name = asset.content?.metadata?.name ?? asset.id.slice(0, 8);

    if (isFungible) {
      const balance = asset.token_info?.balance ?? 0;
      if (balance <= 0) continue;
      const decimals = asset.token_info?.decimals ?? 0;
      const priceUsd = asset.token_info?.price_info?.price_per_token ?? null;
      fungibleMints.push(asset.id);
      tokens.push({
        kind: "spl",
        mint: asset.id,
        amount: BigInt(balance).toString(),
        decimals,
        name,
        symbol: asset.token_info?.symbol ?? asset.content?.metadata?.symbol ?? null,
        image: assetImage(asset),
        collection: null,
        collectionName: null,
        verified: true,
        priceUsd,
        valueUsd:
          priceUsd !== null ? (balance / 10 ** decimals) * priceUsd : null,
        tokenProgram: asset.token_info?.token_program ?? null,
        compression: null,
      });
    } else {
      const compressed = asset.compression?.compressed ?? false;
      nfts.push({
        kind: compressed ? "cnft" : "nft",
        mint: asset.id,
        amount: "1",
        decimals: 0,
        name,
        symbol: asset.content?.metadata?.symbol ?? null,
        image: assetImage(asset),
        collection: collection?.id ?? null,
        collectionName: null,
        verified: collection?.verified ?? false,
        priceUsd: null,
        valueUsd: null,
        tokenProgram: null,
        compression:
          compressed && asset.compression
            ? { tree: asset.compression.tree, leafId: asset.compression.leaf_id }
            : null,
      });
    }
  }

  // Fill in prices missing from DAS via Jupiter.
  const missing = tokens.filter((t) => t.priceUsd === null).map((t) => t.mint);
  if (missing.length > 0) {
    const prices = await getTokenPrices(missing);
    for (const token of tokens) {
      const p = prices.get(token.mint);
      if (token.priceUsd === null && p !== undefined) {
        token.priceUsd = p;
        token.valueUsd = (Number(token.amount) / 10 ** token.decimals) * p;
      }
    }
  }

  const lamports = result.nativeBalance?.lamports ?? 0;
  const solPrice =
    result.nativeBalance?.price_per_sol ?? (await getSolPriceUsd());
  const solValueUsd = solPrice !== null ? (lamports / LAMPORTS_PER_SOL) * solPrice : null;

  const totalValueUsd =
    (solValueUsd ?? 0) +
    tokens.reduce((sum, t) => sum + (t.valueUsd ?? 0), 0) +
    nfts.reduce((sum, n) => sum + (n.valueUsd ?? 0), 0);

  tokens.sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));

  return {
    address: owner,
    solBalance: String(lamports),
    solValueUsd,
    totalValueUsd,
    nfts,
    tokens,
  };
}

/** Fetch metadata for arbitrary asset ids (mints or cNFT asset ids). */
export async function getAssetsBatch(ids: string[]): Promise<Map<string, DasAsset>> {
  if (ids.length === 0) return new Map();
  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100));

  const map = new Map<string, DasAsset>();
  for (const chunk of chunks) {
    const result = await heliusRpc<DasAsset[]>("getAssetBatch", { ids: chunk });
    for (const asset of result) {
      if (asset) map.set(asset.id, asset);
    }
  }
  return map;
}

export type { DasAsset };
export { assetImage, assetCollection };
