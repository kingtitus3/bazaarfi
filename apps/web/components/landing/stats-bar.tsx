"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatUsd, type ProtocolStats } from "@bazaarfi/shared";
import { StatTicker } from "@/components/ui/stat-ticker";
import { useWs, useWsEvent } from "@/lib/ws/provider";

async function fetchStats(): Promise<ProtocolStats> {
  const res = await fetch("/api/stats");
  if (!res.ok) throw new Error("Failed to load stats");
  return res.json();
}

export function StatsBar({ initial }: { initial: ProtocolStats }) {
  const queryClient = useQueryClient();
  const { connected } = useWs();

  const { data: stats = initial } = useQuery({
    queryKey: ["stats"],
    queryFn: fetchStats,
    initialData: initial,
    refetchInterval: connected ? false : 30_000,
  });

  useWsEvent(["stats.updated"], (env) => {
    queryClient.setQueryData(["stats"], env.data as ProtocolStats);
  });

  const items = [
    { label: "Total Value Locked", value: stats.tvlUsd, usd: true },
    { label: "24h Volume", value: stats.volume24hUsd, usd: true },
    { label: "Completed Trades", value: stats.completedTrades, usd: false },
    { label: "Active Trades", value: stats.activeTrades, usd: false },
    { label: "Traders", value: stats.uniqueWallets, usd: false },
  ] as const;

  return (
    <section aria-label="Protocol statistics" className="border-b border-edge bg-bg-elevated/50">
      <div className="mx-auto grid max-w-[1440px] grid-cols-2 gap-px sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <div key={item.label} className="px-6 py-5 text-center sm:text-left">
            <p className="text-[12px] font-medium uppercase tracking-wider text-fg-faint">
              {item.label}
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-fg sm:text-2xl">
              <StatTicker
                value={item.value}
                format={item.usd ? (n) => formatUsd(n, true) : undefined}
              />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
