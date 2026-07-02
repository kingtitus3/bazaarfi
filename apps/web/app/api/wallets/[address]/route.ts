import { NextRequest, NextResponse } from "next/server";
import { solanaAddress } from "@bazaarfi/shared";
import { getWalletReputation, listTrades } from "@bazaarfi/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  const { address } = await params;
  if (!solanaAddress.safeParse(address).success) {
    return NextResponse.json({ error: "Invalid wallet address" }, { status: 400 });
  }
  const [reputation, openTrades] = await Promise.all([
    getWalletReputation(address),
    listTrades({
      maker: address,
      limit: 24,
      sort: "newest",
      verifiedOnly: false,
    }),
  ]);
  return NextResponse.json({ reputation, openTrades });
}
