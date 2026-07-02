import { PublicKey } from "@solana/web3.js";
import { BAZAARFI_PROGRAM_ID } from "@bazaarfi/shared";

export const PROGRAM_ID = new PublicKey(BAZAARFI_PROGRAM_ID);

export const TRADE_SEED = "trade";
export const CONFIG_SEED = "config";
export const VAULT_AUTHORITY_SEED = "vault";
