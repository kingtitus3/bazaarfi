import { NextRequest, NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import { solanaAddress, type PortfolioAsset } from "@bazaarfi/shared";
import { heliusConfigured, heliusRpc } from "@/lib/helius/client";
import { assetCollection, assetImage, type DasAsset } from "@/lib/helius/das";
import { getTokenPrices } from "@/lib/prices";
import { CLUSTER_RPC_URL } from "@/lib/env";

/** Resolve any mint / DAS asset id into a displayable asset for the trade builder. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!solanaAddress.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid asset id" }, { status: 400 });
  }

  if (heliusConfigured()) {
    try {
      const asset = await heliusRpc<DasAsset>("getAsset", { id });
      if (asset && !asset.burnt) {
        const fungible =
          asset.interface === "FungibleToken" || asset.interface === "FungibleAsset";
        const collection = assetCollection(asset);
        const decimals = asset.token_info?.decimals ?? 0;
        let priceUsd = asset.token_info?.price_info?.price_per_token ?? null;
        if (fungible && priceUsd === null) {
          priceUsd = (await getTokenPrices([id])).get(id) ?? null;
        }
        const result: PortfolioAsset = {
          kind: fungible ? "spl" : asset.compression?.compressed ? "cnft" : "nft",
          mint: asset.id,
          amount: fungible ? "0" : "1",
          decimals,
          name: asset.content?.metadata?.name ?? id.slice(0, 8),
          symbol: asset.token_info?.symbol ?? asset.content?.metadata?.symbol ?? null,
          image: assetImage(asset),
          collection: collection?.id ?? null,
          collectionName: null,
          verified: collection?.verified ?? false,
          priceUsd,
          valueUsd: null,
          tokenProgram: asset.token_info?.token_program ?? null,
          compression:
            asset.compression?.compressed && asset.compression
              ? { tree: asset.compression.tree, leafId: asset.compression.leaf_id }
              : null,
        };
        return NextResponse.json(result);
      }
    } catch {
      // Fall through to raw RPC below.
    }
  }

  // Fallback: parse the mint account directly from the cluster RPC.
  try {
    const res = await fetch(CLUSTER_RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAccountInfo",
        params: [new PublicKey(id).toBase58(), { encoding: "jsonParsed" }],
      }),
    });
    const json = (await res.json()) as {
      result?: {
        value?: {
          owner: string;
          data?: { parsed?: { type?: string; info?: { decimals?: number; supply?: string } } };
        };
      };
    };
    const value = json.result?.value;
    const parsed = value?.data?.parsed;
    if (value && parsed?.type === "mint" && parsed.info) {
      const decimals = parsed.info.decimals ?? 0;
      const isNft = decimals === 0 && parsed.info.supply === "1";
      const result: PortfolioAsset = {
        kind: isNft ? "nft" : "spl",
        mint: id,
        amount: isNft ? "1" : "0",
        decimals,
        name: `${id.slice(0, 4)}…${id.slice(-4)}`,
        symbol: null,
        image: null,
        collection: null,
        collectionName: null,
        verified: false,
        priceUsd: null,
        valueUsd: null,
        tokenProgram: value.owner,
        compression: null,
      };
      return NextResponse.json(result);
    }
  } catch {
    // handled below
  }
  return NextResponse.json({ error: "Asset not found on this cluster" }, { status: 404 });
}
