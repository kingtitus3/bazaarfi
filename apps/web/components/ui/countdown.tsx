"use client";

import { useEffect, useState } from "react";
import { countdownParts } from "@bazaarfi/shared";
import { cn } from "@/lib/cn";

function label(parts: ReturnType<typeof countdownParts>): string {
  if (parts.expired) return "Expired";
  if (parts.days > 0) return `${parts.days}d ${parts.hours}h`;
  if (parts.hours > 0) return `${parts.hours}h ${parts.minutes}m`;
  if (parts.minutes > 0) return `${parts.minutes}m ${parts.seconds}s`;
  return `${parts.seconds}s`;
}

export function Countdown({
  expiresAt,
  className,
}: {
  expiresAt: string;
  className?: string;
}) {
  const [parts, setParts] = useState(() => countdownParts(expiresAt));

  useEffect(() => {
    const interval = setInterval(() => setParts(countdownParts(expiresAt)), 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const urgent = !parts.expired && parts.total < 3_600_000;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-mono text-[13px] tabular-nums",
        parts.expired ? "text-fg-subtle" : urgent ? "text-warning" : "text-fg-muted",
        className
      )}
    >
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
        <circle cx="6" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.2" />
        <path d="M6 4.5v2l1.5 1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
      {label(parts)}
    </span>
  );
}
