import "server-only";

const HELIUS_API_KEY = process.env.HELIUS_API_KEY;

/**
 * DAS queries run against the same cluster the program is deployed to, so the
 * portfolio users trade from is always the one the program can actually
 * escrow. Flipping NEXT_PUBLIC_CLUSTER to mainnet-beta moves everything over.
 */
const CLUSTER = process.env.NEXT_PUBLIC_CLUSTER ?? "devnet";

export function heliusConfigured(): boolean {
  return !!HELIUS_API_KEY && HELIUS_API_KEY !== "your-helius-api-key";
}

export function heliusRpcUrl(): string {
  if (!heliusConfigured()) {
    throw new Error(
      "HELIUS_API_KEY is not configured — set it in .env to enable portfolio and asset metadata"
    );
  }
  const subdomain = CLUSTER === "mainnet-beta" ? "mainnet" : "devnet";
  return `https://${subdomain}.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;
}

let requestId = 0;

export async function heliusRpc<T>(method: string, params: unknown): Promise<T> {
  const res = await fetch(heliusRpcUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++requestId, method, params }),
    next: { revalidate: 30 },
  });
  if (!res.ok) {
    throw new Error(`Helius RPC error: ${res.status} ${res.statusText}`);
  }
  const json = (await res.json()) as { result?: T; error?: { message: string } };
  if (json.error) throw new Error(`Helius RPC error: ${json.error.message}`);
  return json.result as T;
}
