import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "How trades work" };

export default function HowItWorksPage() {
  return (
    <>
      <h1>How trades work</h1>
      <p>
        Every BazaarFi trade is an on-chain account with a strict lifecycle:{" "}
        <code>Initialized → Active → Completed | Cancelled | Expired</code>.
        The program enforces every transition — the UI just makes them
        pleasant.
      </p>

      <h2>1. Create &amp; escrow</h2>
      <p>
        When you publish a trade, the app builds a short sequence of
        transactions signed in a single wallet prompt:
      </p>
      <ol>
        <li>
          <strong>Create</strong> — initializes the trade account with the full
          manifest of what you give and what you want. Nothing is live yet.
        </li>
        <li>
          <strong>Deposit</strong> — each offered asset moves into escrow. SOL
          is held on the trade account itself; tokens and NFTs move into vault
          accounts owned exclusively by the trade&apos;s program-derived
          address. No person holds a key to these vaults.
        </li>
        <li>
          <strong>Activate</strong> — the program verifies every promised asset
          is escrowed, then flips the trade to Active. Only then is it
          acceptable.
        </li>
      </ol>
      <p>
        Because deposits happen before activation, takers never need to trust
        that the maker &quot;really has&quot; the assets — the program already
        checked.
      </p>

      <h2>2. Accept — atomic settlement</h2>
      <p>
        Accepting a trade is one transaction. Within it, the program transfers
        every requested asset from the taker to the maker, releases every
        escrowed asset from the vaults to the taker, pays the protocol fee on
        SOL legs, and closes the vaults, refunding rent to the maker.
      </p>
      <div className="callout">
        <p>
          If any single step fails — an insufficient balance, a frozen token
          account, an ownership mismatch — the Solana runtime reverts the
          entire transaction. Partial settlement is impossible by
          construction.
        </p>
      </div>
      <p>
        For large bundles the app uses versioned transactions with address
        lookup tables, which are prepared automatically before settlement.
      </p>

      <h2>3. Cancel, expire, reclaim</h2>
      <ul>
        <li>
          <strong>Cancel</strong> — the maker can cancel any time before
          acceptance. Escrowed SOL refunds immediately; tokens and NFTs are
          reclaimed in the same flow, and the trade account closes with its
          rent returned.
        </li>
        <li>
          <strong>Expire</strong> — every trade has an on-chain deadline (1
          hour to 90 days). After it passes, the trade can no longer settle,
          and anyone can crank the expiry to unlock the maker&apos;s reclaim.
          Expiry is enforced by the program clock, not by our servers.
        </li>
      </ul>

      <h2>Counter offers</h2>
      <p>
        A counter offer is a real trade, not a message: it escrows your assets,
        requests the original maker&apos;s offered bundle, and is restricted so
        only they can accept it. Both trades are linked on-chain via{" "}
        <code>counter_to</code>. If the original maker accepts your counter,
        it settles atomically like any other trade; they then cancel their
        original listing at their leisure.
      </p>

      <h2>Private trades</h2>
      <p>
        Any trade can be restricted to a single counterparty wallet at
        creation. The program rejects acceptance from anyone else — useful for
        negotiated OTC deals where you&apos;ve already agreed on terms in
        private.
      </p>

      <p>
        Next: <Link href="/docs/security">the security model</Link> behind all
        of this.
      </p>
    </>
  );
}
