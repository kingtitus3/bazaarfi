import Link from "next/link";
import { Logo } from "./logo";

const columns = [
  {
    title: "Marketplace",
    links: [
      { label: "Explore", href: "/explore" },
      { label: "Create Trade", href: "/create" },
      { label: "Activity", href: "/activity" },
      { label: "Rewards", href: "/rewards" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Portfolio", href: "/portfolio" },
      { label: "Favorites", href: "/portfolio?tab=favorites" },
      { label: "Notifications", href: "/portfolio?tab=notifications" },
    ],
  },
  {
    title: "Protocol",
    links: [
      { label: "Docs", href: "/docs" },
      { label: "Security", href: "/docs/security" },
      { label: "How it works", href: "/docs/how-it-works" },
      { label: "Fees", href: "/docs/fees" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-edge">
      <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <Logo />
            <p className="mt-4 max-w-xs text-sm leading-6 text-fg-subtle">
              The trustless marketplace for trading anything for anything on
              Solana. Atomic swaps, no middlemen.
            </p>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-[13px] font-semibold uppercase tracking-wider text-fg-subtle">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-fg-muted transition-colors hover:text-fg"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-edge pt-6 sm:flex-row sm:items-center">
          <p className="text-[13px] text-fg-faint">
            © {new Date().getFullYear()} BazaarFi. Trades settle atomically
            on-chain — BazaarFi never takes custody of your assets.
          </p>
          <p className="font-mono text-[12px] text-fg-faint">Built on Solana</p>
        </div>
      </div>
    </footer>
  );
}
