import { Tooltip } from "./tooltip";

export function VerifiedMark({ size = 14 }: { size?: number }) {
  return (
    <Tooltip label="Verified collection">
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="none"
        role="img"
        aria-label="Verified collection"
        className="shrink-0"
      >
        <path
          d="M7 .8l1.55 1.13 1.9-.22.73 1.77 1.77.73-.22 1.9L13.86 7l-1.13 1.55.22 1.9-1.77.73-.73 1.77-1.9-.22L7 13.86l-1.55-1.13-1.9.22-.73-1.77-1.77-.73.22-1.9L.14 7l1.13-1.55-.22-1.9 1.77-.73.73-1.77 1.9.22L7 .8z"
          fill="var(--color-accent)"
          fillOpacity="0.9"
        />
        <path
          d="M4.6 7.2l1.6 1.6 3.2-3.4"
          stroke="#052e1f"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Tooltip>
  );
}
