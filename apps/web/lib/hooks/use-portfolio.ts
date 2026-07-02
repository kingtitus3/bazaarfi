"use client";

import { useQuery } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import type { Portfolio } from "@bazaarfi/shared";

export class PortfolioError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

async function fetchPortfolio(address: string): Promise<Portfolio> {
  const res = await fetch(`/api/portfolio/${address}`);
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new PortfolioError(body?.error ?? "Failed to load portfolio", res.status);
  }
  return res.json();
}

export function usePortfolio(address?: string | null) {
  const { publicKey } = useWallet();
  const target = address ?? publicKey?.toBase58();
  return useQuery({
    queryKey: ["portfolio", target],
    queryFn: () => fetchPortfolio(target!),
    enabled: !!target,
    staleTime: 30_000,
    retry: (count, error) =>
      error instanceof PortfolioError && error.status === 503 ? false : count < 2,
  });
}
