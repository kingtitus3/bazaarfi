import {
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  ACCOUNT_SIZE,
  AccountLayout,
  MINT_SIZE,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMint2Instruction,
  createMintToInstruction,
  createSetAuthorityInstruction,
  AuthorityType,
  getAssociatedTokenAddressSync,
  getMintLen,
  ExtensionType,
  createInitializeTransferFeeConfigInstruction,
  createInitializeMetadataPointerInstruction,
  createInitializeTransferHookInstruction,
} from "@solana/spl-token";
import { Clock, type ProgramTestContext } from "solana-bankrun";
import type { BankrunProvider } from "anchor-bankrun";

export const LOADER_ID = new PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");

/** Send instructions directly through the banks client with explicit signers. */
export async function sendIxs(
  provider: BankrunProvider,
  ixs: TransactionInstruction[],
  signers: Keypair[]
): Promise<void> {
  const payer = signers[0]!;
  const tx = new Transaction().add(...ixs);
  tx.recentBlockhash = provider.context.lastBlockhash;
  tx.feePayer = payer.publicKey;
  tx.sign(...signers);
  await provider.context.banksClient.processTransaction(tx);
}

/** Inject a fabricated upgradeable-loader ProgramData account so that
 *  initialize_config's upgrade-authority check can pass in tests. */
export function setProgramDataAccount(
  context: ProgramTestContext,
  programId: PublicKey,
  upgradeAuthority: PublicKey
): PublicKey {
  const [programData] = PublicKey.findProgramAddressSync(
    [programId.toBuffer()],
    LOADER_ID
  );
  const data = Buffer.alloc(4 + 8 + 1 + 32);
  data.writeUInt32LE(3, 0); // UpgradeableLoaderState::ProgramData
  data.writeBigUInt64LE(0n, 4); // slot
  data.writeUInt8(1, 12); // Some(authority)
  upgradeAuthority.toBuffer().copy(data, 13);
  context.setAccount(programData, {
    lamports: 1_000_000_000,
    data,
    owner: LOADER_ID,
    executable: false,
  });
  return programData;
}

export async function fundedKeypair(
  context: ProgramTestContext,
  lamports = 100_000_000_000
): Promise<Keypair> {
  const kp = Keypair.generate();
  context.setAccount(kp.publicKey, {
    lamports,
    data: Buffer.alloc(0),
    owner: SystemProgram.programId,
    executable: false,
  });
  return kp;
}

export interface MintOptions {
  decimals?: number;
  tokenProgram?: PublicKey;
  /** Extra instructions to run between account creation and initialize_mint. */
  preInit?: (mint: PublicKey) => TransactionInstruction[];
  extensions?: ExtensionType[];
  /** Remove mint authority after minting (NFT-style). */
  freezeSupply?: boolean;
}

/** Create a mint and optionally mint `supply` to `owner`'s ATA. */
export async function createMintWithSupply(
  provider: BankrunProvider,
  payer: Keypair,
  owner: PublicKey,
  supply: bigint,
  opts: MintOptions = {}
): Promise<{ mint: PublicKey; ata: PublicKey }> {
  const decimals = opts.decimals ?? 0;
  const tokenProgram = opts.tokenProgram ?? TOKEN_PROGRAM_ID;
  const mintKp = Keypair.generate();
  const mintLen = opts.extensions ? getMintLen(opts.extensions) : MINT_SIZE;
  const rent = await provider.context.banksClient.getRent();
  const lamports = Number(rent.minimumBalance(BigInt(mintLen)));

  const ixs: TransactionInstruction[] = [
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mintKp.publicKey,
      space: mintLen,
      lamports,
      programId: tokenProgram,
    }),
  ];
  if (opts.preInit) ixs.push(...opts.preInit(mintKp.publicKey));
  ixs.push(
    createInitializeMint2Instruction(
      mintKp.publicKey,
      decimals,
      payer.publicKey,
      null,
      tokenProgram
    )
  );

  const ata = getAssociatedTokenAddressSync(mintKp.publicKey, owner, true, tokenProgram);
  if (supply > 0n) {
    ixs.push(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        ata,
        owner,
        mintKp.publicKey,
        tokenProgram
      ),
      createMintToInstruction(
        mintKp.publicKey,
        ata,
        payer.publicKey,
        supply,
        [],
        tokenProgram
      )
    );
  }
  if (opts.freezeSupply) {
    ixs.push(
      createSetAuthorityInstruction(
        mintKp.publicKey,
        payer.publicKey,
        AuthorityType.MintTokens,
        null,
        [],
        tokenProgram
      )
    );
  }

  await sendIxs(provider, ixs, [payer, mintKp]);
  return { mint: mintKp.publicKey, ata };
}

/** NFT-style mint: decimals 0, supply 1, mint authority removed. */
export async function createNft(
  provider: BankrunProvider,
  payer: Keypair,
  owner: PublicKey
): Promise<{ mint: PublicKey; ata: PublicKey }> {
  return createMintWithSupply(provider, payer, owner, 1n, {
    decimals: 0,
    freezeSupply: true,
  });
}

/** Token-2022 mint with a safe extension (metadata pointer). */
export async function createSafeToken2022(
  provider: BankrunProvider,
  payer: Keypair,
  owner: PublicKey,
  supply: bigint,
  decimals = 6
): Promise<{ mint: PublicKey; ata: PublicKey }> {
  return createMintWithSupply(provider, payer, owner, supply, {
    decimals,
    tokenProgram: TOKEN_2022_PROGRAM_ID,
    extensions: [ExtensionType.MetadataPointer],
    preInit: (mint) => [
      createInitializeMetadataPointerInstruction(
        mint,
        payer.publicKey,
        mint,
        TOKEN_2022_PROGRAM_ID
      ),
    ],
  });
}

/** Token-2022 mint with a transfer fee — must be rejected by the program. */
export async function createTransferFeeToken(
  provider: BankrunProvider,
  payer: Keypair,
  owner: PublicKey,
  supply: bigint
): Promise<{ mint: PublicKey; ata: PublicKey }> {
  return createMintWithSupply(provider, payer, owner, supply, {
    decimals: 6,
    tokenProgram: TOKEN_2022_PROGRAM_ID,
    extensions: [ExtensionType.TransferFeeConfig],
    preInit: (mint) => [
      createInitializeTransferFeeConfigInstruction(
        mint,
        payer.publicKey,
        payer.publicKey,
        100,
        1_000_000n,
        TOKEN_2022_PROGRAM_ID
      ),
    ],
  });
}

/** Token-2022 mint with a transfer hook — must be rejected by the program. */
export async function createTransferHookToken(
  provider: BankrunProvider,
  payer: Keypair,
  owner: PublicKey,
  supply: bigint
): Promise<{ mint: PublicKey; ata: PublicKey }> {
  return createMintWithSupply(provider, payer, owner, supply, {
    decimals: 6,
    tokenProgram: TOKEN_2022_PROGRAM_ID,
    extensions: [ExtensionType.TransferHook],
    preInit: (mint) => [
      createInitializeTransferHookInstruction(
        mint,
        payer.publicKey,
        PublicKey.default,
        TOKEN_2022_PROGRAM_ID
      ),
    ],
  });
}

export async function tokenBalance(
  context: ProgramTestContext,
  ata: PublicKey
): Promise<bigint> {
  const account = await context.banksClient.getAccount(ata);
  if (!account || account.data.length < ACCOUNT_SIZE) return 0n;
  const decoded = AccountLayout.decode(Buffer.from(account.data.slice(0, ACCOUNT_SIZE)));
  return decoded.amount;
}

export async function lamportsOf(
  context: ProgramTestContext,
  address: PublicKey
): Promise<bigint> {
  const account = await context.banksClient.getAccount(address);
  return BigInt(account?.lamports ?? 0);
}

export async function accountExists(
  context: ProgramTestContext,
  address: PublicKey
): Promise<boolean> {
  const account = await context.banksClient.getAccount(address);
  return account !== null && account.lamports > 0;
}

/** Warp the bankrun clock forward by `seconds`. */
export async function warpForward(
  context: ProgramTestContext,
  seconds: bigint
): Promise<void> {
  const clock = await context.banksClient.getClock();
  context.setClock(
    new Clock(
      clock.slot + 1n,
      clock.epochStartTimestamp,
      clock.epoch,
      clock.leaderScheduleEpoch,
      clock.unixTimestamp + seconds
    )
  );
}

export async function expectError(
  promise: Promise<unknown>,
  errorCode: string
): Promise<void> {
  try {
    await promise;
  } catch (e) {
    const message = e instanceof Error ? `${e.message}\n${JSON.stringify(e)}` : String(e);
    if (message.includes(errorCode)) return;
    throw new Error(`Expected error "${errorCode}" but got: ${message}`);
  }
  throw new Error(`Expected error "${errorCode}" but the transaction succeeded`);
}
