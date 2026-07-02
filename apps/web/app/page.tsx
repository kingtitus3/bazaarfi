import type { ProtocolStats, TradeSummary } from "@bazaarfi/shared";
import { Hero } from "@/components/landing/hero";
import { StatsBar } from "@/components/landing/stats-bar";
import { TradeRail } from "@/components/landing/trade-rail";
import { HowItWorks } from "@/components/landing/how-it-works";
import {
  TrendingCollections,
  type TrendingCollection,
} from "@/components/landing/trending-collections";
import { getStats, listTrades, listTrendingCollections } from "@bazaarfi/db";

export const revalidate = 10;

const EMPTY_STATS: ProtocolStats = {
  tvlUsd: 0,
  volume24hUsd: 0,
  completedTrades: 0,
  activeTrades: 0,
  uniqueWallets: 0,
};

interface LandingData {
  stats: ProtocolStats;
  featured: TradeSummary[];
  largest: TradeSummary[];
  completed: TradeSummary[];
  collections: TrendingCollection[];
}

/** The landing page must render even if the database is unreachable. */
async function loadLandingData(): Promise<LandingData> {
  try {
    const [stats, featured, largest, completed, collections] = await Promise.all([
      getStats(),
      listTrades({ limit: 4, sort: "reputation", verifiedOnly: false }),
      listTrades({ limit: 4, sort: "value_desc", verifiedOnly: false }),
      listTrades({ limit: 4, sort: "newest", status: "completed", verifiedOnly: false }),
      listTrendingCollections(8),
    ]);
    return {
      stats,
      featured: featured.items,
      largest: largest.items,
      completed: completed.items,
      collections: collections.map((c) => ({
        id: c.id,
        name: c.name,
        image: c.image,
        verified: c.verified,
        floorPriceUsd: c.floorPriceUsd,
        volumeUsd: c.volumeUsd,
        tradeCount: c.tradeCount,
      })),
    };
  } catch {
    return {
      stats: EMPTY_STATS,
      featured: [],
      largest: [],
      completed: [],
      collections: [],
    };
  }
}

export default async function HomePage() {
  const data = await loadLandingData();

  return (
    <>
      <Hero />
      <StatsBar initial={data.stats} />
      <TradeRail
        title="Featured Trades"
        subtitle="Open trades from the most trusted wallets on BazaarFi."
        trades={data.featured}
        href="/explore?sort=reputation"
        emptyMessage="No open trades yet."
      />
      <HowItWorks />
      <TradeRail
        title="Largest Trades"
        subtitle="The biggest bundles currently on the market."
        trades={data.largest}
        href="/explore?sort=value_desc"
        emptyMessage="No open trades yet."
      />
      <TrendingCollections collections={data.collections} />
      <TradeRail
        title="Recently Completed"
        subtitle="Trades that settled atomically on-chain."
        trades={data.completed}
        href="/activity"
        emptyMessage="No completed trades yet."
      />
    </>
  );
}
