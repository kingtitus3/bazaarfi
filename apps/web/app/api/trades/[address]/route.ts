import { NextRequest, NextResponse } from "next/server";
import { solanaAddress } from "@bazaarfi/shared";
import { getCounterOffers, getTrade } from "@bazaarfi/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  const { address } = await params;
  if (!solanaAddress.safeParse(address).success) {
    return NextResponse.json({ error: "Invalid trade address" }, { status: 400 });
  }
  const trade = await getTrade(address);
  if (!trade) {
    return NextResponse.json({ error: "Trade not found" }, { status: 404 });
  }
  const counterOffers = await getCounterOffers(address);
  return NextResponse.json({ trade, counterOffers });
}
