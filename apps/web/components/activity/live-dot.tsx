"use client";

import { useWs } from "@/lib/ws/provider";
import { cn } from "@/lib/cn";

export function LiveDot() {
  const { connected } = useWs();
  return (
    <span className="flex items-center gap-2 text-[12px] font-medium text-fg-subtle">
      <span className="relative flex size-2">
        {connected && (
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent opacity-60" />
        )}
        <span
          className={cn(
            "relative inline-flex size-2 rounded-full",
            connected ? "bg-accent" : "bg-fg-faint"
          )}
        />
      </span>
      {connected ? "Live" : "Reconnecting…"}
    </span>
  );
}
