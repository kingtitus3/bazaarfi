"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { AnimatePresence, motion } from "framer-motion";
import { shortAddress } from "@bazaarfi/shared";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function WalletButton() {
  const { publicKey, wallets, select, connect, disconnect, connecting, connected, wallet } =
    useWallet();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) {
        setPickerOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const handleSelect = useCallback(
    async (walletName: string) => {
      setPickerOpen(false);
      try {
        const target = wallets.find((w) => w.adapter.name === walletName);
        if (!target) return;
        select(target.adapter.name);
        toast({ kind: "info", title: "Connecting wallet…" });
      } catch (e) {
        toast({
          kind: "error",
          title: "Connection failed",
          body: e instanceof Error ? e.message : "Could not connect to wallet.",
        });
      }
    },
    [wallets, select, toast]
  );

  // Auto-connect once a wallet is selected from the picker.
  useEffect(() => {
    if (wallet && !connected && !connecting) {
      connect().catch(() => {
        /* user rejected; surfaced by adapter events */
      });
    }
  }, [wallet, connected, connecting, connect]);

  useEffect(() => {
    if (connected && publicKey) {
      toast({
        kind: "success",
        title: "Wallet connected",
        body: shortAddress(publicKey.toBase58(), 6),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  const copyAddress = async () => {
    if (!publicKey) return;
    await navigator.clipboard.writeText(publicKey.toBase58());
    toast({ kind: "success", title: "Address copied" });
    setMenuOpen(false);
  };

  const installedWallets = wallets.filter((w) => w.readyState === "Installed");
  const otherWallets = wallets.filter((w) => w.readyState !== "Installed");

  if (connected && publicKey) {
    return (
      <div ref={containerRef} className="relative">
        <Button
          variant="secondary"
          size="md"
          onClick={() => setMenuOpen((v) => !v)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
        >
          <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          <span className="font-mono text-[13px]">{shortAddress(publicKey.toBase58())}</span>
        </Button>
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, y: -4, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.15 }}
              className="absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-xl border border-edge-strong bg-bg-overlay p-1 shadow-dialog"
            >
              <MenuItem onClick={copyAddress}>Copy address</MenuItem>
              <MenuItem href={`/wallet/${publicKey.toBase58()}`} onClick={() => setMenuOpen(false)}>
                View profile
              </MenuItem>
              <MenuItem href="/portfolio" onClick={() => setMenuOpen(false)}>
                Portfolio
              </MenuItem>
              <div className="mx-2 my-1 border-t border-edge" />
              <MenuItem
                destructive
                onClick={() => {
                  disconnect();
                  setMenuOpen(false);
                }}
              >
                Disconnect
              </MenuItem>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <Button
        onClick={() => setPickerOpen((v) => !v)}
        loading={connecting}
        aria-expanded={pickerOpen}
        aria-haspopup="menu"
      >
        Connect Wallet
      </Button>
      <AnimatePresence>
        {pickerOpen && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-edge-strong bg-bg-overlay p-1 shadow-dialog"
          >
            {installedWallets.length === 0 && otherWallets.length === 0 && (
              <p className="px-3 py-4 text-center text-[13px] text-fg-muted">
                No Solana wallets detected. Install{" "}
                <a
                  href="https://phantom.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-bright hover:underline"
                >
                  Phantom
                </a>{" "}
                to get started.
              </p>
            )}
            {installedWallets.map((w) => (
              <WalletRow
                key={w.adapter.name}
                name={w.adapter.name}
                icon={w.adapter.icon}
                detected
                onClick={() => handleSelect(w.adapter.name)}
              />
            ))}
            {installedWallets.length > 0 && otherWallets.length > 0 && (
              <div className="mx-2 my-1 border-t border-edge" />
            )}
            {otherWallets.map((w) => (
              <WalletRow
                key={w.adapter.name}
                name={w.adapter.name}
                icon={w.adapter.icon}
                onClick={() => handleSelect(w.adapter.name)}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function WalletRow({
  name,
  icon,
  detected,
  onClick,
}: {
  name: string;
  icon: string;
  detected?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-fg transition-colors hover:bg-white/[0.06]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={icon} alt="" className="size-5 rounded" />
      <span className="flex-1">{name}</span>
      {detected && <span className="text-[11px] text-accent-bright">Detected</span>}
    </button>
  );
}

function MenuItem({
  children,
  onClick,
  href,
  destructive,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  destructive?: boolean;
}) {
  const cls = cn(
    "block w-full rounded-lg px-3 py-2 text-left text-[13px] transition-colors hover:bg-white/[0.06]",
    destructive ? "text-danger" : "text-fg"
  );
  if (href) {
    return (
      // eslint-disable-next-line @next/next/no-html-link-for-pages
      <a href={href} role="menuitem" className={cls} onClick={onClick}>
        {children}
      </a>
    );
  }
  return (
    <button role="menuitem" className={cls} onClick={onClick}>
      {children}
    </button>
  );
}
