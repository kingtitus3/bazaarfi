import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { solanaAddress } from "@bazaarfi/shared";
import { getWalletReputation, listTrades, listWalletTrades } from "@bazaarfi/db";
import { WalletProfile } from "@/components/wallet/wallet-profile";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ address: string }>;
}): Promise<Metadata> {
  const { address } = await params;
  return {
    title: `Wallet ${address.slice(0, 4)}…${address.slice(-4)}`,
    description: "Trader profile and reputation on BazaarFi.",
  };
}

export default async function WalletPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  if (!solanaAddress.safeParse(address).success) notFound();

  const [reputation, open, all] = await Promise.all([
    getWalletReputation(address),
    listTrades({ maker: address, limit: 24, sort: "newest", verifiedOnly: false }),
    listWalletTrades(address),
  ]);
  const completed = all.filter((t) => t.status === "completed").slice(0, 12);

  return (
    <WalletProfile
      address={address}
      reputation={reputation}
      openTrades={open.items}
      completedTrades={completed}
    />
  );
}
