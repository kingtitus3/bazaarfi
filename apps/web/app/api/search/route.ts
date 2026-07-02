import { NextRequest, NextResponse } from "next/server";
import { searchQuerySchema } from "@bazaarfi/shared";
import { searchAll } from "@bazaarfi/db";

export async function GET(req: NextRequest) {
  const parsed = searchQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }
  const results = await searchAll(parsed.data.q, parsed.data.limit);
  return NextResponse.json(
    { results },
    { headers: { "Cache-Control": "public, s-maxage=10" } }
  );
}
