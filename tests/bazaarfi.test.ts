import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  ComputeBudgetProgram,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
} from "@solana/web3.js";
import {
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from "@solana/spl-token";
import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import { startAnchor, type ProgramTestContext } from "solana-bankrun";
import { BankrunProvider } from "anchor-bankrun";
import type { Bazaarfi } from "../target/types/bazaarfi";
import idl from "../target/idl/bazaarfi.json" with { type: "json" };
import {
  accountExists,
  createMintWithSupply,
  createNft,
  createSafeToken2022,
  createTransferFeeToken,
  createTransferHookToken,
  expectError,
  fundedKeypair,
  lamportsOf,
  setProgramDataAccount,
  tokenBalance,
  warpForward,
} from "./helpers";

const PROGRAM_ID = new PublicKey("EmM2mjKXruMuSHWJmRiFZed9vypWn7oxL1CzgBws3Rhp");
const FEE_BPS = 50;
const HOUR = 3_600;
const DAY = 24 * HOUR;

type AssetSpecArg =
  | { sol: { lamports: BN } }
  | { spl: { mint: PublicKey; amount: BN } }
  | { nft: { mint: PublicKey } };

const sol = (lamports: number | bigint): AssetSpecArg => ({
  sol: { lamports: new BN(lamports.toString()) },
});
const spl = (mint: PublicKey, amount: number | bigint): AssetSpecArg => ({
  spl: { mint, amount: new BN(amount.toString()) },
});
const nft = (mint: PublicKey): AssetSpecArg => ({ nft: { mint } });

describe("bazaarfi program", async () => {
  let context: ProgramTestContext;
  let provider: BankrunProvider;
  let program: Program<Bazaarfi>;
  let authority: Keypair;
  let treasury: Keypair;
  let configPda: PublicKey;
  let seedCounter = 0n;

  const tradePda = (maker: PublicKey, seed: bigint) => {
    const seedBuf = Buffer.alloc(8);
    seedBuf.writeBigUInt64LE(seed);
    return PublicKey.findProgramAddressSync(
      [Buffer.from("trade"), maker.toBuffer(), seedBuf],
      PROGRAM_ID
    )[0];
  };

  // Every tx gets a unique compute-unit price so bankrun's dedup cache never
  // rejects intentionally repeated transactions as "already processed".
  let uniqNonce = 1;
  const makeUnique = (provider: BankrunProvider) => {
    const original = provider.sendAndConfirm!.bind(provider);
    provider.sendAndConfirm = async (tx: any, ...rest: any[]) => {
      if ("instructions" in tx) {
        tx.instructions.unshift(
          ComputeBudgetProgram.setComputeUnitPrice({ microLamports: uniqNonce++ })
        );
      }
      return original(tx, ...rest);
    };
    return provider;
  };

  const makerProgram = (maker: Keypair) => {
    const makerProvider = makeUnique(new BankrunProvider(context));
    makerProvider.wallet = {
      publicKey: maker.publicKey,
      signTransaction: async (tx: any) => {
        tx.partialSign(maker);
        return tx;
      },
      signAllTransactions: async (txs: any[]) => {
        txs.forEach((tx) => tx.partialSign(maker));
        return txs;
      },
    } as any;
    return new Program<Bazaarfi>(idl as Bazaarfi, makerProvider);
  };

  const nowOnChain = async () => {
    const clock = await context.banksClient.getClock();
    return Number(clock.unixTimestamp);
  };

  interface CreateTradeOpts {
    give: AssetSpecArg[];
    receive: AssetSpecArg[];
    duration?: number;
    allowedTaker?: PublicKey | null;
    counterTo?: PublicKey | null;
  }

  /** Creates + fully deposits + activates a trade for `maker`. */
  const setupActiveTrade = async (
    maker: Keypair,
    opts: CreateTradeOpts,
    mintsBySide: Array<{ mint: PublicKey; tokenProgram: PublicKey }>
  ) => {
    const seed = ++seedCounter;
    const trade = tradePda(maker.publicKey, seed);
    const prog = makerProgram(maker);
    const expiresAt = (await nowOnChain()) + (opts.duration ?? DAY);

    await prog.methods
      .createTrade(
        new BN(seed.toString()),
        opts.give as any,
        opts.receive as any,
        new BN(expiresAt),
        opts.allowedTaker ?? null,
        opts.counterTo ?? null
      )
      .accounts({ maker: maker.publicKey })
      .rpc();

    let tokenIdx = 0;
    for (let i = 0; i < opts.give.length; i++) {
      const asset = opts.give[i]!;
      if ("sol" in asset) {
        await prog.methods
          .depositSol(i)
          .accounts({ maker: maker.publicKey, trade } as any)
          .rpc();
      } else {
        const { mint, tokenProgram } = mintsBySide[tokenIdx++]!;
        await prog.methods
          .depositToken(i)
          .accounts({
            maker: maker.publicKey,
            trade,
            mint,
            tokenProgram,
          } as any)
          .rpc();
      }
    }

    await prog.methods
      .activateTrade()
      .accounts({ maker: maker.publicKey, trade } as any)
      .rpc();

    return { trade, seed, prog, expiresAt };
  };

  /** Builds the remaining-accounts list for accept_trade. */
  const acceptRemaining = (
    trade: PublicKey,
    taker: PublicKey,
    maker: PublicKey,
    give: Array<{ mint: PublicKey; tokenProgram: PublicKey } | null>,
    receive: Array<{ mint: PublicKey; tokenProgram: PublicKey } | null>
  ) => {
    const metas: Array<{ pubkey: PublicKey; isSigner: boolean; isWritable: boolean }> = [];
    for (const leg of give) {
      if (!leg) continue;
      metas.push(
        { pubkey: leg.mint, isSigner: false, isWritable: false },
        {
          pubkey: getAssociatedTokenAddressSync(leg.mint, trade, true, leg.tokenProgram),
          isSigner: false,
          isWritable: true,
        },
        {
          pubkey: getAssociatedTokenAddressSync(leg.mint, taker, false, leg.tokenProgram),
          isSigner: false,
          isWritable: true,
        }
      );
    }
    for (const leg of receive) {
      if (!leg) continue;
      metas.push(
        { pubkey: leg.mint, isSigner: false, isWritable: false },
        {
          pubkey: getAssociatedTokenAddressSync(leg.mint, taker, false, leg.tokenProgram),
          isSigner: false,
          isWritable: true,
        },
        {
          pubkey: getAssociatedTokenAddressSync(leg.mint, maker, false, leg.tokenProgram),
          isSigner: false,
          isWritable: true,
        }
      );
    }
    return metas;
  };

  const acceptTrade = async (
    taker: Keypair,
    maker: PublicKey,
    trade: PublicKey,
    remaining: ReturnType<typeof acceptRemaining>
  ) => {
    const prog = makerProgram(taker);
    return prog.methods
      .acceptTrade()
      .accounts({
        taker: taker.publicKey,
        maker,
        trade,
        treasury: treasury.publicKey,
      } as any)
      .remainingAccounts(remaining)
      .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 })])
      .rpc();
  };

  before(async () => {
    context = await startAnchor(path.join(import.meta.dirname, ".."), [], []);
    provider = makeUnique(new BankrunProvider(context));
    program = new Program<Bazaarfi>(idl as Bazaarfi, provider);
    authority = context.payer;
    treasury = await fundedKeypair(context, 1_000_000_000);
    [configPda] = PublicKey.findProgramAddressSync([Buffer.from("config")], PROGRAM_ID);
    setProgramDataAccount(context, PROGRAM_ID, authority.publicKey);
  });

  await test("initialize_config: rejects a signer that is not the upgrade authority", async () => {
    const impostor = await fundedKeypair(context);
    const impostorProgram = makerProgram(impostor);
    await expectError(
      impostorProgram.methods
        .initializeConfig(FEE_BPS, treasury.publicKey)
        .accounts({
          authority: impostor.publicKey,
          programData: setProgramDataAccount(context, PROGRAM_ID, authority.publicKey),
        } as any)
        .rpc(),
      "NotUpgradeAuthority"
    );
  });

  await test("initialize_config: rejects fees above the hard cap", async () => {
    const [programData] = PublicKey.findProgramAddressSync(
      [PROGRAM_ID.toBuffer()],
      new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111")
    );
    await expectError(
      program.methods
        .initializeConfig(501, treasury.publicKey)
        .accounts({ authority: authority.publicKey, programData } as any)
        .rpc(),
      "FeeTooHigh"
    );
  });

  await test("initialize_config: succeeds for the upgrade authority", async () => {
    const [programData] = PublicKey.findProgramAddressSync(
      [PROGRAM_ID.toBuffer()],
      new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111")
    );
    await program.methods
      .initializeConfig(FEE_BPS, treasury.publicKey)
      .accounts({ authority: authority.publicKey, programData } as any)
      .rpc();
    const config = await program.account.config.fetch(configPda);
    assert.equal(config.feeBps, FEE_BPS);
    assert.equal(config.paused, false);
    assert.equal(config.treasury.toBase58(), treasury.publicKey.toBase58());
  });

  await test("create_trade: validates asset manifests", async () => {
    const maker = await fundedKeypair(context);
    const prog = makerProgram(maker);
    const expiresAt = (await nowOnChain()) + DAY;
    const create = (give: AssetSpecArg[], receive: AssetSpecArg[], expiry = expiresAt) =>
      prog.methods
        .createTrade(
          new BN((++seedCounter).toString()),
          give as any,
          receive as any,
          new BN(expiry),
          null,
          null
        )
        .accounts({ maker: maker.publicKey })
        .rpc();

    // Empty side
    await expectError(create([], [sol(1_000_000)]), "InvalidAssetCount");
    // Zero amount
    await expectError(create([sol(0)], [sol(1_000_000)]), "ZeroAmount");
    const fakeMint = Keypair.generate().publicKey;
    await expectError(create([sol(1)], [spl(fakeMint, 0)]), "ZeroAmount");
    // Duplicate SOL entries on one side
    await expectError(create([sol(1), sol(2)], [sol(3)]), "DuplicateSol");
    // Duplicate mint on one side
    await expectError(
      create([spl(fakeMint, 1), nft(fakeMint)], [sol(1)]),
      "DuplicateAsset"
    );
    // Expiry too soon / too far
    const now = await nowOnChain();
    await expectError(create([sol(1)], [sol(2)], now + 60), "InvalidExpiry");
    await expectError(create([sol(1)], [sol(2)], now + 91 * DAY), "InvalidExpiry");
    // Cannot restrict the trade to yourself
    await expectError(
      prog.methods
        .createTrade(
          new BN((++seedCounter).toString()),
          [sol(1)] as any,
          [sol(2)] as any,
          new BN(expiresAt),
          maker.publicKey,
          null
        )
        .accounts({ maker: maker.publicKey })
        .rpc(),
      "SelfTrade"
    );
  });

  await test("full happy path: NFT + SOL + SPL bundle settles atomically with fee", async () => {
    const maker = await fundedKeypair(context);
    const taker = await fundedKeypair(context);

    // Maker offers: 1 NFT + 2 SOL + 500 classic-SPL tokens.
    const makerNft = await createNft(provider, authority, maker.publicKey);
    const makerToken = await createMintWithSupply(
      provider,
      authority,
      maker.publicKey,
      1_000n,
      { decimals: 2 }
    );
    // Maker wants: 100 Token-2022 tokens + 1 SOL.
    const wantedToken = await createSafeToken2022(
      provider,
      authority,
      taker.publicKey,
      500_000_000n,
      6
    );

    const giveSol = 2_000_000_000n;
    const receiveSol = 1_000_000_000n;

    const { trade } = await setupActiveTrade(
      maker,
      {
        give: [nft(makerNft.mint), sol(giveSol), spl(makerToken.mint, 500)],
        receive: [spl(wantedToken.mint, 100_000_000n), sol(receiveSol)],
      },
      [
        { mint: makerNft.mint, tokenProgram: TOKEN_PROGRAM_ID },
        { mint: makerToken.mint, tokenProgram: TOKEN_PROGRAM_ID },
      ]
    );

    // Escrow state checks: vaults hold the assets, trade holds the SOL.
    const nftVault = getAssociatedTokenAddressSync(makerNft.mint, trade, true);
    assert.equal(await tokenBalance(context, nftVault), 1n);
    const tokenVault = getAssociatedTokenAddressSync(makerToken.mint, trade, true);
    assert.equal(await tokenBalance(context, tokenVault), 500n);
    const tradeAccount = await program.account.trade.fetch(trade);
    assert.equal(tradeAccount.escrowedLamports.toString(), giveSol.toString());
    assert.deepEqual(tradeAccount.status, { active: {} });

    const makerLamportsBefore = await lamportsOf(context, maker.publicKey);
    const takerLamportsBefore = await lamportsOf(context, taker.publicKey);
    const treasuryBefore = await lamportsOf(context, treasury.publicKey);

    await acceptTrade(
      taker,
      maker.publicKey,
      trade,
      acceptRemaining(
        trade,
        taker.publicKey,
        maker.publicKey,
        [
          { mint: makerNft.mint, tokenProgram: TOKEN_PROGRAM_ID },
          null, // SOL leg
          { mint: makerToken.mint, tokenProgram: TOKEN_PROGRAM_ID },
        ],
        [{ mint: wantedToken.mint, tokenProgram: TOKEN_2022_PROGRAM_ID }, null]
      )
    );

    // Taker received the NFT and tokens.
    assert.equal(
      await tokenBalance(
        context,
        getAssociatedTokenAddressSync(makerNft.mint, taker.publicKey)
      ),
      1n
    );
    assert.equal(
      await tokenBalance(
        context,
        getAssociatedTokenAddressSync(makerToken.mint, taker.publicKey)
      ),
      500n
    );
    // Maker received the Token-2022 payment.
    assert.equal(
      await tokenBalance(
        context,
        getAssociatedTokenAddressSync(
          wantedToken.mint,
          maker.publicKey,
          false,
          TOKEN_2022_PROGRAM_ID
        )
      ),
      100_000_000n
    );
    // Vault ATAs were closed.
    assert.equal(await accountExists(context, nftVault), false);
    assert.equal(await accountExists(context, tokenVault), false);

    // SOL flows: maker +1 SOL (receive leg) + vault rents; taker +2 SOL - 1 SOL - fee - ata rents.
    const fee = ((giveSol + receiveSol) * BigInt(FEE_BPS)) / 10_000n;
    assert.equal(await lamportsOf(context, treasury.publicKey), treasuryBefore + fee);
    const makerAfter = await lamportsOf(context, maker.publicKey);
    assert.ok(makerAfter >= makerLamportsBefore + receiveSol);
    const takerAfter = await lamportsOf(context, taker.publicKey);
    assert.ok(takerAfter > takerLamportsBefore + giveSol - receiveSol - fee - 10_000_000n);
    assert.ok(takerAfter < takerLamportsBefore + giveSol - receiveSol - fee);

    // Status flipped; double-accept must fail.
    const settled = await program.account.trade.fetch(trade);
    assert.deepEqual(settled.status, { completed: {} });
    assert.equal(settled.taker!.toBase58(), taker.publicKey.toBase58());
    await expectError(
      acceptTrade(taker, maker.publicKey, trade, []),
      "InvalidStatus"
    );

    // Maker can close the settled trade and recover rent.
    const prog = makerProgram(maker);
    await prog.methods
      .closeTrade()
      .accounts({ maker: maker.publicKey, trade } as any)
      .rpc();
    assert.equal(await accountExists(context, trade), false);
  });

  await test("deposit: double deposit and spec mismatches are rejected", async () => {
    const maker = await fundedKeypair(context);
    const prog = makerProgram(maker);
    const token = await createMintWithSupply(provider, authority, maker.publicKey, 100n, {
      decimals: 0,
    });
    const otherToken = await createMintWithSupply(
      provider,
      authority,
      maker.publicKey,
      100n,
      { decimals: 0 }
    );

    const seed = ++seedCounter;
    const trade = tradePda(maker.publicKey, seed);
    const expiresAt = (await nowOnChain()) + DAY;
    await prog.methods
      .createTrade(
        new BN(seed.toString()),
        [spl(token.mint, 50), sol(1_000_000)] as any,
        [sol(5_000_000)] as any,
        new BN(expiresAt),
        null,
        null
      )
      .accounts({ maker: maker.publicKey })
      .rpc();

    // Wrong mint for index 0
    await expectError(
      prog.methods
        .depositToken(0)
        .accounts({
          maker: maker.publicKey,
          trade,
          mint: otherToken.mint,
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any)
        .rpc(),
      "AssetMismatch"
    );
    // Token deposit against the SOL index
    await expectError(
      prog.methods
        .depositToken(1)
        .accounts({
          maker: maker.publicKey,
          trade,
          mint: token.mint,
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any)
        .rpc(),
      "AssetMismatch"
    );
    // SOL deposit against the token index
    await expectError(
      prog.methods
        .depositSol(0)
        .accounts({ maker: maker.publicKey, trade } as any)
        .rpc(),
      "AssetMismatch"
    );
    // Out of bounds
    await expectError(
      prog.methods
        .depositSol(9)
        .accounts({ maker: maker.publicKey, trade } as any)
        .rpc(),
      "InvalidAssetIndex"
    );

    // Valid deposits
    await prog.methods
      .depositToken(0)
      .accounts({
        maker: maker.publicKey,
        trade,
        mint: token.mint,
        tokenProgram: TOKEN_PROGRAM_ID,
      } as any)
      .rpc();
    await prog.methods
      .depositSol(1)
      .accounts({ maker: maker.publicKey, trade } as any)
      .rpc();

    // Double deposits rejected
    await expectError(
      prog.methods
        .depositToken(0)
        .accounts({
          maker: maker.publicKey,
          trade,
          mint: token.mint,
          tokenProgram: TOKEN_PROGRAM_ID,
        } as any)
        .rpc(),
      "AlreadyDeposited"
    );
    await expectError(
      prog.methods
        .depositSol(1)
        .accounts({ maker: maker.publicKey, trade } as any)
        .rpc(),
      "AlreadyDeposited"
    );
  });

  await test("activate: rejected while escrow is incomplete", async () => {
    const maker = await fundedKeypair(context);
    const prog = makerProgram(maker);
    const seed = ++seedCounter;
    const trade = tradePda(maker.publicKey, seed);
    const expiresAt = (await nowOnChain()) + DAY;
    await prog.methods
      .createTrade(
        new BN(seed.toString()),
        [sol(1_000_000), sol(0) as any].slice(0, 1) as any,
        [sol(5)] as any,
        new BN(expiresAt),
        null,
        null
      )
      .accounts({ maker: maker.publicKey })
      .rpc();
    await expectError(
      prog.methods
        .activateTrade()
        .accounts({ maker: maker.publicKey, trade } as any)
        .rpc(),
      "IncompleteEscrow"
    );
  });

  await test("security: fake NFTs (supply > 1 or decimals > 0) rejected at deposit", async () => {
    const maker = await fundedKeypair(context);
    const prog = makerProgram(maker);
    // "NFT" with supply 5
    const fakeSupply = await createMintWithSupply(
      provider,
      authority,
      maker.publicKey,
      5n,
      { decimals: 0 }
    );
    // "NFT" with decimals 4
    const fakeDecimals = await createMintWithSupply(
      provider,
      authority,
      maker.publicKey,
      10_000n,
      { decimals: 4 }
    );

    for (const fake of [fakeSupply, fakeDecimals]) {
      const seed = ++seedCounter;
      const trade = tradePda(maker.publicKey, seed);
      const expiresAt = (await nowOnChain()) + DAY;
      await prog.methods
        .createTrade(
          new BN(seed.toString()),
          [nft(fake.mint)] as any,
          [sol(1_000_000)] as any,
          new BN(expiresAt),
          null,
          null
        )
        .accounts({ maker: maker.publicKey })
        .rpc();
      await expectError(
        prog.methods
          .depositToken(0)
          .accounts({
            maker: maker.publicKey,
            trade,
            mint: fake.mint,
            tokenProgram: TOKEN_PROGRAM_ID,
          } as any)
          .rpc(),
        "NotAnNft"
      );
    }
  });

  await test("security: Token-2022 transfer-fee mints rejected at deposit", async () => {
    const maker = await fundedKeypair(context);
    const prog = makerProgram(maker);
    const feeToken = await createTransferFeeToken(
      provider,
      authority,
      maker.publicKey,
      1_000_000n
    );
    const seed = ++seedCounter;
    const trade = tradePda(maker.publicKey, seed);
    const expiresAt = (await nowOnChain()) + DAY;
    await prog.methods
      .createTrade(
        new BN(seed.toString()),
        [spl(feeToken.mint, 1_000)] as any,
        [sol(1_000_000)] as any,
        new BN(expiresAt),
        null,
        null
      )
      .accounts({ maker: maker.publicKey })
      .rpc();
    await expectError(
      prog.methods
        .depositToken(0)
        .accounts({
          maker: maker.publicKey,
          trade,
          mint: feeToken.mint,
          tokenProgram: TOKEN_2022_PROGRAM_ID,
        } as any)
        .rpc(),
      "ForbiddenMintExtension"
    );
  });

  await test("security: transfer-hook mint on the receive side aborts settlement", async () => {
    const maker = await fundedKeypair(context);
    const taker = await fundedKeypair(context);
    const hookToken = await createTransferHookToken(
      provider,
      authority,
      taker.publicKey,
      1_000_000n
    );

    const { trade } = await setupActiveTrade(
      maker,
      {
        give: [sol(1_000_000_000)],
        receive: [spl(hookToken.mint, 1_000)],
      },
      []
    );

    await expectError(
      acceptTrade(
        taker,
        maker.publicKey,
        trade,
        acceptRemaining(
          trade,
          taker.publicKey,
          maker.publicKey,
          [null],
          [{ mint: hookToken.mint, tokenProgram: TOKEN_2022_PROGRAM_ID }]
        )
      ),
      "ForbiddenMintExtension"
    );

    // Escrow untouched: trade still active with full SOL escrow.
    const t = await program.account.trade.fetch(trade);
    assert.deepEqual(t.status, { active: {} });
    assert.equal(t.escrowedLamports.toString(), "1000000000");
  });

  await test("security: spoofed token accounts rejected at settlement", async () => {
    const maker = await fundedKeypair(context);
    const taker = await fundedKeypair(context);
    const attacker = await fundedKeypair(context);
    const makerNft = await createNft(provider, authority, maker.publicKey);

    const { trade } = await setupActiveTrade(
      maker,
      { give: [nft(makerNft.mint)], receive: [sol(1_000_000)] },
      [{ mint: makerNft.mint, tokenProgram: TOKEN_PROGRAM_ID }]
    );

    // Destination ATA swapped for the attacker's — must fail derivation check.
    const spoofed = acceptRemaining(
      trade,
      attacker.publicKey, // wrong owner for the taker-side ATA
      maker.publicKey,
      [{ mint: makerNft.mint, tokenProgram: TOKEN_PROGRAM_ID }],
      [null]
    );
    await expectError(
      acceptTrade(taker, maker.publicKey, trade, spoofed),
      "InvalidTokenAccount"
    );

    // Missing remaining accounts entirely.
    await expectError(
      acceptTrade(taker, maker.publicKey, trade, []),
      "InvalidRemainingAccounts"
    );

    // Extra smuggled accounts after the valid set.
    const valid = acceptRemaining(
      trade,
      taker.publicKey,
      maker.publicKey,
      [{ mint: makerNft.mint, tokenProgram: TOKEN_PROGRAM_ID }],
      [null]
    );
    await expectError(
      acceptTrade(taker, maker.publicKey, trade, [...valid, ...valid]),
      "InvalidRemainingAccounts"
    );

    // The correct set settles fine.
    await acceptTrade(taker, maker.publicKey, trade, valid);
    assert.equal(
      await tokenBalance(
        context,
        getAssociatedTokenAddressSync(makerNft.mint, taker.publicKey)
      ),
      1n
    );
  });

  await test("access control: maker cannot accept own trade; private trades enforce the taker", async () => {
    const maker = await fundedKeypair(context);
    const friend = await fundedKeypair(context);
    const stranger = await fundedKeypair(context);

    const { trade } = await setupActiveTrade(
      maker,
      {
        give: [sol(500_000_000)],
        receive: [sol(400_000_000)],
        allowedTaker: friend.publicKey,
      },
      []
    );

    await expectError(
      acceptTrade(maker, maker.publicKey, trade, []),
      "SelfTrade"
    );
    await expectError(
      acceptTrade(stranger, maker.publicKey, trade, []),
      "UnauthorizedTaker"
    );
    await acceptTrade(friend, maker.publicKey, trade, []);
    const t = await program.account.trade.fetch(trade);
    assert.deepEqual(t.status, { completed: {} });
  });

  await test("cancel + reclaim: escrow returns fully and vaults close", async () => {
    const maker = await fundedKeypair(context);
    const stranger = await fundedKeypair(context);
    const token = await createMintWithSupply(provider, authority, maker.publicKey, 777n, {
      decimals: 0,
    });

    const { trade, prog } = await setupActiveTrade(
      maker,
      { give: [spl(token.mint, 777), sol(3_000_000_000)], receive: [sol(1)] },
      [{ mint: token.mint, tokenProgram: TOKEN_PROGRAM_ID }]
    );

    // A stranger cannot cancel someone else's trade (PDA seeds bind the maker).
    const strangerProg = makerProgram(stranger);
    await expectError(
      strangerProg.methods
        .cancelTrade()
        .accounts({ maker: stranger.publicKey, trade } as any)
        .rpc(),
      "ConstraintSeeds"
    );

    const before = await lamportsOf(context, maker.publicKey);
    await prog.methods
      .cancelTrade()
      .accounts({ maker: maker.publicKey, trade } as any)
      .rpc();
    const afterCancel = await lamportsOf(context, maker.publicKey);
    assert.ok(afterCancel >= before + 3_000_000_000n - 100_000n);

    // Cannot close while the token is still escrowed.
    await expectError(
      prog.methods
        .closeTrade()
        .accounts({ maker: maker.publicKey, trade } as any)
        .rpc(),
      "EscrowNotEmpty"
    );

    await prog.methods
      .reclaimToken(0)
      .accounts({
        maker: maker.publicKey,
        trade,
        mint: token.mint,
        tokenProgram: TOKEN_PROGRAM_ID,
      } as any)
      .rpc();
    assert.equal(await tokenBalance(context, token.ata), 777n);
    assert.equal(
      await accountExists(
        context,
        getAssociatedTokenAddressSync(token.mint, trade, true)
      ),
      false
    );

    // Unique CU limit keeps this retry from colliding with the earlier
    // (failed) close attempt in bankrun's dedup cache.
    await prog.methods
      .closeTrade()
      .accounts({ maker: maker.publicKey, trade } as any)
      .preInstructions([ComputeBudgetProgram.setComputeUnitLimit({ units: 250_123 })])
      .rpc();
    assert.equal(await accountExists(context, trade), false);
  });

  await test("expiry: cranks are permissionless, expired trades cannot settle", async () => {
    const maker = await fundedKeypair(context);
    const taker = await fundedKeypair(context);
    const cranker = await fundedKeypair(context);

    const { trade } = await setupActiveTrade(
      maker,
      { give: [sol(2_000_000_000)], receive: [sol(1_000_000)], duration: 2 * HOUR },
      []
    );

    // Too early to expire.
    const crankerProg = makerProgram(cranker);
    await expectError(
      crankerProg.methods
        .expireTrade()
        .accounts({ cranker: cranker.publicKey, trade, maker: maker.publicKey } as any)
        .rpc(),
      "NotExpiredYet"
    );

    await warpForward(context, BigInt(3 * HOUR));

    // Settlement after the deadline fails on-chain.
    await expectError(
      acceptTrade(taker, maker.publicKey, trade, []),
      "TradeExpired"
    );

    // Anyone can crank the expiry; SOL refunds to the maker automatically.
    const before = await lamportsOf(context, maker.publicKey);
    await crankerProg.methods
      .expireTrade()
      .accounts({ cranker: cranker.publicKey, trade, maker: maker.publicKey } as any)
      .rpc();
    assert.equal(await lamportsOf(context, maker.publicKey), before + 2_000_000_000n);
    const t = await program.account.trade.fetch(trade);
    assert.deepEqual(t.status, { expired: {} });

    // Expired trades cannot be accepted or re-expired.
    await expectError(acceptTrade(taker, maker.publicKey, trade, []), "InvalidStatus");
  });

  await test("counter offers: private trade linked to the original settles for the maker", async () => {
    const alice = await fundedKeypair(context);
    const bob = await fundedKeypair(context);
    const aliceNft = await createNft(provider, authority, alice.publicKey);

    // Alice lists her NFT for 5 SOL.
    const original = await setupActiveTrade(
      alice,
      { give: [nft(aliceNft.mint)], receive: [sol(5_000_000_000)] },
      [{ mint: aliceNft.mint, tokenProgram: TOKEN_PROGRAM_ID }]
    );

    // Bob counters: 3 SOL for the same NFT — as a private reverse trade.
    const counter = await setupActiveTrade(
      bob,
      {
        give: [sol(3_000_000_000)],
        receive: [nft(aliceNft.mint)],
        allowedTaker: alice.publicKey,
        counterTo: original.trade,
      },
      []
    );

    const counterAccount = await program.account.trade.fetch(counter.trade);
    assert.equal(counterAccount.counterTo!.toBase58(), original.trade.toBase58());

    // Alice cannot accept her own counter... wait, she is the taker here.
    // But her NFT is escrowed in the original trade. She must cancel first.
    await expectError(
      acceptTrade(
        alice,
        bob.publicKey,
        counter.trade,
        acceptRemaining(
          counter.trade,
          alice.publicKey,
          bob.publicKey,
          [null],
          [{ mint: aliceNft.mint, tokenProgram: TOKEN_PROGRAM_ID }]
        )
      ),
      "insufficient funds"
    );

    // Cancel the original, reclaim the NFT, then accept the counter.
    await original.prog.methods
      .cancelTrade()
      .accounts({ maker: alice.publicKey, trade: original.trade } as any)
      .rpc();
    await original.prog.methods
      .reclaimToken(0)
      .accounts({
        maker: alice.publicKey,
        trade: original.trade,
        mint: aliceNft.mint,
        tokenProgram: TOKEN_PROGRAM_ID,
      } as any)
      .rpc();

    await acceptTrade(
      alice,
      bob.publicKey,
      counter.trade,
      acceptRemaining(
        counter.trade,
        alice.publicKey,
        bob.publicKey,
        [null],
        [{ mint: aliceNft.mint, tokenProgram: TOKEN_PROGRAM_ID }]
      )
    );

    // Bob owns the NFT; Alice got the 3 SOL.
    assert.equal(
      await tokenBalance(
        context,
        getAssociatedTokenAddressSync(aliceNft.mint, bob.publicKey)
      ),
      1n
    );
  });

  await test("pause: circuit breaker blocks new activity but never withdrawals", async () => {
    const maker = await fundedKeypair(context);
    const taker = await fundedKeypair(context);

    const live = await setupActiveTrade(
      maker,
      { give: [sol(1_000_000_000)], receive: [sol(500_000)] },
      []
    );

    await program.methods
      .updateConfig(null, null, true, null)
      .accounts({ authority: authority.publicKey } as any)
      .rpc();

    // New trades blocked.
    const prog = makerProgram(maker);
    await expectError(
      prog.methods
        .createTrade(
          new BN((++seedCounter).toString()),
          [sol(1)] as any,
          [sol(2)] as any,
          new BN((await nowOnChain()) + DAY),
          null,
          null
        )
        .accounts({ maker: maker.publicKey })
        .rpc(),
      "Paused"
    );
    // Settlement blocked.
    await expectError(acceptTrade(taker, maker.publicKey, live.trade, []), "Paused");

    // But the maker can still cancel and withdraw while paused.
    await prog.methods
      .cancelTrade()
      .accounts({ maker: maker.publicKey, trade: live.trade } as any)
      .rpc();
    const t = await program.account.trade.fetch(live.trade);
    assert.deepEqual(t.status, { cancelled: {} });

    // Unpause and verify config authority checks.
    await program.methods
      .updateConfig(null, null, false, null)
      .accounts({ authority: authority.publicKey } as any)
      .rpc();
    const impostor = await fundedKeypair(context);
    await expectError(
      makerProgram(impostor)
        .methods.updateConfig(0, null, null, null)
        .accounts({ authority: impostor.publicKey } as any)
        .rpc(),
      "ConstraintHasOne"
    );
  });

  await test("treasury spoofing: settlement requires the config treasury", async () => {
    const maker = await fundedKeypair(context);
    const taker = await fundedKeypair(context);
    const fakeTreasury = await fundedKeypair(context);

    const { trade } = await setupActiveTrade(
      maker,
      { give: [sol(1_000_000_000)], receive: [sol(500_000)] },
      []
    );

    const prog = makerProgram(taker);
    await expectError(
      prog.methods
        .acceptTrade()
        .accounts({
          taker: taker.publicKey,
          maker: maker.publicKey,
          trade,
          treasury: fakeTreasury.publicKey,
        } as any)
        .remainingAccounts([])
        .rpc(),
      "InvalidTreasury"
    );
  });
});
