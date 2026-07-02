import { NextRequest, NextResponse } from "next/server";
import { solanaAddress } from "@bazaarfi/shared";
import { getPortfolio } from "@/lib/helius/das";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ address: string }> }
) {
  const { address } = await params;
  if (!solanaAddress.safeParse(address).success) {
    return NextResponse.json({ error: "Invalid wallet address" }, { status: 400 });
  }
  try {
    const portfolio = await getPortfolio(address);
    return NextResponse.json(portfolio, {
      headers: { "Cache-Control": "private, max-age=15" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed to load portfolio";
    const status = message.includes("HELIUS_API_KEY") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
