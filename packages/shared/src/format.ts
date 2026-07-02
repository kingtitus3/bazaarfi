import { LAMPORTS_PER_SOL } from "./constants";

/** Shorten a Solana address for display: "Bz9f…3sh". */
export function shortAddress(address: string, chars = 4): string {
  if (address.length <= chars * 2 + 1) return address;
  return `${address.slice(0, chars)}…${address.slice(-chars)}`;
}

/** Format a raw base-unit amount using its decimals, trimming trailing zeros. */
export function formatAmount(raw: string, decimals: number, maxFraction = 4): string {
  const value = BigInt(raw);
  if (decimals === 0) return value.toLocaleString("en-US");
  const base = BigInt(10) ** BigInt(decimals);
  const whole = value / base;
  const frac = value % base;
  if (frac === BigInt(0)) return whole.toLocaleString("en-US");
  const fracStr = frac.toString().padStart(decimals, "0").slice(0, maxFraction).replace(/0+$/, "");
  return fracStr.length > 0
    ? `${whole.toLocaleString("en-US")}.${fracStr}`
    : whole.toLocaleString("en-US");
}

export function formatSol(lamports: string | number | bigint, maxFraction = 4): string {
  return formatAmount(BigInt(lamports).toString(), 9, maxFraction);
}

export function formatUsd(value: number, compact = false): string {
  if (compact && Math.abs(value) >= 1_000) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value < 1 ? 4 : 2,
  }).format(value);
}

export function solToLamports(sol: number): bigint {
  return BigInt(Math.round(sol * LAMPORTS_PER_SOL));
}

/** Human relative time: "3m ago", "in 2h", "12d ago". */
export function relativeTime(iso: string | Date, now: Date = new Date()): string {
  const then = typeof iso === "string" ? new Date(iso) : iso;
  const diffMs = then.getTime() - now.getTime();
  const abs = Math.abs(diffMs);
  const units: Array<[number, string]> = [
    [1000 * 60 * 60 * 24 * 365, "y"],
    [1000 * 60 * 60 * 24 * 30, "mo"],
    [1000 * 60 * 60 * 24, "d"],
    [1000 * 60 * 60, "h"],
    [1000 * 60, "m"],
    [1000, "s"],
  ];
  for (const [ms, label] of units) {
    if (abs >= ms) {
      const n = Math.floor(abs / ms);
      return diffMs > 0 ? `in ${n}${label}` : `${n}${label} ago`;
    }
  }
  return "now";
}

/** Countdown parts for expiry rings. */
export function countdownParts(expiresAt: string | Date, now: Date = new Date()) {
  const end = typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt;
  const total = Math.max(0, end.getTime() - now.getTime());
  const days = Math.floor(total / 86_400_000);
  const hours = Math.floor((total % 86_400_000) / 3_600_000);
  const minutes = Math.floor((total % 3_600_000) / 60_000);
  const seconds = Math.floor((total % 60_000) / 1000);
  return { total, days, hours, minutes, seconds, expired: total === 0 };
}
