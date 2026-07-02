import type { Metadata } from "next";
import { Suspense } from "react";
import { CreateTradeBuilder } from "@/components/create/create-trade-builder";

export const metadata: Metadata = {
  title: "Create Trade",
  description:
    "Build a custom asset-for-asset trade: NFTs, tokens, SOL, and bundles, settled atomically on Solana.",
};

export default function CreatePage() {
  return (
    <Suspense>
      <CreateTradeBuilder />
    </Suspense>
  );
}
