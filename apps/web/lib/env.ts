export const CLUSTER =
  (process.env.NEXT_PUBLIC_CLUSTER as "devnet" | "mainnet-beta") ?? "devnet";

export const CLUSTER_RPC_URL =
  process.env.NEXT_PUBLIC_RPC_URL ??
  (CLUSTER === "devnet"
    ? "https://api.devnet.solana.com"
    : "https://api.mainnet-beta.solana.com");

export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8788";

export const EXPLORER_BASE = "https://solscan.io";

export function explorerUrl(kind: "tx" | "account" | "token", id: string): string {
  const path = kind === "tx" ? "tx" : kind === "token" ? "token" : "account";
  const suffix = CLUSTER === "devnet" ? "?cluster=devnet" : "";
  return `${EXPLORER_BASE}/${path}/${id}${suffix}`;
}
