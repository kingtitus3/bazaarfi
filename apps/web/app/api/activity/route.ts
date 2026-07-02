import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { solanaAddress } from "@bazaarfi/shared";
import { listActivity } from "@bazaarfi/db";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(40),
  before: z.coerce.number().int().positive().optional(),
  wallet: solanaAddress.optional(),
});

export async function GET(req: NextRequest) {
  const parsed = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }
  const result = await listActivity(parsed.data);
  return NextResponse.json(result, {
    headers: { "Cache-Control": "public, s-maxage=3" },
  });
}
