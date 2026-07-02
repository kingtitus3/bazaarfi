"use client";

import { cn } from "@/lib/cn";
import type { ExploreFilters } from "@/lib/hooks/use-trades";

const SORTS = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "ending_soon", label: "Ending soon" },
  { id: "value_desc", label: "Highest value" },
  { id: "value_asc", label: "Lowest value" },
  { id: "reputation", label: "Wallet reputation" },
] as const;

const ASSET_KINDS = [
  { id: undefined, label: "All assets" },
  { id: "nft", label: "NFTs" },
  { id: "spl", label: "Tokens" },
  { id: "sol", label: "SOL" },
] as const;

const STATUSES = [
  { id: undefined, label: "Open" },
  { id: "completed", label: "Completed" },
] as const;

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
        {title}
      </legend>
      <div className="mt-2 space-y-0.5">{children}</div>
    </fieldset>
  );
}

function FilterOption({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "block w-full rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors",
        active
          ? "bg-accent-subtle font-medium text-accent-bright"
          : "text-fg-muted hover:bg-white/[0.04] hover:text-fg"
      )}
    >
      {children}
    </button>
  );
}

export function FilterSidebar({
  filters,
  onChange,
}: {
  filters: ExploreFilters;
  onChange: (next: ExploreFilters) => void;
}) {
  return (
    <aside className="space-y-6" aria-label="Trade filters">
      <FilterGroup title="Status">
        {STATUSES.map((s) => (
          <FilterOption
            key={s.label}
            active={filters.status === s.id}
            onClick={() => onChange({ ...filters, status: s.id })}
          >
            {s.label}
          </FilterOption>
        ))}
      </FilterGroup>

      <FilterGroup title="Sort by">
        {SORTS.map((s) => (
          <FilterOption
            key={s.id}
            active={(filters.sort ?? "newest") === s.id}
            onClick={() => onChange({ ...filters, sort: s.id })}
          >
            {s.label}
          </FilterOption>
        ))}
      </FilterGroup>

      <FilterGroup title="Asset type">
        {ASSET_KINDS.map((k) => (
          <FilterOption
            key={k.label}
            active={filters.assetKind === k.id}
            onClick={() => onChange({ ...filters, assetKind: k.id })}
          >
            {k.label}
          </FilterOption>
        ))}
      </FilterGroup>

      <FilterGroup title="Trust">
        <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] text-fg-muted transition-colors hover:bg-white/[0.04]">
          <input
            type="checkbox"
            checked={filters.verifiedOnly ?? false}
            onChange={(e) => onChange({ ...filters, verifiedOnly: e.target.checked })}
            className="size-4 accent-[var(--color-accent)]"
          />
          Verified collections only
        </label>
      </FilterGroup>

      {(filters.collection || filters.token) && (
        <button
          type="button"
          onClick={() => onChange({ ...filters, collection: undefined, token: undefined })}
          className="w-full rounded-lg border border-edge px-2.5 py-1.5 text-[13px] text-fg-muted transition-colors hover:border-edge-strong hover:text-fg"
        >
          Clear asset filter
        </button>
      )}
    </aside>
  );
}
