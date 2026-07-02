import { NextRequest, NextResponse } from "next/server";
import { solanaAddress } from "@bazaarfi/shared";
import { getTokenPrices } from "@/lib/prices";

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("mints") ?? "";
  const mints = raw.split(",").filter((m) => solanaAddress.safeParse(m).success);
  if (mints.length === 0 || mints.length > 100) {
    return NextResponse.json(
      { error: "Provide 1-100 valid mints (comma-separated)" },
      { status: 400 }
    );
  }
  const prices = await getTokenPrices(mints);
  return NextResponse.json(
    { prices: Object.fromEntries(prices) },
    { headers: { "Cache-Control": "public, s-maxage=30" } }
  );
}
