import type { Metadata } from "next";
import { DocsSidebar } from "@/components/docs/docs-sidebar";

export const metadata: Metadata = {
  title: { default: "Docs", template: "%s — BazaarFi Docs" },
  description: "How BazaarFi's trustless asset trading protocol works.",
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[220px_1fr] lg:px-8">
      <DocsSidebar />
      <article className="docs-prose min-w-0 max-w-3xl">{children}</article>
    </div>
  );
}
