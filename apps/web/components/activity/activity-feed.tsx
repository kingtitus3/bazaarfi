"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  formatUsd,
  relativeTime,
  shortAddress,
  type ActivityItem,
  type Paginated,
} from "@bazaarfi/shared";
import { useWsEvent } from "@/lib/ws/provider";
import { explorerUrl } from "@/lib/env";
import { AssetThumb } from "@/components/trade/asset-thumb";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";

const kindMeta: Record<
  ActivityItem["kind"],
  { label: string; dot: string }
> = {
  trade_created: { label: "created a trade", dot: "bg-fg-subtle" },
  trade_activated: { label: "published a trade", dot: "bg-accent" },
  trade_accepted: { label: "settled a trade", dot: "bg-accent-bright" },
  trade_cancelled: { label: "cancelled a trade", dot: "bg-fg-faint" },
  trade_expired: { label: "let a trade expire", dot: "bg-warning" },
  counter_offer: { label: "sent a counter offer", dot: "bg-accent" },
};

async function fetchActivity(opts: {
  before?: string;
  wallet?: string;
}): Promise<Paginated<ActivityItem>> {
  const params = new URLSearchParams({ limit: "30" });
  if (opts.before) params.set("before", opts.before);
  if (opts.wallet) params.set("wallet", opts.wallet);
  const res = await fetch(`/api/activity?${params}`);
  if (!res.ok) throw new Error("Failed to load activity");
  return res.json();
}

function ActivityRow({ item, index }: { item: ActivityItem; index: number }) {
  const meta = kindMeta[item.kind];
  const preview = [...(item.trade?.give ?? []), ...(item.trade?.receive ?? [])].slice(0, 4);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, delay: Math.min(index * 0.03, 0.3) }}
    >
      <Link
        href={`/trade/${item.tradeAddress}`}
        className="glass flex items-center gap-4 rounded-xl px-4 py-3 transition-colors hover:border-edge-strong"
      >
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", meta.dot)} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] text-fg">
            <span className="font-mono text-fg-muted">{shortAddress(item.actor)}</span>{" "}
            {meta.label}
            {item.counterparty && (
              <>
                {" with "}
                <span className="font-mono text-fg-muted">
                  {shortAddress(item.counterparty)}
                </span>
              </>
            )}
          </p>
          <p className="mt-0.5 text-[12px] text-fg-subtle">{relativeTime(item.createdAt)}</p>
        </div>
        {preview.length > 0 && (
          <div className="hidden shrink-0 -space-x-2 sm:flex">
            {preview.map((asset, i) => (
              <div key={i} className="size-8 overflow-hidden rounded-lg ring-2 ring-bg">
                <AssetThumb asset={asset} size="sm" className="size-8" />
              </div>
            ))}
          </div>
        )}
        <div className="shrink-0 text-right">
          {item.valueUsd !== null && (
            <p className="font-mono text-[14px] font-semibold tabular-nums text-fg">
              {formatUsd(item.valueUsd, true)}
            </p>
          )}
          {item.signature && (
            <span
              role="link"
              tabIndex={0}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                window.open(explorerUrl("tx", item.signature!), "_blank", "noopener");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  window.open(explorerUrl("tx", item.signature!), "_blank", "noopener");
                }
              }}
              className="text-[12px] text-accent-bright hover:underline"
            >
              tx ↗
            </span>
          )}
        </div>
      </Link>
    </motion.li>
  );
}

export function ActivityFeed({ wallet }: { wallet?: string }) {
  const queryClient = useQueryClient();

  const query = useInfiniteQuery({
    queryKey: ["activity", wallet ?? "all"],
    queryFn: ({ pageParam }) => fetchActivity({ before: pageParam, wallet }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 5_000,
  });

  useWsEvent("*", () => {
    queryClient.invalidateQueries({ queryKey: ["activity"] });
  });

  const items = useMemo(
    () => query.data?.pages.flatMap((p) => p.items) ?? [],
    [query.data]
  );

  if (query.isLoading) {
    return (
      <ul className="space-y-2.5">
        {Array.from({ length: 8 }).map((_, i) => (
          <li key={i}>
            <Skeleton className="h-16 rounded-xl" />
          </li>
        ))}
      </ul>
    );
  }

  if (items.length === 0) {
    return (
      <div className="glass rounded-2xl py-16 text-center">
        <p className="text-sm text-fg-muted">No activity yet.</p>
        <p className="mt-1 text-[13px] text-fg-subtle">
          Every trade created, settled, cancelled, or countered shows up here in
          real time.
        </p>
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-2.5">
        <AnimatePresence initial={false}>
          {items.map((item, i) => (
            <ActivityRow key={item.id} item={item} index={i} />
          ))}
        </AnimatePresence>
      </ul>
      {query.hasNextPage && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="secondary"
            onClick={() => query.fetchNextPage()}
            loading={query.isFetchingNextPage}
          >
            Load more
          </Button>
        </div>
      )}
    </>
  );
}
