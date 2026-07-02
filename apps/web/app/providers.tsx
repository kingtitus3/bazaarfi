"use client";

import { useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { CLUSTER_RPC_URL } from "@/lib/env";
import { ToastProvider } from "@/components/ui/toast";
import { CommandPalette } from "@/components/layout/command-palette";
import { WsProvider } from "@/lib/ws/provider";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: false,
            retry: 2,
          },
        },
      })
  );

  // Wallet Standard wallets (Phantom, Solflare, Backpack…) self-register;
  // an empty adapter list picks them all up automatically.
  const wallets = useMemo(() => [], []);

  return (
    <QueryClientProvider client={queryClient}>
      <ConnectionProvider endpoint={CLUSTER_RPC_URL}>
        <WalletProvider wallets={wallets} autoConnect>
          <WsProvider>
            <ToastProvider>
              {children}
              <CommandPalette />
            </ToastProvider>
          </WsProvider>
        </WalletProvider>
      </ConnectionProvider>
    </QueryClientProvider>
  );
}
