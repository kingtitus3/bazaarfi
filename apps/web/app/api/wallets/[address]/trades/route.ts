import { NextRequest, NextResponse } from "next/server";
import { solanaAddress } from "@bazaarfi/shared";
import { listCountersForWallet, listWalletTrades } from "@bazaarfi/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  const { address } = await params;
  if (!solanaAddress.safeParse(address).success) {
    return NextResponse.json({ error: "Invalid wallet address" }, { status: 400 });
  }
  const [trades, counters] = await Promise.all([
    listWalletTrades(address),
    listCountersForWallet(address),
  ]);
  return NextResponse.json({ trades, counters });
}
