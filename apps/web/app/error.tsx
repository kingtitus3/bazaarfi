"use client";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-[13px] uppercase tracking-widest text-warning">
        Something went wrong
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight text-fg">
        This page hit an unexpected error
      </h1>
      <p className="mt-2 max-w-md text-sm leading-6 text-fg-muted">
        Your assets are unaffected — nothing moves without your signature. Try
        again, or head back to the marketplace.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-[11px] text-fg-faint">ref: {error.digest}</p>
      )}
      <div className="mt-6 flex gap-2.5">
        <Button onClick={reset}>Try Again</Button>
        <a href="/explore">
          <Button variant="secondary">Explore Trades</Button>
        </a>
      </div>
    </div>
  );
}
