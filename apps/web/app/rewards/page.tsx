import type { Metadata } from "next";
import { RewardsView } from "@/components/rewards/rewards-view";

export const metadata: Metadata = {
  title: "Rewards",
  description: "Earn reputation and tier status by trading on BazaarFi.",
};

export default function RewardsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-fg">Rewards</h1>
        <p className="mt-1.5 text-sm text-fg-muted">
          Reputation is earned on-chain — every settled trade builds your tier.
        </p>
      </header>
      <RewardsView />
    </div>
  );
}
