import { NextRequest, NextResponse } from "next/server";
import { exploreQuerySchema } from "@bazaarfi/shared";
import { listTrades } from "@bazaarfi/db";

export async function GET(req: NextRequest) {
  const parsed = exploreQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query", details: parsed.error.flatten() },
      { status: 400 }
    );
  }
  const result = await listTrades(parsed.data);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=30" },
  });
}
