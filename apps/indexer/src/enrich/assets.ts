import { NATIVE_SOL_MINT } from "@bazaarfi/shared";
import { heliusConfigured, heliusRpcUrl, RPC_URL } from "../env";

export interface EnrichedAsset {
  kind: "sol" | "spl" | "nft";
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
}

interface DasAsset {
  id: string;
  interface: string;
  content?: {
    metadata?: { name?: string; symbol?: string };
    links?: { image?: string };
    files?: Array<{ uri?: string; cdn_uri?: string }>;
  };
  grouping?: Array<{ group_key: string; group_value: string; verified?: boolean }>;
  token_info?: {
    decimals?: number;
    symbol?: string;
    price_info?: { price_per_token?: number };
  };
}

let rpcId = 0;

async function rpc<T>(url: string, method: string, params: unknown): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: T };
    return json.result ?? null;
  } catch {
    return null;
  }
}

const priceCache = new Map<string, { price: number | null; at: number }>();

export async function getPrices(mints: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const now = Date.now();
  const missing: string[] = [];
  for (const mint of mints) {
    const hit = priceCache.get(mint);
    if (hit && now - hit.at < 60_000) {
      if (hit.price !== null) out.set(mint, hit.price);
    } else {
      missing.push(mint);
    }
  }
  for (let i = 0; i < missing.length; i += 50) {
    const chunk = missing.slice(i, i + 50);
    try {
      const res = await fetch(`https://lite-api.jup.ag/price/v3?ids=${chunk.join(",")}`);
      if (!res.ok) continue;
      const json = (await res.json()) as Record<string, { usdPrice?: number } | undefined>;
      for (const mint of chunk) {
        const price = json[mint]?.usdPrice ?? null;
        priceCache.set(mint, { price, at: now });
        if (price !== null) out.set(mint, price);
      }
    } catch {
      // best-effort pricing
    }
  }
  return out;
}

async function fetchDasAssets(ids: string[]): Promise<Map<string, DasAsset>> {
  const map = new Map<string, DasAsset>();
  if (!heliusConfigured() || ids.length === 0) return map;
  for (let i = 0; i < ids.length; i += 100) {
    const result = await rpc<DasAsset[]>(heliusRpcUrl(), "getAssetBatch", {
      ids: ids.slice(i, i + 100),
    });
    for (const asset of result ?? []) {
      if (asset) map.set(asset.id, asset);
    }
  }
  return map;
}

async function fetchMintDecimals(mint: string): Promise<number> {
  const result = await rpc<{
    value?: { data?: { parsed?: { info?: { decimals?: number } } } };
  }>(RPC_URL, "getAccountInfo", [mint, { encoding: "jsonParsed" }]);
  return result?.value?.data?.parsed?.info?.decimals ?? 0;
}

export interface RawAsset {
  kind: "sol" | "spl" | "nft";
  mint: string | null;
  amount: bigint;
}

export async function enrichAssets(raw: RawAsset[]): Promise<EnrichedAsset[]> {
  const mintIds = raw.filter((a) => a.kind !== "sol").map((a) => a.mint!);
  const [das, prices] = await Promise.all([
    fetchDasAssets(mintIds),
    getPrices([NATIVE_SOL_MINT, ...mintIds.filter((m) => m !== null)]),
  ]);

  const out: EnrichedAsset[] = [];
  for (const asset of raw) {
    if (asset.kind === "sol") {
      const price = prices.get(NATIVE_SOL_MINT) ?? null;
      const ui = Number(asset.amount) / 1e9;
      out.push({
        kind: "sol",
        mint: NATIVE_SOL_MINT,
        amount: asset.amount.toString(),
        decimals: 9,
        name: "Solana",
        symbol: "SOL",
        image: null,
        collection: null,
        collectionName: null,
        verified: true,
        priceUsd: price,
        valueUsd: price !== null ? ui * price : null,
      });
      continue;
    }

    const mint = asset.mint!;
    const meta = das.get(mint);
    const isNft = asset.kind === "nft";
    const decimals = isNft
      ? 0
      : meta?.token_info?.decimals ?? (await fetchMintDecimals(mint));
    const price =
      prices.get(mint) ?? meta?.token_info?.price_info?.price_per_token ?? null;
    const collectionGroup = meta?.grouping?.find((g) => g.group_key === "collection");
    const image =
      meta?.content?.files?.find((f) => f.cdn_uri)?.cdn_uri ??
      meta?.content?.links?.image ??
      null;
    const ui = Number(asset.amount) / 10 ** decimals;

    out.push({
      kind: asset.kind,
      mint,
      amount: asset.amount.toString(),
      decimals,
      name: meta?.content?.metadata?.name ?? `${mint.slice(0, 4)}…${mint.slice(-4)}`,
      symbol: meta?.token_info?.symbol ?? meta?.content?.metadata?.symbol ?? null,
      image,
      collection: collectionGroup?.group_value ?? null,
      collectionName: null,
      verified: collectionGroup?.verified ?? false,
      priceUsd: price,
      valueUsd: price !== null ? ui * price : null,
    });
  }
  return out;
}

export function sideValueUsd(assets: EnrichedAsset[]): number | null {
  let total = 0;
  let priced = false;
  for (const a of assets) {
    if (a.valueUsd !== null) {
      priced = true;
      total += a.valueUsd;
    }
  }
  return priced ? total : null;
}
