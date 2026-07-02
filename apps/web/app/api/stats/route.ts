import { NextResponse } from "next/server";
import { getStats } from "@bazaarfi/db";

export async function GET() {
  const stats = await getStats();
  return NextResponse.json(stats, {
    headers: { "Cache-Control": "public, s-maxage=5, stale-while-revalidate=15" },
  });
}
