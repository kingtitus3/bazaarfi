import type { Metadata } from "next";
import { PortfolioView } from "@/components/portfolio/portfolio-view";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Your assets, trades, counters, favorites, and history on BazaarFi.",
};

export default function PortfolioPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-3xl font-semibold tracking-tight text-fg">Portfolio</h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Everything you hold and everything you&apos;ve traded, in one place.
        </p>
      </header>
      <PortfolioView />
    </div>
  );
}
