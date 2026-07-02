import type { Metadata } from "next";
import { ActivityFeed } from "@/components/activity/activity-feed";
import { LiveDot } from "@/components/activity/live-dot";

export const metadata: Metadata = {
  title: "Activity",
  description: "Real-time feed of every trade event on BazaarFi.",
};

export default function ActivityPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-fg">Activity</h1>
          <p className="mt-1.5 text-sm text-fg-muted">
            Every trade event across the protocol, as it happens.
          </p>
        </div>
        <LiveDot />
      </header>
      <ActivityFeed />
    </div>
  );
}
