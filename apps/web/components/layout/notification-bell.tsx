"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useWallet } from "@solana/wallet-adapter-react";
import { AnimatePresence, motion } from "framer-motion";
import { relativeTime, type NotificationItem } from "@bazaarfi/shared";
import { useWsEvent } from "@/lib/ws/provider";
import { cn } from "@/lib/cn";

async function fetchNotifications(wallet: string): Promise<NotificationItem[]> {
  const res = await fetch(`/api/notifications?wallet=${wallet}&limit=20`);
  if (!res.ok) throw new Error("Failed to load notifications");
  const json = (await res.json()) as { items: NotificationItem[] };
  return json.items;
}

export function NotificationBell() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data: notifications = [] } = useQuery({
    queryKey: ["notifications", wallet],
    queryFn: () => fetchNotifications(wallet!),
    enabled: !!wallet,
    refetchInterval: 60_000,
  });

  useWsEvent(["notification"], (env) => {
    const item = env.data as NotificationItem;
    if (item.wallet !== wallet) return;
    queryClient.setQueryData<NotificationItem[]>(["notifications", wallet], (prev) => [
      item,
      ...(prev ?? []).slice(0, 19),
    ]);
  });

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const unread = notifications.filter((n) => !n.read).length;

  const markAllRead = async () => {
    if (!wallet || unread === 0) return;
    queryClient.setQueryData<NotificationItem[]>(["notifications", wallet], (prev) =>
      (prev ?? []).map((n) => ({ ...n, read: true }))
    );
    await fetch("/api/notifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet, action: "mark_all_read" }),
    });
  };

  if (!wallet) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        className="relative flex size-10 items-center justify-center rounded-xl border border-edge bg-white/[0.03] text-fg-muted transition-colors hover:border-edge-strong hover:text-fg"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
          <path
            d="M8 1.5A4.5 4.5 0 003.5 6v2.6L2.3 11a.7.7 0 00.62 1h10.16a.7.7 0 00.62-1l-1.2-2.4V6A4.5 4.5 0 008 1.5zM6.5 13.5a1.5 1.5 0 003 0"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-accent text-[9px] font-bold text-black">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-edge-strong bg-bg-overlay shadow-dialog"
          >
            <div className="flex items-center justify-between border-b border-edge px-4 py-3">
              <h3 className="text-[13px] font-semibold text-fg">Notifications</h3>
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-[12px] text-accent-bright hover:underline"
                >
                  Mark all read
                </button>
              )}
            </div>
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-fg-subtle">
                  No notifications yet. Trade activity will show up here.
                </p>
              ) : (
                notifications.map((n) => (
                  <Link
                    key={n.id}
                    href={n.tradeAddress ? `/trade/${n.tradeAddress}` : "/activity"}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "block border-b border-edge px-4 py-3 transition-colors last:border-b-0 hover:bg-white/[0.03]",
                      !n.read && "bg-accent-subtle/40"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-medium text-fg">{n.title}</p>
                      <span className="shrink-0 text-[11px] text-fg-faint">
                        {relativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] leading-5 text-fg-muted">{n.body}</p>
                  </Link>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
