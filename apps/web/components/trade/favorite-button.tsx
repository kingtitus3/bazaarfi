"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/cn";
import { useToast } from "@/components/ui/toast";
import { Tooltip } from "@/components/ui/tooltip";

async function fetchFavoriteAddresses(wallet: string): Promise<string[]> {
  const res = await fetch(`/api/favorites?wallet=${wallet}`);
  if (!res.ok) return [];
  const json = (await res.json()) as { addresses: string[] };
  return json.addresses;
}

export function useFavorites() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58();
  return useQuery({
    queryKey: ["favorites", wallet],
    queryFn: () => fetchFavoriteAddresses(wallet!),
    enabled: !!wallet,
  });
}

export function FavoriteButton({
  tradeAddress,
  className,
}: {
  tradeAddress: string;
  className?: string;
}) {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: favorites = [] } = useFavorites();
  const favorited = favorites.includes(tradeAddress);

  const mutation = useMutation({
    mutationFn: async (next: boolean) => {
      const res = await fetch("/api/favorites", {
        method: next ? "POST" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wallet, tradeAddress }),
      });
      if (!res.ok) throw new Error("Failed to update favorite");
    },
    onMutate: async (next) => {
      await queryClient.cancelQueries({ queryKey: ["favorites", wallet] });
      const prev = queryClient.getQueryData<string[]>(["favorites", wallet]);
      queryClient.setQueryData<string[]>(["favorites", wallet], (old = []) =>
        next ? [...old, tradeAddress] : old.filter((a) => a !== tradeAddress)
      );
      return { prev };
    },
    onError: (_err, _next, ctx) => {
      queryClient.setQueryData(["favorites", wallet], ctx?.prev);
      toast({ kind: "error", title: "Could not update favorite" });
    },
  });

  const toggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!wallet) {
      toast({ kind: "info", title: "Connect a wallet to favorite trades" });
      return;
    }
    mutation.mutate(!favorited);
  };

  return (
    <Tooltip label={favorited ? "Remove favorite" : "Favorite"}>
      <motion.button
        whileTap={{ scale: 0.85 }}
        onClick={toggle}
        aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
        aria-pressed={favorited}
        className={cn(
          "flex size-8 items-center justify-center rounded-lg border border-edge bg-black/40 backdrop-blur transition-colors hover:border-edge-strong",
          favorited ? "text-accent-bright" : "text-fg-subtle hover:text-fg",
          className
        )}
      >
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
          <path
            d="M8 13.8l-.9-.8C3.6 9.9 1.5 8 1.5 5.6 1.5 3.7 3 2.2 4.9 2.2c1.1 0 2.2.5 2.9 1.4a3.8 3.8 0 013-1.4c1.9 0 3.4 1.5 3.4 3.4 0 2.4-2.1 4.3-5.6 7.4l-.6.8z"
            fill={favorited ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.3"
          />
        </svg>
      </motion.button>
    </Tooltip>
  );
}
