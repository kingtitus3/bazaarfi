"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import type { TradeSummary } from "@bazaarfi/shared";
import { TradeCard } from "@/components/trade/trade-card";

export function TradeRail({
  title,
  subtitle,
  trades,
  href,
  emptyMessage,
}: {
  title: string;
  subtitle?: string;
  trades: TradeSummary[];
  href: string;
  emptyMessage: string;
}) {
  return (
    <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
            {title}
          </h2>
          {subtitle && <p className="mt-1.5 text-sm text-fg-subtle">{subtitle}</p>}
        </div>
        <Link
          href={href}
          className="shrink-0 text-sm font-medium text-accent-bright transition-colors hover:text-accent"
        >
          View all →
        </Link>
      </div>

      {trades.length === 0 ? (
        <div className="glass mt-6 flex flex-col items-center justify-center rounded-2xl py-16 text-center">
          <p className="text-sm text-fg-subtle">{emptyMessage}</p>
          <Link
            href="/create"
            className="mt-3 text-sm font-medium text-accent-bright hover:underline"
          >
            Create the first trade →
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {trades.slice(0, 4).map((trade, i) => (
            <motion.div
              key={trade.address}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.5, delay: i * 0.07, ease: [0.25, 1, 0.5, 1] }}
            >
              <TradeCard trade={trade} />
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
