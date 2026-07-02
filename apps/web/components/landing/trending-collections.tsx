"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { formatUsd } from "@bazaarfi/shared";
import { VerifiedMark } from "@/components/ui/verified-mark";

export interface TrendingCollection {
  id: string;
  name: string;
  image: string | null;
  verified: boolean;
  floorPriceUsd: number | null;
  volumeUsd: number;
  tradeCount: number;
}

export function TrendingCollections({ collections }: { collections: TrendingCollection[] }) {
  if (collections.length === 0) return null;

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
      <h2 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
        Trending Collections
      </h2>
      <p className="mt-1.5 text-sm text-fg-subtle">
        The most-traded collections on BazaarFi right now.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
        {collections.map((c, i) => (
          <motion.div
            key={c.id}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.4, delay: i * 0.05 }}
          >
            <Link
              href={`/explore?collection=${c.id}`}
              className="glass block rounded-2xl p-3 transition-all duration-300 hover:-translate-y-0.5 hover:border-accent-edge"
            >
              <div className="relative aspect-square overflow-hidden rounded-xl bg-surface">
                {c.image ? (
                  <Image
                    src={c.image}
                    alt={c.name}
                    fill
                    sizes="(max-width: 640px) 45vw, 160px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center font-mono text-lg text-fg-subtle">
                    {c.name.slice(0, 2)}
                  </div>
                )}
              </div>
              <p className="mt-2.5 flex items-center gap-1 truncate text-[13px] font-medium text-fg">
                <span className="truncate">{c.name}</span>
                {c.verified && <VerifiedMark size={12} />}
              </p>
              <p className="mt-0.5 text-[12px] text-fg-subtle">
                {c.floorPriceUsd !== null
                  ? `Floor ${formatUsd(c.floorPriceUsd, true)}`
                  : `${c.tradeCount} trades`}
              </p>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
