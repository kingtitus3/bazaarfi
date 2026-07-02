import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("group inline-flex items-center gap-2.5", className)}
      aria-label="BazaarFi home"
    >
      <span className="relative flex size-8 items-center justify-center">
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden>
          <rect
            x="1"
            y="1"
            width="30"
            height="30"
            rx="9"
            fill="rgb(16 185 129 / 0.12)"
            stroke="rgb(16 185 129 / 0.4)"
          />
          <path
            d="M10 13.5l4-4m0 0l4 4m-4-4v8"
            stroke="#34d399"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.95"
          />
          <path
            d="M22 18.5l-4 4m0 0l-4-4m4 4v-8"
            stroke="#a7f3d0"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.7"
          />
        </svg>
      </span>
      <span className="text-[17px] font-semibold tracking-tight text-fg">
        Bazaar<span className="text-accent-bright">Fi</span>
      </span>
    </Link>
  );
}
