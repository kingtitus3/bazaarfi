import { cn } from "@/lib/cn";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skeleton rounded-lg", className)} />;
}

export function TradeCardSkeleton() {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="flex items-center gap-2">
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="h-3 w-24" />
      </div>
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Skeleton className="aspect-square rounded-xl" />
        <Skeleton className="size-6 rounded-full" />
        <Skeleton className="aspect-square rounded-xl" />
      </div>
      <div className="mt-4 flex items-center justify-between">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-3 w-20" />
      </div>
      <Skeleton className="mt-4 h-9 w-full rounded-xl" />
    </div>
  );
}
