import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { notificationsQuerySchema, solanaAddress } from "@bazaarfi/shared";
import { db, schema } from "@bazaarfi/db";

export async function GET(req: NextRequest) {
  const parsed = notificationsQuerySchema.safeParse(
    Object.fromEntries(req.nextUrl.searchParams)
  );
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid query" }, { status: 400 });
  }
  const { wallet, unreadOnly, limit } = parsed.data;
  const conditions = [eq(schema.notifications.wallet, wallet)];
  if (unreadOnly) conditions.push(eq(schema.notifications.read, false));

  const rows = await db
    .select()
    .from(schema.notifications)
    .where(and(...conditions))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(limit);

  return NextResponse.json({
    items: rows.map((r) => ({
      id: String(r.id),
      wallet: r.wallet,
      kind: r.kind,
      title: r.title,
      body: r.body,
      tradeAddress: r.tradeAddress,
      read: r.read,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

const actionSchema = z.object({
  wallet: solanaAddress,
  action: z.literal("mark_all_read"),
});

export async function POST(req: NextRequest) {
  const parsed = actionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  }
  await db
    .update(schema.notifications)
    .set({ read: true })
    .where(eq(schema.notifications.wallet, parsed.data.wallet));
  return NextResponse.json({ ok: true });
}
