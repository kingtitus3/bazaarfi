import { Buffer } from "buffer";
import { PublicKey } from "@solana/web3.js";
import { CONFIG_SEED, PROGRAM_ID, TRADE_SEED } from "./constants";

/** Derive the Trade PDA for a maker + u64 seed. */
export function deriveTradePda(maker: PublicKey, seed: bigint): [PublicKey, number] {
  const seedBuf = Buffer.alloc(8);
  seedBuf.writeBigUInt64LE(seed);
  return PublicKey.findProgramAddressSync(
    [Buffer.from(TRADE_SEED), maker.toBuffer(), seedBuf],
    PROGRAM_ID
  );
}

/** Derive the global Config PDA. */
export function deriveConfigPda(): [PublicKey, number] {
  return PublicKey.findProgramAddressSync([Buffer.from(CONFIG_SEED)], PROGRAM_ID);
}
