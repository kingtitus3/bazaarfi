"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/cn";

/** Animated bidirectional-swap icon shown between the two sides of a trade. */
export function SwapGlyph({
  size = 32,
  animated = false,
  className,
}: {
  size?: number;
  animated?: boolean;
  className?: string;
}) {
  return (
    <motion.span
      className={cn(
        "flex items-center justify-center rounded-full border border-accent-edge bg-accent-subtle",
        className
      )}
      style={{ width: size, height: size }}
      animate={animated ? { rotate: [0, 180] } : undefined}
      transition={
        animated
          ? { duration: 2.4, repeat: Infinity, repeatDelay: 3, ease: [0.34, 1.56, 0.64, 1] }
          : undefined
      }
      aria-hidden
    >
      <svg
        width={size * 0.5}
        height={size * 0.5}
        viewBox="0 0 16 16"
        fill="none"
      >
        <path
          d="M4.5 6.5h8m0 0L10 4m2.5 2.5L10 9M11.5 9.5h-8m0 0L6 12M3.5 9.5L6 7"
          stroke="var(--color-accent-bright)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </motion.span>
  );
}
