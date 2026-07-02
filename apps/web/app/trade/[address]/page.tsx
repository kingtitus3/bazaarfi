import type { Metadata } from "next";
import { getTrade } from "@bazaarfi/db";
import { TradeDetailsView } from "@/components/trade/trade-details-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ address: string }>;
}): Promise<Metadata> {
  const { address } = await params;
  return {
    title: `Trade ${address.slice(0, 4)}…${address.slice(-4)}`,
    description: "Atomic asset-for-asset trade on BazaarFi.",
  };
}

export default async function TradePage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const trade = await getTrade(address).catch(() => null);
  return <TradeDetailsView address={address} initialTrade={trade} />;
}
