import { and, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@bazaarfi/db";
import type { Badge, ProtocolStats } from "@bazaarfi/shared";
import { JOBS_INTERVAL_MS } from "../env";
import { broadcast } from "../ws/server";

const { trades, wallets, activities, protocolStats } = schema;

/** Flag trades whose deadline passed. The program enforces this on-chain at
 *  accept-time regardless; this keeps the marketplace views truthful. */
async function sweepExpired(): Promise<void> {
  const rows = await db
    .update(trades)
    .set({ status: "expired" })
    .where(
      and(
        inArray(trades.status, ["initialized", "active"]),
        lt(trades.expiresAt, new Date())
      )
    )
    .returning({ address: trades.address, maker: trades.maker });

  for (const row of rows) {
    await db
      .insert(activities)
      .values({ kind: "trade_expired", tradeAddress: row.address, actor: row.maker })
      .onConflictDoNothing();
    broadcast("trade.expired", { tradeAddress: row.address });
  }
}

function trustScore(input: {
  ageDays: number;
  completed: number;
  volumeUsd: number;
}): number {
  // 0-100: wallet age up to 30, completed trades up to 40, volume up to 30.
  const age = Math.min(30, (input.ageDays / 365) * 15);
  const completed = Math.min(40, input.completed * 4);
  const volume = Math.min(30, Math.log10(Math.max(1, input.volumeUsd)) * 6);
  return Math.round(age + completed + volume);
}

function badgesFor(input: {
  ageDays: number;
  completed: number;
  volumeUsd: number;
}): Badge[] {
  const badges: Badge[] = [];
  if (input.volumeUsd >= 100_000) badges.push("whale");
  if (input.ageDays >= 730) badges.push("og");
  if (input.completed >= 10) badges.push("verified_trader");
  if (input.volumeUsd >= 1_000_000) badges.push("institution");
  return badges;
}

async function recomputeReputation(): Promise<void> {
  const rows = await db.select().from(wallets);
  for (const wallet of rows) {
    const [stats] = await db
      .select({
        completed: sql<number>`count(*) filter (where ${trades.status} = 'completed')`,
        volume: sql<number>`coalesce(sum((coalesce(${trades.giveValueUsd},0) + coalesce(${trades.receiveValueUsd},0))) filter (where ${trades.status} = 'completed'), 0)`,
      })
      .from(trades)
      .where(or(eq(trades.maker, wallet.address), eq(trades.taker, wallet.address)));

    const ageDays = wallet.firstSeenAt
      ? Math.floor((Date.now() - wallet.firstSeenAt.getTime()) / 86_400_000)
      : 0;
    const completed = Number(stats?.completed ?? 0);
    const volumeUsd = Number(stats?.volume ?? 0);
    const score = trustScore({ ageDays, completed, volumeUsd });

    await db
      .update(wallets)
      .set({
        completedTrades: completed,
        volumeUsd,
        trustScore: score,
        badges: badgesFor({ ageDays, completed, volumeUsd }),
        updatedAt: new Date(),
      })
      .where(eq(wallets.address, wallet.address));

    await db
      .update(trades)
      .set({ makerTrustScore: score })
      .where(eq(trades.maker, wallet.address));
  }
}

async function refreshStats(): Promise<void> {
  const dayAgo = new Date(Date.now() - 86_400_000);

  const [tvlRow] = await db
    .select({ tvl: sql<number>`coalesce(sum(${trades.giveValueUsd}), 0)` })
    .from(trades)
    .where(eq(trades.status, "active"));

  const [volumeRow] = await db
    .select({
      volume: sql<number>`coalesce(sum(coalesce(${trades.giveValueUsd},0) + coalesce(${trades.receiveValueUsd},0)), 0)`,
    })
    .from(trades)
    .where(and(eq(trades.status, "completed"), gte(trades.settledAt, dayAgo)));

  const [counts] = await db
    .select({
      completed: sql<number>`count(*) filter (where ${trades.status} = 'completed')`,
      active: sql<number>`count(*) filter (where ${trades.status} = 'active')`,
    })
    .from(trades);

  const [walletCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(wallets);

  const stats: ProtocolStats = {
    tvlUsd: Number(tvlRow?.tvl ?? 0),
    volume24hUsd: Number(volumeRow?.volume ?? 0),
    completedTrades: Number(counts?.completed ?? 0),
    activeTrades: Number(counts?.active ?? 0),
    uniqueWallets: Number(walletCount?.count ?? 0),
  };

  await db
    .insert(protocolStats)
    .values({
      id: 1,
      tvlUsd: stats.tvlUsd,
      volume24hUsd: stats.volume24hUsd,
      completedTrades: stats.completedTrades,
      activeTrades: stats.activeTrades,
      uniqueWallets: stats.uniqueWallets,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: protocolStats.id,
      set: {
        tvlUsd: stats.tvlUsd,
        volume24hUsd: stats.volume24hUsd,
        completedTrades: stats.completedTrades,
        activeTrades: stats.activeTrades,
        uniqueWallets: stats.uniqueWallets,
        updatedAt: new Date(),
      },
    });

  broadcast("stats.updated", stats);
}

export function startJobs(): void {
  const run = async () => {
    try {
      await sweepExpired();
      await recomputeReputation();
      await refreshStats();
    } catch (e) {
      console.error("[jobs] error:", e);
    }
  };
  void run();
  setInterval(run, JOBS_INTERVAL_MS);
  console.log(`[jobs] expiry/reputation/stats sweeps every ${JOBS_INTERVAL_MS / 1000}s`);
}
