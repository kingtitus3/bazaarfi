import { cn } from "@/lib/cn";
import { Tooltip } from "./tooltip";

/** Circular trust-score indicator, 0–100. */
export function TrustRing({
  score,
  size = 28,
  className,
}: {
  score: number;
  size?: number;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, score));
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);
  const color =
    clamped >= 70
      ? "var(--color-accent)"
      : clamped >= 40
        ? "var(--color-warning)"
        : "var(--color-danger)";

  return (
    <Tooltip label={`Trust score ${Math.round(clamped)}/100`}>
      <span
        className={cn("relative inline-flex items-center justify-center", className)}
        style={{ width: size, height: size }}
        role="img"
        aria-label={`Trust score ${Math.round(clamped)} out of 100`}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="rgb(255 255 255 / 0.08)"
            strokeWidth="2.5"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <span
          className="absolute font-mono font-semibold tabular-nums"
          style={{ fontSize: size * 0.32, color }}
        >
          {Math.round(clamped)}
        </span>
      </span>
    </Tooltip>
  );
}
