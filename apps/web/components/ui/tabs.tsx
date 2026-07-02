"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number }>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex items-center gap-1 rounded-xl border border-edge bg-white/[0.02] p-1",
        className
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
              active ? "text-fg" : "text-fg-subtle hover:text-fg-muted"
            )}
          >
            {active && (
              <motion.span
                layoutId="tab-active"
                className="absolute inset-0 rounded-lg bg-white/[0.07]"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
            <span className="relative">
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-1.5 text-[11px] text-fg-subtle">{tab.count}</span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
