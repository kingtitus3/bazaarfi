export const CLUSTER = process.env.NEXT_PUBLIC_CLUSTER ?? "devnet";

export const RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ??
  (CLUSTER === "devnet"
    ? "https://api.devnet.solana.com"
    : "https://api.mainnet-beta.solana.com");

export const WS_PORT = Number(process.env.INDEXER_WS_PORT ?? 8788);

export const HELIUS_API_KEY = process.env.HELIUS_API_KEY;

export function heliusConfigured(): boolean {
  return !!HELIUS_API_KEY && HELIUS_API_KEY !== "your-helius-api-key";
}

export function heliusRpcUrl(): string {
  const subdomain = CLUSTER === "mainnet-beta" ? "mainnet" : "devnet";
  return `https://${subdomain}.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;
}

/** Poll cadence for new program signatures. */
export const POLL_INTERVAL_MS = 3_000;
/** Cadence for stats / reputation / expiry sweeps. */
export const JOBS_INTERVAL_MS = 30_000;
