import type { PortfolioAsset } from "@bazaarfi/shared";

/** An asset placed in one of the builder columns, with the chosen amount. */
export interface BuilderAsset {
  /** Stable row id (mint is unique per column). */
  id: string;
  asset: PortfolioAsset;
  /** Base units chosen by the user (lamports for SOL, "1" for NFTs). */
  amount: string;
}

export type BuilderSide = "give" | "receive";

export function builderValueUsd(items: BuilderAsset[]): number | null {
  let total = 0;
  let anyPriced = false;
  for (const item of items) {
    const price = item.asset.priceUsd;
    if (price === null) continue;
    anyPriced = true;
    total += (Number(item.amount) / 10 ** item.asset.decimals) * price;
  }
  return anyPriced ? total : null;
}
