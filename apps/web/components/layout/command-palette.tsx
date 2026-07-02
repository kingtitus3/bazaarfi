"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import { shortAddress } from "@bazaarfi/shared";

interface SearchResult {
  type: "trade" | "wallet" | "collection" | "token";
  id: string;
  label: string;
  sublabel: string | null;
  image: string | null;
}

async function search(q: string): Promise<SearchResult[]> {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  if (!res.ok) return [];
  const json = (await res.json()) as { results: SearchResult[] };
  return json.results;
}

const pages = [
  { label: "Explore marketplace", href: "/explore", shortcut: "G E" },
  { label: "Create a trade", href: "/create", shortcut: "C" },
  { label: "Portfolio", href: "/portfolio", shortcut: "G P" },
  { label: "Activity feed", href: "/activity", shortcut: "G A" },
  { label: "Rewards", href: "/rewards", shortcut: null },
  { label: "Docs", href: "/docs", shortcut: null },
] as const;

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  const { data: results = [] } = useQuery({
    queryKey: ["cmdk-search", query],
    queryFn: () => search(query),
    enabled: open && query.length >= 2,
    staleTime: 10_000,
    placeholderData: (prev) => prev,
  });

  // Global shortcuts: ⌘K / ctrl+K / "/" open the palette; "c" jumps to create;
  // "g e|p|a" navigate. Ignored while typing in inputs.
  useEffect(() => {
    let gPressed = false;
    let gTimer: number | undefined;

    const isTyping = () => {
      const el = document.activeElement;
      return (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLElement && el.isContentEditable)
      );
    };

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (isTyping()) return;
      if (e.key === "/") {
        e.preventDefault();
        setOpen(true);
        return;
      }
      if (e.key.toLowerCase() === "c" && !e.metaKey && !e.ctrlKey) {
        router.push("/create");
        return;
      }
      if (e.key.toLowerCase() === "g") {
        gPressed = true;
        window.clearTimeout(gTimer);
        gTimer = window.setTimeout(() => (gPressed = false), 800);
        return;
      }
      if (gPressed) {
        const map: Record<string, string> = { e: "/explore", p: "/portfolio", a: "/activity" };
        const dest = map[e.key.toLowerCase()];
        if (dest) router.push(dest);
        gPressed = false;
      }
    };

    const onOpenEvent = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("bazaarfi:command-palette", onOpenEvent);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("bazaarfi:command-palette", onOpenEvent);
    };
  }, [router]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQuery("");
      router.push(href);
    },
    [router]
  );

  const resultHref = useMemo(
    () => (r: SearchResult) => {
      switch (r.type) {
        case "trade":
          return `/trade/${r.id}`;
        case "wallet":
          return `/wallet/${r.id}`;
        case "collection":
          return `/explore?collection=${r.id}`;
        case "token":
          return `/explore?token=${r.id}`;
      }
    },
    []
  );

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[95] flex items-start justify-center pt-[18vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ type: "spring", stiffness: 500, damping: 35 }}
            className="relative w-full max-w-xl px-4"
          >
            <Command
              label="Search BazaarFi"
              shouldFilter={query.length < 2}
              className="overflow-hidden rounded-2xl border border-edge-strong bg-bg-overlay shadow-dialog"
            >
              <div className="flex items-center gap-3 border-b border-edge px-4">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className="text-fg-subtle">
                  <circle cx="7" cy="7" r="4.75" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
                <Command.Input
                  value={query}
                  onValueChange={setQuery}
                  placeholder="Search trades, wallets, collections, tokens…"
                  className="h-12 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-fg-faint"
                />
                <kbd className="rounded border border-edge-strong bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-fg-subtle">
                  ESC
                </kbd>
              </div>
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <Command.Empty className="px-3 py-8 text-center text-[13px] text-fg-subtle">
                  No results found.
                </Command.Empty>
                {query.length >= 2 && results.length > 0 && (
                  <Command.Group
                    heading="Results"
                    className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-faint"
                  >
                    {results.map((r) => (
                      <Command.Item
                        key={`${r.type}-${r.id}`}
                        value={`${r.type}-${r.id}`}
                        onSelect={() => go(resultHref(r))}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-fg data-[selected=true]:bg-white/[0.06]"
                      >
                        {r.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={r.image} alt="" className="size-7 rounded-md object-cover" />
                        ) : (
                          <span className="flex size-7 items-center justify-center rounded-md bg-white/[0.06] font-mono text-[10px] uppercase text-fg-subtle">
                            {r.type.slice(0, 2)}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">{r.label}</span>
                          {r.sublabel && (
                            <span className="block truncate text-[12px] text-fg-subtle">
                              {r.type === "wallet" ? shortAddress(r.sublabel, 6) : r.sublabel}
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] uppercase tracking-wide text-fg-faint">
                          {r.type}
                        </span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}
                <Command.Group
                  heading="Navigate"
                  className="[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-faint"
                >
                  {pages.map((page) => (
                    <Command.Item
                      key={page.href}
                      value={page.label}
                      onSelect={() => go(page.href)}
                      className="flex cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-sm text-fg data-[selected=true]:bg-white/[0.06]"
                    >
                      {page.label}
                      {page.shortcut && (
                        <kbd className="font-mono text-[10px] text-fg-faint">{page.shortcut}</kbd>
                      )}
                    </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
            </Command>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
