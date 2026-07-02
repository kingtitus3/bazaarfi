import { cn } from "@/lib/cn";

export function GlassCard({
  className,
  hover = false,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { hover?: boolean }) {
  return (
    <div
      className={cn(
        "glass rounded-2xl",
        hover &&
          "transition-all duration-300 hover:-translate-y-0.5 hover:border-accent-edge hover:shadow-card-hover",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
