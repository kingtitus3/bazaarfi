import type { Metadata } from "next";

export const metadata: Metadata = { title: "Security model" };

export default function SecurityPage() {
  return (
    <>
      <h1>Security model</h1>
      <p>
        BazaarFi&apos;s trust story is simple: <strong>the program holds the
        assets, and the program has no owner-controlled escape hatches.</strong>{" "}
        The protocol authority can pause new activity as a circuit breaker, but
        it can never touch escrowed assets, redirect settlements, or block a
        maker from reclaiming their own property.
      </p>

      <h2>What the program verifies</h2>
      <ul>
        <li>
          <strong>Ownership and authority</strong> — every deposit and
          settlement checks token account ownership, mint match, and amounts
          via <code>transfer_checked</code>. Spoofed or substituted accounts
          fail account validation.
        </li>
        <li>
          <strong>NFT authenticity</strong> — an &quot;NFT&quot; must be a mint
          with supply 1 and 0 decimals. Collection verification status is
          read from on-chain metadata and displayed everywhere, so unverified
          lookalikes are visually obvious.
        </li>
        <li>
          <strong>Token-2022 extension gating</strong> — mints with transfer
          hooks, non-zero transfer fees, or permanent delegates are rejected
          outright. These extensions can siphon value or claw back tokens
          after settlement; the program refuses to escrow or request them.
        </li>
        <li>
          <strong>Status guards</strong> — each instruction requires an exact
          trade status, making double-settlement, settle-after-cancel, and
          replay structurally impossible. A completed trade can never settle
          again because the vaults are closed and the status is terminal.
        </li>
        <li>
          <strong>On-chain expiry</strong> — deadlines are checked against the
          cluster clock inside the program. A stale UI cannot let anyone
          accept an expired trade.
        </li>
        <li>
          <strong>Checked arithmetic</strong> — all lamport and token math uses
          overflow-checked operations; any overflow aborts the transaction.
        </li>
        <li>
          <strong>Canonical PDAs</strong> — trade accounts and vaults derive
          from canonical bumps, preventing account substitution and
          re-initialization attacks.
        </li>
      </ul>

      <h2>What BazaarFi cannot do</h2>
      <ul>
        <li>Move, freeze, or redirect escrowed assets.</li>
        <li>Change a trade&apos;s terms after creation.</li>
        <li>Accept a trade on anyone&apos;s behalf.</li>
        <li>Prevent a maker from cancelling and reclaiming.</li>
      </ul>
      <div className="callout">
        <p>
          Your keys never leave your wallet. Every action is a transaction you
          sign, and the confirmation dialogs enumerate exactly what enters and
          leaves your wallet before you sign.
        </p>
      </div>

      <h2>Testing</h2>
      <p>
        The program ships with a security-focused test suite covering fake-NFT
        rejection, forbidden Token-2022 extensions on both sides of a trade,
        spoofed vault and treasury accounts, self-trading, private-trade
        enforcement, double deposits, incomplete-escrow activation, expiry
        cranks, pause behavior, and full settlement accounting for every asset
        class.
      </p>
    </>
  );
}
