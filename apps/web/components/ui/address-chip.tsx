"use client";

import { useState } from "react";
import Link from "next/link";
import { shortAddress } from "@bazaarfi/shared";
import { cn } from "@/lib/cn";
import { Tooltip } from "./tooltip";

export function AddressChip({
  address,
  href,
  className,
  chars = 4,
}: {
  address: string;
  /** Defaults to the wallet profile page. Pass null to disable linking. */
  href?: string | null;
  className?: string;
  chars?: number;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await navigator.clipboard.writeText(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  const label = (
    <span className="font-mono text-[13px] tabular-nums">{shortAddress(address, chars)}</span>
  );

  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {href === null ? (
        label
      ) : (
        <Link
          href={href ?? `/wallet/${address}`}
          className="text-fg-muted transition-colors hover:text-fg"
        >
          {label}
        </Link>
      )}
      <Tooltip label={copied ? "Copied" : "Copy address"}>
        <button
          onClick={copy}
          aria-label="Copy address"
          className="rounded p-0.5 text-fg-subtle transition-colors hover:text-fg"
        >
          {copied ? (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
              <path
                d="M2.5 6.5l2.5 2.5 4.5-5"
                stroke="var(--color-accent)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
              <rect
                x="4"
                y="4"
                width="6"
                height="6"
                rx="1.5"
                stroke="currentColor"
                strokeWidth="1.2"
              />
              <path
                d="M8 4V3.5A1.5 1.5 0 006.5 2h-3A1.5 1.5 0 002 3.5v3A1.5 1.5 0 003.5 8H4"
                stroke="currentColor"
                strokeWidth="1.2"
              />
            </svg>
          )}
        </button>
      </Tooltip>
    </span>
  );
}
