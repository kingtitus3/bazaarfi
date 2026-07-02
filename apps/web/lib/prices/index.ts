import "server-only";

import { NATIVE_SOL_MINT } from "@bazaarfi/shared";

interface JupPriceResponse {
  [mint: string]: { usdPrice?: number } | undefined;
}

const cache = new Map<string, { price: number; at: number }>();
const TTL_MS = 60_000;

/** Batch token USD prices via Jupiter's lite price API, with a short in-memory cache. */
export async function getTokenPrices(mints: string[]): Promise<Map<string, number>> {
  const result = new Map<string, number>();
  const now = Date.now();
  const toFetch: string[] = [];

  for (const mint of mints) {
    const cached = cache.get(mint);
    if (cached && now - cached.at < TTL_MS) {
      result.set(mint, cached.price);
    } else {
      toFetch.push(mint);
    }
  }

  for (let i = 0; i < toFetch.length; i += 50) {
    const chunk = toFetch.slice(i, i + 50);
    try {
      const res = await fetch(
        `https://lite-api.jup.ag/price/v3?ids=${chunk.join(",")}`,
        { next: { revalidate: 60 } }
      );
      if (!res.ok) continue;
      const json = (await res.json()) as JupPriceResponse;
      for (const mint of chunk) {
        const price = json[mint]?.usdPrice;
        if (typeof price === "number" && Number.isFinite(price)) {
          cache.set(mint, { price, at: now });
          result.set(mint, price);
        }
      }
    } catch {
      // Price enrichment is best-effort; assets without prices show as unvalued.
    }
  }

  return result;
}

export async function getSolPriceUsd(): Promise<number | null> {
  const prices = await getTokenPrices([NATIVE_SOL_MINT]);
  return prices.get(NATIVE_SOL_MINT) ?? null;
}
