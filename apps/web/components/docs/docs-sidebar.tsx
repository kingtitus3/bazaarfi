"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const sections = [
  {
    title: "Getting started",
    links: [
      { href: "/docs", label: "Overview" },
      { href: "/docs/how-it-works", label: "How trades work" },
    ],
  },
  {
    title: "Protocol",
    links: [
      { href: "/docs/security", label: "Security model" },
      { href: "/docs/fees", label: "Fees & rent" },
      { href: "/docs/reputation", label: "Reputation" },
    ],
  },
  {
    title: "Help",
    links: [{ href: "/docs/faq", label: "FAQ" }],
  },
] as const;

export function DocsSidebar() {
  const pathname = usePathname();
  return (
    <nav aria-label="Documentation" className="lg:sticky lg:top-24 lg:self-start">
      <div className="flex gap-6 overflow-x-auto pb-2 lg:flex-col lg:gap-6 lg:overflow-visible lg:pb-0">
        {sections.map((section) => (
          <div key={section.title} className="shrink-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-faint">
              {section.title}
            </p>
            <ul className="mt-2 flex gap-1 lg:flex-col lg:gap-0.5">
              {section.links.map((link) => {
                const active = pathname === link.href;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "block whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] transition-colors",
                        active
                          ? "bg-accent-subtle font-medium text-accent-bright"
                          : "text-fg-muted hover:bg-white/[0.04] hover:text-fg"
                      )}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}
