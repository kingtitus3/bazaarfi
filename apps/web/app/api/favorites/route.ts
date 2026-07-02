import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { favoriteBodySchema, solanaAddress } from "@bazaarfi/shared";
import { db, schema } from "@bazaarfi/db";
import { getTradesByAddresses } from "@bazaarfi/db";

export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet");
  if (!wallet || !solanaAddress.safeParse(wallet).success) {
    return NextResponse.json({ error: "Invalid wallet" }, { status: 400 });
  }
  const rows = await db
    .select()
    .from(schema.favorites)
    .where(eq(schema.favorites.wallet, wallet))
    .orderBy(desc(schema.favorites.createdAt));
  const trades = await getTradesByAddresses(rows.map((r) => r.tradeAddress));
  return NextResponse.json({
    items: trades,
    addresses: rows.map((r) => r.tradeAddress),
  });
}

export async function POST(req: NextRequest) {
  const parsed = favoriteBodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  await db
    .insert(schema.favorites)
    .values({ wallet: parsed.data.wallet, tradeAddress: parsed.data.tradeAddress })
    .onConflictDoNothing();
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const parsed = favoriteBodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  await db
    .delete(schema.favorites)
    .where(
      and(
        eq(schema.favorites.wallet, parsed.data.wallet),
        eq(schema.favorites.tradeAddress, parsed.data.tradeAddress)
      )
    );
  return NextResponse.json({ ok: true });
}
