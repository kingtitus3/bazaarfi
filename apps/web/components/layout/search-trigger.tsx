"use client";

export function SearchTrigger() {
  const open = () => {
    window.dispatchEvent(new CustomEvent("bazaarfi:command-palette"));
  };

  return (
    <button
      onClick={open}
      aria-label="Search (press slash)"
      className="hidden h-10 items-center gap-2 rounded-xl border border-edge bg-white/[0.03] px-3 text-[13px] text-fg-subtle transition-colors hover:border-edge-strong hover:text-fg-muted md:flex"
    >
      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
        <circle cx="6" cy="6" r="4.25" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9.5 9.5L12.5 12.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <span className="pr-6">Search</span>
      <kbd className="rounded border border-edge-strong bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-fg-subtle">
        /
      </kbd>
    </button>
  );
}
