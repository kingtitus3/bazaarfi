"use client";

import type {
  Connection,
  Transaction,
  VersionedTransaction,
} from "@solana/web3.js";
import type { WalletContextState } from "@solana/wallet-adapter-react";

export interface StageUpdate {
  stage: number;
  total: number;
  label: string;
  signature?: string;
}

/**
 * Signs a set of staged transactions in one wallet prompt (signAllTransactions)
 * and lands them strictly in order, confirming each before the next.
 */
export async function signAndSendStaged(
  connection: Connection,
  wallet: WalletContextState,
  stages: Array<{ label: string; tx: Transaction }>,
  onUpdate: (u: StageUpdate) => void
): Promise<string[]> {
  if (!wallet.publicKey || !wallet.signAllTransactions) {
    throw new Error("Wallet not connected");
  }

  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("confirmed");
  for (const { tx } of stages) {
    tx.recentBlockhash = blockhash;
    tx.feePayer = wallet.publicKey;
  }

  const signed = await wallet.signAllTransactions(stages.map((s) => s.tx));
  const signatures: string[] = [];

  for (let i = 0; i < signed.length; i++) {
    const stage = stages[i]!;
    onUpdate({ stage: i, total: stages.length, label: stage.label });
    const signature = await connection.sendRawTransaction(signed[i]!.serialize(), {
      skipPreflight: false,
      maxRetries: 3,
    });
    await connection.confirmTransaction(
      { signature, blockhash, lastValidBlockHeight },
      "confirmed"
    );
    signatures.push(signature);
    onUpdate({ stage: i, total: stages.length, label: stage.label, signature });
  }
  return signatures;
}

/** Sign and land a single versioned transaction. */
export async function signAndSendVersioned(
  connection: Connection,
  wallet: WalletContextState,
  tx: VersionedTransaction
): Promise<string> {
  if (!wallet.signTransaction) throw new Error("Wallet not connected");
  const signed = await wallet.signTransaction(tx);
  const signature = await connection.sendRawTransaction(signed.serialize(), {
    skipPreflight: false,
    maxRetries: 3,
  });
  const { blockhash, lastValidBlockHeight } =
    await connection.getLatestBlockhash("confirmed");
  await connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight },
    "confirmed"
  );
  return signature;
}
