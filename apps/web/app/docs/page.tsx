import Link from "next/link";

export default function DocsOverviewPage() {
  return (
    <>
      <h1>BazaarFi Documentation</h1>
      <p>
        BazaarFi is a trustless marketplace for trading any digital asset for
        any other digital asset on Solana. NFTs for NFTs, tokens for NFTs,
        bundles for bundles — every trade settles atomically through an
        on-chain escrow program. There are no middlemen, no custodians, and no
        way for either side to walk away with both bundles.
      </p>

      <div className="callout">
        <p>
          <strong>The core guarantee:</strong> a trade either settles completely
          — every asset on both sides moves in one transaction — or it fails
          completely and nothing moves. This is enforced by the Solana runtime,
          not by BazaarFi.
        </p>
      </div>

      <h2>What you can trade</h2>
      <ul>
        <li>
          <strong>SOL</strong> — native lamports, escrowed directly on the trade
          account.
        </li>
        <li>
          <strong>SPL tokens</strong> — including Token-2022 mints with safe
          extensions. Mints with transfer hooks, transfer fees, or permanent
          delegates are rejected by the program to protect both parties.
        </li>
        <li>
          <strong>NFTs</strong> — any mint with supply 1 and 0 decimals.
          Collection verification is surfaced throughout the app so you can
          spot lookalikes instantly.
        </li>
      </ul>
      <p>
        Each side of a trade can hold up to 16 assets. Settlement must fit one
        atomic transaction, so the app keeps combined token bundles to 12 or
        fewer — larger maker bundles are still supported because deposits
        happen before the trade goes live.
      </p>

      <h2>The five-minute tour</h2>
      <ol>
        <li>
          <Link href="/explore">Explore</Link> open trades, filter by asset
          type, collection, or maker reputation.
        </li>
        <li>
          <Link href="/create">Create</Link> a trade by dragging assets from
          your portfolio into the offer, then searching for what you want in
          return.
        </li>
        <li>
          Review, sign, and your assets move into a program-owned vault. The
          trade is now live and discoverable.
        </li>
        <li>
          A taker accepts: one transaction swaps both bundles. Or you cancel at
          any time and everything returns to your wallet, including rent.
        </li>
      </ol>

      <h2>Read next</h2>
      <ul>
        <li>
          <Link href="/docs/how-it-works">How trades work</Link> — the full
          lifecycle from creation to settlement.
        </li>
        <li>
          <Link href="/docs/security">Security model</Link> — what the program
          checks and why you can trust it.
        </li>
        <li>
          <Link href="/docs/fees">Fees &amp; rent</Link> — exactly what a trade
          costs.
        </li>
      </ul>
    </>
  );
}
