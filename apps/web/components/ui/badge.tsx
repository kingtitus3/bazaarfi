import { cn } from "@/lib/cn";
import type { Badge as BadgeKind } from "@bazaarfi/shared";

type Tone = "default" | "accent" | "warning" | "danger" | "muted";

const tones: Record<Tone, string> = {
  default: "bg-white/[0.06] text-fg-muted border-edge-strong",
  accent: "bg-accent-subtle text-accent-bright border-accent-edge",
  warning: "bg-warning-subtle text-warning border-warning/25",
  danger: "bg-danger-subtle text-danger border-danger/25",
  muted: "bg-white/[0.03] text-fg-subtle border-edge",
};

export function Badge({
  tone = "default",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

const badgeMeta: Record<BadgeKind, { label: string; tone: Tone }> = {
  whale: { label: "Whale", tone: "accent" },
  og: { label: "OG", tone: "warning" },
  verified_trader: { label: "Verified Trader", tone: "accent" },
  institution: { label: "Institution", tone: "default" },
};

export function ReputationBadge({ badge }: { badge: BadgeKind }) {
  const meta = badgeMeta[badge];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}
