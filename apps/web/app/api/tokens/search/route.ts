import { NextRequest, NextResponse } from "next/server";
import { ilike, or } from "drizzle-orm";
import { NATIVE_SOL_MINT, type PortfolioAsset } from "@bazaarfi/shared";
import { db, schema } from "@bazaarfi/db";
import { CLUSTER } from "@/lib/env";

interface JupToken {
  id: string;
  name: string;
  symbol: string;
  icon: string | null;
  decimals: number;
  usdPrice?: number;
  isVerified?: boolean;
}

function toAsset(t: JupToken): PortfolioAsset {
  return {
    kind: "spl",
    mint: t.id,
    amount: "0",
    decimals: t.decimals,
    name: t.name,
    symbol: t.symbol,
    image: t.icon,
    collection: null,
    collectionName: null,
    verified: t.isVerified ?? false,
    priceUsd: t.usdPrice ?? null,
    valueUsd: null,
    tokenProgram: null,
    compression: null,
  };
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
  if (q.length < 1 || q.length > 60) {
    return NextResponse.json({ error: "Query must be 1-60 chars" }, { status: 400 });
  }

  const results: PortfolioAsset[] = [];

  // Jupiter's registry only covers mainnet tokens.
  if (CLUSTER === "mainnet-beta") {
    try {
      const res = await fetch(
        `https://lite-api.jup.ag/tokens/v2/search?query=${encodeURIComponent(q)}`,
        { next: { revalidate: 300 } }
      );
      if (res.ok) {
        const tokens = (await res.json()) as JupToken[];
        results.push(...tokens.slice(0, 12).map(toAsset));
      }
    } catch {
      // fall through to local index
    }
  }

  // Local token index (populated by the indexer from seen trades).
  const like = `%${q}%`;
  const local = await db
    .select()
    .from(schema.tokens)
    .where(or(ilike(schema.tokens.symbol, like), ilike(schema.tokens.name, like)))
    .limit(8);
  for (const t of local) {
    if (results.some((r) => r.mint === t.mint)) continue;
    results.push({
      kind: "spl",
      mint: t.mint,
      amount: "0",
      decimals: t.decimals,
      name: t.name ?? t.mint,
      symbol: t.symbol,
      image: t.logo,
      collection: null,
      collectionName: null,
      verified: false,
      priceUsd: t.priceUsd,
      valueUsd: null,
      tokenProgram: null,
      compression: null,
    });
  }

  // Always offer SOL when it matches.
  if ("sol".includes(q.toLowerCase()) || "solana".includes(q.toLowerCase())) {
    results.unshift({
      kind: "sol",
      mint: NATIVE_SOL_MINT,
      amount: "0",
      decimals: 9,
      name: "Solana",
      symbol: "SOL",
      image: null,
      collection: null,
      collectionName: null,
      verified: true,
      priceUsd: null,
      valueUsd: null,
      tokenProgram: null,
      compression: null,
    });
  }

  return NextResponse.json(
    { results: results.slice(0, 15) },
    { headers: { "Cache-Control": "public, s-maxage=60" } }
  );
}
