# BazaarFi

**Trade Anything. Trust Nothing.**

BazaarFi is a trustless asset trading marketplace on Solana: trade any digital asset for any other digital asset — NFT ↔ NFT, NFT + tokens ↔ SOL, bundle ↔ bundle — with atomic on-chain settlement and no middlemen.

## How it works

1. **Create** — a maker defines a trade: a bundle of assets they give and a bundle they want. Offered assets move into escrow accounts owned exclusively by the trade's program-derived address. The trade only activates after the program verifies every asset arrived.
2. **Accept** — a taker settles the trade in **one atomic transaction**: their assets go to the maker, the vaults release to them, the protocol fee (0.5% of SOL legs) goes to the treasury, and vault rent refunds to the maker. If any check fails, everything reverts.
3. **Cancel / Expire** — makers reclaim everything (including rent) at any time before acceptance. Expiry is enforced by the on-chain clock; anyone can crank it.

No custody. No private keys stored. No admin path that touches escrowed assets — the protocol authority can only pause new activity as a circuit breaker.

## Architecture

```
bazaarfi/
├── programs/bazaarfi/     Anchor program (Rust): trade lifecycle, escrow vaults, atomic settlement
├── tests/                 Program security test suite (solana-bankrun)
├── packages/
│   ├── sdk/               @bazaarfi/sdk — typed client: tx building, PDAs, ALT settlement
│   ├── shared/            @bazaarfi/shared — types, zod schemas, constants, formatters
│   └── db/                @bazaarfi/db — Drizzle schema + queries (Postgres)
├── apps/
│   ├── web/               Next.js 15 app: marketplace UI + REST API route handlers
│   └── indexer/           Node service: chain ingestion, reputation engine, WebSocket fan-out
├── db/migrations/         SQL migrations (drizzle-kit)
└── docker-compose.yml     Local Postgres
```

**Data flow:** the Anchor program emits events for every state change → the indexer polls program signatures, parses events, enriches assets (Helius DAS metadata + Jupiter prices), and projects them into Postgres → the web app's API routes read Postgres → the indexer broadcasts realtime updates over WebSockets, which patch React Query caches for live UI.

**On-chain design:** `Trade` PDA (`["trade", maker, seed]`) holds the asset manifests, status machine (`Initialized → Active → Completed | Cancelled | Expired`), expiry, and optional private-taker / counter-offer linkage. SOL escrows on the trade account; SPL/NFT assets escrow in ATAs owned by the trade PDA. Security gates include Token-2022 extension whitelisting (rejects transfer hooks, transfer fees, permanent delegates), NFT supply/decimals validation, status guards against replay/double-settle, canonical bumps, on-chain expiry, and checked math throughout.

## Prerequisites

- Node 20+, pnpm 9+
- Docker (for Postgres)
- Rust + Solana CLI + Anchor 0.31.1 (only for program development/deploys)
- A [Helius](https://helius.dev) API key (portfolio loading, asset metadata)

## Quickstart

```bash
# 1. Install
pnpm install

# 2. Environment
cp .env.example .env        # fill in HELIUS_API_KEY; defaults target devnet

# 3. Database
docker compose up -d
pnpm db:migrate

# 4. Run everything
pnpm dev                    # turbo: web on :3000, indexer + WS on :8788
```

### Program (devnet)

The program is built and tested from this repo:

```bash
anchor build                # requires Anchor 0.31.1
pnpm test:program           # bankrun security suite
anchor deploy --provider.cluster devnet
```

After deploying under a new program ID, update `declare_id!` in `programs/bazaarfi/src/lib.rs`, `Anchor.toml`, `packages/shared/src/constants.ts`, and regenerate the IDL copy in `packages/sdk/src/idl/`. Then initialize the protocol config (authority = upgrade authority) with `initialize_config`.

### Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string |
| `HELIUS_API_KEY` | DAS asset metadata + portfolio loading |
| `NEXT_PUBLIC_CLUSTER` | `devnet` or `mainnet-beta` — single switch for the whole stack |
| `NEXT_PUBLIC_RPC_URL` | RPC endpoint used by wallets and the SDK |
| `NEXT_PUBLIC_WS_URL` | Indexer WebSocket URL (default `ws://localhost:8788`) |
| `INDEXER_WS_PORT` | Port for the indexer's WebSocket server |

### Useful scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run web + indexer in watch mode |
| `pnpm build` | Production build across the monorepo |
| `pnpm typecheck` | Strict TypeScript across all packages |
| `pnpm db:generate` | Generate SQL migrations from the Drizzle schema |
| `pnpm db:migrate` | Apply migrations |
| `pnpm test:program` | Anchor program test suite (bankrun) |

## Devnet vs mainnet

The stack is cluster-driven by `NEXT_PUBLIC_CLUSTER`. On devnet, executable trades escrow devnet assets; Helius mainnet data can still power discovery and valuations. Going to mainnet requires only a mainnet program deploy and the env flip — no code changes.

## Security posture

- Escrow vaults are owned by program-derived addresses; no human holds a key.
- The settlement instruction is atomic — partial fills are impossible by construction.
- Token-2022 mints with dangerous extensions are rejected on both sides of a trade.
- Expiry, status transitions, ownership, amounts, and mints are validated on-chain.
- The admin surface is limited to fee (≤5% hard cap), treasury, pause, and authority transfer.
- Every invariant above has a dedicated test in `tests/bazaarfi.test.ts`.
