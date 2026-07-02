import { Connection, PublicKey } from "@solana/web3.js";
import { BorshCoder, EventParser } from "@coral-xyz/anchor";
import { eq } from "drizzle-orm";
import { db, schema } from "@bazaarfi/db";
import { BazaarFiClient, PROGRAM_ID } from "@bazaarfi/sdk";
import { POLL_INTERVAL_MS, RPC_URL } from "../env";
import { applyEvent, type ChainEvent } from "./apply";

const CURSOR_ID = "bazaarfi-program";

async function loadCursor(): Promise<string | null> {
  const [row] = await db
    .select()
    .from(schema.indexerCursors)
    .where(eq(schema.indexerCursors.id, CURSOR_ID))
    .limit(1);
  return row?.lastSignature ?? null;
}

async function saveCursor(signature: string): Promise<void> {
  await db
    .insert(schema.indexerCursors)
    .values({ id: CURSOR_ID, lastSignature: signature, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: schema.indexerCursors.id,
      set: { lastSignature: signature, updatedAt: new Date() },
    });
}

export async function startPoller(): Promise<void> {
  const connection = new Connection(RPC_URL, "confirmed");
  const client = new BazaarFiClient(connection);
  const parser = new EventParser(PROGRAM_ID, new BorshCoder(client.program.idl));

  let cursor = await loadCursor();
  console.log(`[ingest] polling ${PROGRAM_ID.toBase58()} on ${RPC_URL}`);
  console.log(`[ingest] cursor: ${cursor ?? "none (starting fresh)"}`);

  const tick = async () => {
    try {
      // Newest-first; collect until we hit the cursor, then apply oldest-first.
      const signatures = await connection.getSignaturesForAddress(
        PROGRAM_ID,
        { until: cursor ?? undefined, limit: 200 },
        "confirmed"
      );
      if (signatures.length === 0) return;

      for (const info of [...signatures].reverse()) {
        if (info.err) {
          cursor = info.signature;
          await saveCursor(cursor);
          continue;
        }
        const tx = await connection.getTransaction(info.signature, {
          commitment: "confirmed",
          maxSupportedTransactionVersion: 0,
        });
        const logs = tx?.meta?.logMessages ?? [];
        const events: ChainEvent[] = [];
        for (const event of parser.parseLogs(logs)) {
          events.push({
            name: event.name,
            data: event.data as Record<string, any>,
            signature: info.signature,
            slot: info.slot,
            blockTime: info.blockTime ?? null,
          });
        }
        for (const event of events) {
          try {
            await applyEvent(client, event);
          } catch (e) {
            console.error(`[ingest] failed to apply ${event.name} in ${info.signature}:`, e);
          }
        }
        cursor = info.signature;
        await saveCursor(cursor);
      }
    } catch (e) {
      console.error("[ingest] poll error:", e);
    }
  };

  await tick();
  setInterval(tick, POLL_INTERVAL_MS);
}
