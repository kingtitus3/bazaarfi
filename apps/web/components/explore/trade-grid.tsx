"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import type { TradeSummary } from "@bazaarfi/shared";
import { TradeCard } from "@/components/trade/trade-card";
import { TradeCardSkeleton } from "@/components/ui/skeleton";

const ROW_HEIGHT = 372;
const GAP = 16;

/** Windowed, responsive trade grid: rows are virtualized, columns adapt. */
export function TradeGrid({
  trades,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
  isLoading,
}: {
  trades: TradeSummary[];
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => void;
  isLoading: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(3);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const compute = () => {
      const width = el.clientWidth;
      setColumns(width >= 1120 ? 4 : width >= 840 ? 3 : width >= 560 ? 2 : 1);
    };
    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo(() => {
    const out: TradeSummary[][] = [];
    for (let i = 0; i < trades.length; i += columns) {
      out.push(trades.slice(i, i + columns));
    }
    return out;
  }, [trades, columns]);

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: () => ROW_HEIGHT + GAP,
    overscan: 3,
    scrollMargin: containerRef.current?.offsetTop ?? 0,
  });

  // Infinite loading: pull the next page as the tail row approaches.
  const virtualItems = virtualizer.getVirtualItems();
  useEffect(() => {
    const last = virtualItems[virtualItems.length - 1];
    if (!last) return;
    if (last.index >= rows.length - 2 && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [virtualItems, rows.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <TradeCardSkeleton key={i} />
        ))}
      </div>
    );
  }

  if (trades.length === 0) {
    return (
      <div className="glass flex flex-col items-center rounded-2xl py-20 text-center" ref={containerRef}>
        <p className="text-sm text-fg-muted">No trades match these filters.</p>
        <p className="mt-1 text-[13px] text-fg-subtle">
          Try widening your filters, or create the trade you want to see.
        </p>
      </div>
    );
  }

  return (
    <div ref={containerRef}>
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualItems.map((virtualRow) => (
          <div
            key={virtualRow.key}
            className="absolute left-0 top-0 grid w-full gap-4"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
            }}
          >
            {rows[virtualRow.index]?.map((trade) => (
              <TradeCard key={trade.address} trade={trade} />
            ))}
          </div>
        ))}
      </div>
      {isFetchingNextPage && (
        <div className="grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: columns }).map((_, i) => (
            <TradeCardSkeleton key={i} />
          ))}
        </div>
      )}
    </div>
  );
}
