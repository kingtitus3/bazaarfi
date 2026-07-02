import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <p className="font-mono text-[13px] uppercase tracking-widest text-accent-bright">
        404
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight text-fg">
        Nothing here to trade
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-6 text-fg-muted">
        This page doesn&apos;t exist — but thousands of open trades do.
      </p>
      <div className="mt-6 flex gap-2.5">
        <Link href="/explore">
          <Button>Explore Trades</Button>
        </Link>
        <Link href="/">
          <Button variant="secondary">Go Home</Button>
        </Link>
      </div>
    </div>
  );
}
