import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Reputation" };

export default function ReputationPage() {
  return (
    <>
      <h1>Reputation</h1>
      <p>
        High-value trading needs counterparty signal. BazaarFi computes a
        0–100 trust score for every wallet from on-chain settlement data —
        there is nothing to claim, stake, or purchase.
      </p>

      <h2>The score</h2>
      <ul>
        <li>
          <strong>Completed trades — up to 40 points.</strong> Each settled
          trade adds 4 points. Settlements are the hardest signal to fake
          because both sides commit real assets.
        </li>
        <li>
          <strong>Volume — up to 30 points.</strong> USD volume counts
          logarithmically, so ten $10k trades outweigh one $100k wash trade.
        </li>
        <li>
          <strong>Wallet age — up to 30 points.</strong> Accrues over time from
          the wallet&apos;s first appearance in the protocol. Trust is patient.
        </li>
      </ul>
      <p>
        Scores are recomputed continuously by the indexer and shown as the ring
        around a trader&apos;s avatar on every card, plus in full on{" "}
        <Link href="/explore">Explore</Link> where you can sort by reputation.
      </p>

      <h2>Badges</h2>
      <ul>
        <li>
          <strong>Verified Trader</strong> — 10 or more settled trades.
        </li>
        <li>
          <strong>Whale</strong> — $100k+ settled volume.
        </li>
        <li>
          <strong>Institution</strong> — $1M+ settled volume.
        </li>
        <li>
          <strong>OG</strong> — wallet active for two years or more.
        </li>
      </ul>

      <div className="callout">
        <p>
          Reputation informs, it never gates. A brand-new wallet can trade
          anything — the score simply gives counterparties honest context
          before they commit.
        </p>
      </div>
    </>
  );
}
