"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { Logo } from "./logo";
import { WalletButton } from "./wallet-button";
import { NotificationBell } from "./notification-bell";
import { SearchTrigger } from "./search-trigger";

const links = [
  { href: "/explore", label: "Explore" },
  { href: "/create", label: "Create Trade" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/activity", label: "Activity" },
  { href: "/rewards", label: "Rewards" },
  { href: "/docs", label: "Docs" },
] as const;

export function Nav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-edge bg-bg/80 backdrop-blur-xl">
      <nav
        className="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 sm:px-6 lg:px-8"
        aria-label="Main navigation"
      >
        <Logo />
        <div className="hidden items-center gap-1 lg:flex">
          {links.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "text-fg"
                    : "text-fg-subtle hover:bg-white/[0.04] hover:text-fg-muted"
                )}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <SearchTrigger />
          <NotificationBell />
          <WalletButton />
        </div>
      </nav>
    </header>
  );
}
