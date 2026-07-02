import type { Metadata } from "next";

export const metadata: Metadata = { title: "Fees & rent" };

export default function FeesPage() {
  return (
    <>
      <h1>Fees &amp; rent</h1>
      <p>
        BazaarFi charges one fee, and it&apos;s simple:{" "}
        <strong>0.5% of the SOL legs of a trade, paid by the taker at
        settlement.</strong> Trades with no SOL on either side settle free.
      </p>

      <h2>Protocol fee</h2>
      <ul>
        <li>Rate: 50 basis points (0.5%), capped on-chain at 5%.</li>
        <li>Applies only to SOL amounts in the trade, on both sides combined.</li>
        <li>Deducted at settlement and sent to the protocol treasury.</li>
        <li>
          Creating, cancelling, expiring, and reclaiming are always free of
          protocol fees.
        </li>
      </ul>

      <h2>Refundable rent</h2>
      <p>
        Solana requires accounts to hold a rent-exempt balance. When you create
        a trade you temporarily fund:
      </p>
      <ul>
        <li>
          The trade account itself (size depends on bundle complexity, roughly
          0.01–0.02 SOL).
        </li>
        <li>
          One vault token account per escrowed token or NFT (~0.002 SOL each).
        </li>
      </ul>
      <p>
        <strong>All of it comes back.</strong> Vaults close at settlement or
        reclaim, and the trade account closes after settlement or
        cancellation, returning every lamport of rent to you.
      </p>

      <h2>Network fees</h2>
      <p>
        Standard Solana transaction fees apply (~0.000005 SOL per signature,
        plus optional priority fees). Publishing a trade takes a few
        transactions signed in one prompt; accepting takes one.
      </p>

      <div className="callout">
        <p>
          The review screen itemizes the protocol fee and rent estimate before
          you sign anything — no surprises.
        </p>
      </div>
    </>
  );
}
