"use client";

import { useMemo } from "react";
import { useAnchorWallet, useConnection } from "@solana/wallet-adapter-react";
import { BazaarFiClient } from "@bazaarfi/sdk";

/** BazaarFi program client bound to the connected wallet (read-only if none). */
export function useBazaarFiClient(): BazaarFiClient {
  const { connection } = useConnection();
  const wallet = useAnchorWallet();
  return useMemo(
    () => new BazaarFiClient(connection, wallet as never),
    [connection, wallet]
  );
}
