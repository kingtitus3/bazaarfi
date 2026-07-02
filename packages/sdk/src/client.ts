import { Buffer } from "buffer";
import {
  AddressLookupTableProgram,
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  type AccountMeta,
  type AddressLookupTableAccount,
} from "@solana/web3.js";
import { AnchorProvider, Program, type Wallet } from "@coral-xyz/anchor";
import BN from "bn.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import type { Bazaarfi } from "./idl/bazaarfi-types";
import rawIdl from "./idl/bazaarfi.json";
import { deriveConfigPda, deriveTradePda } from "./pda";
import type {
  AssetSpecArg,
  CreateTradeParams,
  OnChainTrade,
  SdkAsset,
} from "./types";

const SETTLE_COMPUTE_UNITS = 1_400_000;
/** Above this many total tx accounts, accept_trade needs a lookup table. */
const LUT_ACCOUNT_THRESHOLD = 28;

function toAssetSpecArg(asset: SdkAsset): AssetSpecArg {
  switch (asset.kind) {
    case "sol":
      return { sol: { lamports: new BN(asset.amount.toString()) } };
    case "spl":
      return { spl: { mint: asset.mint!, amount: new BN(asset.amount.toString()) } };
    case "nft":
      return { nft: { mint: asset.mint! } };
  }
}

function fromAssetSpec(spec: Record<string, any>): SdkAsset {
  if ("sol" in spec && spec.sol) {
    return { kind: "sol", amount: BigInt(spec.sol.lamports.toString()) };
  }
  if ("spl" in spec && spec.spl) {
    return {
      kind: "spl",
      mint: spec.spl.mint as PublicKey,
      amount: BigInt(spec.spl.amount.toString()),
    };
  }
  return { kind: "nft", mint: (spec.nft.mint as PublicKey) ?? undefined, amount: 1n };
}

function statusName(status: Record<string, unknown>): OnChainTrade["status"] {
  const key = Object.keys(status)[0] as OnChainTrade["status"] | undefined;
  return key ?? "initialized";
}

/** Read-only wallet used when no signer is connected. */
class NoopWallet implements Wallet {
  constructor(readonly payer: any = undefined) {}
  publicKey = PublicKey.default;
  async signTransaction<T>(tx: T): Promise<T> {
    throw new Error("Wallet not connected");
  }
  async signAllTransactions<T>(txs: T[]): Promise<T[]> {
    throw new Error("Wallet not connected");
  }
}

export interface BuiltCreateTrade {
  seed: bigint;
  tradeAddress: PublicKey;
  /** Sign-and-send in order; each stage is labelled for progress UI. */
  transactions: Array<{ label: string; tx: Transaction }>;
}

export interface BuiltAccept {
  /** Optional lookup-table setup that must land before the settle tx. */
  setup: Array<{ label: string; tx: Transaction }>;
  lookupTableAddress: PublicKey | null;
  /** Build the final settle tx once setup (if any) is confirmed. */
  buildSettle: (blockhash: string) => Promise<VersionedTransaction>;
}

export class BazaarFiClient {
  readonly connection: Connection;
  readonly program: Program<Bazaarfi>;
  readonly walletPubkey: PublicKey | null;

  constructor(connection: Connection, wallet?: Wallet) {
    this.connection = connection;
    const provider = new AnchorProvider(connection, wallet ?? new NoopWallet(), {
      commitment: "confirmed",
    });
    this.program = new Program<Bazaarfi>(rawIdl as Bazaarfi, provider);
    this.walletPubkey =
      wallet && !wallet.publicKey.equals(PublicKey.default) ? wallet.publicKey : null;
  }

  // ---------------------------------------------------------------- reads

  async fetchTrade(address: PublicKey): Promise<OnChainTrade | null> {
    const account = await this.program.account.trade.fetchNullable(address);
    if (!account) return null;
    return {
      address,
      maker: account.maker,
      seed: BigInt(account.seed.toString()),
      status: statusName(account.status as Record<string, unknown>),
      createdAt: Number(account.createdAt),
      expiresAt: Number(account.expiresAt),
      escrowedLamports: BigInt(account.escrowedLamports.toString()),
      allowedTaker: account.allowedTaker,
      counterTo: account.counterTo,
      taker: account.taker,
      give: (account.give as Record<string, any>[]).map(fromAssetSpec),
      receive: (account.receive as Record<string, any>[]).map(fromAssetSpec),
      deposited: account.deposited,
    };
  }

  /** Resolve which token program owns each mint (classic vs Token-2022). */
  async resolveTokenPrograms(mints: PublicKey[]): Promise<Map<string, PublicKey>> {
    const result = new Map<string, PublicKey>();
    if (mints.length === 0) return result;
    const infos = await this.connection.getMultipleAccountsInfo(mints);
    mints.forEach((mint, i) => {
      const owner = infos[i]?.owner;
      if (!owner) throw new Error(`Mint ${mint.toBase58()} does not exist`);
      if (!owner.equals(TOKEN_PROGRAM_ID) && !owner.equals(TOKEN_2022_PROGRAM_ID)) {
        throw new Error(`Mint ${mint.toBase58()} is not a token mint`);
      }
      result.set(mint.toBase58(), owner);
    });
    return result;
  }

  // ------------------------------------------------------------- creation

  async buildCreateTrade(
    maker: PublicKey,
    params: CreateTradeParams
  ): Promise<BuiltCreateTrade> {
    const seed =
      params.seed ??
      BigInt(Date.now()) * 1000n + BigInt(Math.floor(Math.random() * 1000));
    const [trade] = deriveTradePda(maker, seed);

    const tokenMints = params.give
      .filter((a) => a.kind !== "sol")
      .map((a) => a.mint!);
    const tokenPrograms = await this.resolveTokenPrograms(tokenMints);

    const createIx = await this.program.methods
      .createTrade(
        new BN(seed.toString()),
        params.give.map(toAssetSpecArg) as never,
        params.receive.map(toAssetSpecArg) as never,
        new BN(params.expiresAt),
        params.allowedTaker ?? null,
        params.counterTo ?? null
      )
      .accounts({ maker })
      .instruction();

    const depositIxs: TransactionInstruction[] = [];
    for (let i = 0; i < params.give.length; i++) {
      const asset = params.give[i]!;
      if (asset.kind === "sol") {
        depositIxs.push(
          await this.program.methods
            .depositSol(i)
            .accountsPartial({ maker, trade })
            .instruction()
        );
      } else {
        const tokenProgram = tokenPrograms.get(asset.mint!.toBase58())!;
        depositIxs.push(
          await this.program.methods
            .depositToken(i)
            .accountsPartial({ maker, trade, mint: asset.mint!, tokenProgram })
            .instruction()
        );
      }
    }

    const activateIx = await this.program.methods
      .activateTrade()
      .accountsPartial({ maker, trade })
      .instruction();

    // Pack: create first, then deposits in batches, activate on the last tx.
    const transactions: Array<{ label: string; tx: Transaction }> = [];
    const DEPOSITS_PER_TX = 3;

    let currentIxs: TransactionInstruction[] = [createIx];
    let currentLabel = "Create trade";
    for (const [i, ix] of depositIxs.entries()) {
      if (currentIxs.length >= (transactions.length === 0 ? 1 + DEPOSITS_PER_TX : DEPOSITS_PER_TX)) {
        transactions.push({ label: currentLabel, tx: new Transaction().add(...currentIxs) });
        currentIxs = [];
        currentLabel = `Escrow assets (${i + 1}/${depositIxs.length})`;
      }
      currentIxs.push(ix);
      if (currentLabel === "Create trade" && depositIxs.length > 0) {
        currentLabel = "Create trade & escrow assets";
      }
    }
    currentIxs.push(activateIx);
    transactions.push({
      label: transactions.length === 0 ? "Create, escrow & publish" : "Publish trade",
      tx: new Transaction().add(...currentIxs),
    });

    return { seed, tradeAddress: trade, transactions };
  }

  // ------------------------------------------------------------ settlement

  private async buildSettleMetas(
    trade: OnChainTrade,
    taker: PublicKey
  ): Promise<AccountMeta[]> {
    const tokenMints = [...trade.give, ...trade.receive]
      .filter((a) => a.kind !== "sol")
      .map((a) => a.mint!);
    const tokenPrograms = await this.resolveTokenPrograms(tokenMints);

    const metas: AccountMeta[] = [];
    const push = (mint: PublicKey, sourceOwner: PublicKey, destOwner: PublicKey, sourceIsPda: boolean) => {
      const tokenProgram = tokenPrograms.get(mint.toBase58())!;
      metas.push(
        { pubkey: mint, isSigner: false, isWritable: false },
        {
          pubkey: getAssociatedTokenAddressSync(mint, sourceOwner, sourceIsPda, tokenProgram),
          isSigner: false,
          isWritable: true,
        },
        {
          pubkey: getAssociatedTokenAddressSync(mint, destOwner, false, tokenProgram),
          isSigner: false,
          isWritable: true,
        }
      );
    };

    for (const asset of trade.give) {
      if (asset.kind === "sol") continue;
      push(asset.mint!, trade.address, taker, true);
    }
    for (const asset of trade.receive) {
      if (asset.kind === "sol") continue;
      push(asset.mint!, taker, trade.maker, false);
    }
    return metas;
  }

  async buildAcceptTrade(tradeAddress: PublicKey, taker: PublicKey): Promise<BuiltAccept> {
    const trade = await this.fetchTrade(tradeAddress);
    if (!trade) throw new Error("Trade not found on-chain");
    if (trade.status !== "active") throw new Error(`Trade is ${trade.status}`);
    if (trade.expiresAt * 1000 < Date.now()) throw new Error("Trade has expired");
    if (trade.allowedTaker && !trade.allowedTaker.equals(taker)) {
      throw new Error("This trade is restricted to another wallet");
    }

    const remaining = await this.buildSettleMetas(trade, taker);
    const config = deriveConfigPda()[0];

    const settleIx = await this.program.methods
      .acceptTrade()
      .accountsPartial({
        taker,
        maker: trade.maker,
        trade: tradeAddress,
        config,
        treasury: (await this.program.account.config.fetch(config)).treasury,
        tokenProgram: TOKEN_PROGRAM_ID,
        token2022Program: TOKEN_2022_PROGRAM_ID,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      })
      .remainingAccounts(remaining)
      .instruction();

    const computeIx = ComputeBudgetProgram.setComputeUnitLimit({
      units: SETTLE_COMPUTE_UNITS,
    });

    const uniqueKeys = new Set<string>([
      ...settleIx.keys.map((k) => k.pubkey.toBase58()),
      settleIx.programId.toBase58(),
    ]);

    const setup: Array<{ label: string; tx: Transaction }> = [];
    let lookupTableAddress: PublicKey | null = null;

    if (uniqueKeys.size > LUT_ACCOUNT_THRESHOLD) {
      const slot = await this.connection.getSlot("finalized");
      const [createLutIx, lutAddress] = AddressLookupTableProgram.createLookupTable({
        authority: taker,
        payer: taker,
        recentSlot: slot,
      });
      lookupTableAddress = lutAddress;
      const addresses = remaining.map((m) => m.pubkey);
      // Extend in chunks of 20 to stay within tx limits.
      const extendTxs: Transaction[] = [];
      for (let i = 0; i < addresses.length; i += 20) {
        const extendIx = AddressLookupTableProgram.extendLookupTable({
          lookupTable: lutAddress,
          authority: taker,
          payer: taker,
          addresses: addresses.slice(i, i + 20),
        });
        if (i === 0) {
          extendTxs.push(new Transaction().add(createLutIx, extendIx));
        } else {
          extendTxs.push(new Transaction().add(extendIx));
        }
      }
      extendTxs.forEach((tx, i) =>
        setup.push({ label: `Prepare settlement (${i + 1}/${extendTxs.length})`, tx })
      );
    }

    const connection = this.connection;
    const buildSettle = async (blockhash: string): Promise<VersionedTransaction> => {
      let lookupTables: AddressLookupTableAccount[] = [];
      if (lookupTableAddress) {
        const lut = await connection.getAddressLookupTable(lookupTableAddress);
        if (!lut.value) throw new Error("Lookup table not found — retry in a moment");
        lookupTables = [lut.value];
      }
      const message = new TransactionMessage({
        payerKey: taker,
        recentBlockhash: blockhash,
        instructions: [computeIx, settleIx],
      }).compileToV0Message(lookupTables);
      return new VersionedTransaction(message);
    };

    return { setup, lookupTableAddress, buildSettle };
  }

  // ------------------------------------------------------------ lifecycle

  async buildCancelTrade(tradeAddress: PublicKey, maker: PublicKey): Promise<Transaction> {
    const trade = await this.fetchTrade(tradeAddress);
    if (!trade) throw new Error("Trade not found on-chain");

    const tx = new Transaction();
    tx.add(
      await this.program.methods
        .cancelTrade()
        .accountsPartial({ maker, trade: tradeAddress })
        .instruction()
    );

    // Reclaim every escrowed token and close in the same flow when possible.
    const tokenMints = trade.give
      .map((a, i) => ({ asset: a, index: i }))
      .filter(({ asset, index }) => asset.kind !== "sol" && trade.deposited[index]);
    if (tokenMints.length > 0) {
      const programs = await this.resolveTokenPrograms(
        tokenMints.map(({ asset }) => asset.mint!)
      );
      for (const { asset, index } of tokenMints) {
        tx.add(
          await this.program.methods
            .reclaimToken(index)
            .accountsPartial({
              maker,
              trade: tradeAddress,
              mint: asset.mint!,
              tokenProgram: programs.get(asset.mint!.toBase58())!,
            })
            .instruction()
        );
      }
    }

    tx.add(
      await this.program.methods
        .closeTrade()
        .accountsPartial({ maker, trade: tradeAddress })
        .instruction()
    );
    return tx;
  }

  async buildCloseTrade(tradeAddress: PublicKey, maker: PublicKey): Promise<Transaction> {
    return new Transaction().add(
      await this.program.methods
        .closeTrade()
        .accountsPartial({ maker, trade: tradeAddress })
        .instruction()
    );
  }

  async buildExpireTrade(tradeAddress: PublicKey, cranker: PublicKey): Promise<Transaction> {
    const trade = await this.fetchTrade(tradeAddress);
    if (!trade) throw new Error("Trade not found on-chain");
    return new Transaction().add(
      await this.program.methods
        .expireTrade()
        .accountsPartial({ cranker, trade: tradeAddress, maker: trade.maker })
        .instruction()
    );
  }
}
