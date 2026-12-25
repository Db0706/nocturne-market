import { ComputeBudgetProgram, Connection, Keypair, PublicKey, Signer, Transaction, TransactionInstruction } from "@solana/web3.js";
import { decodeError } from "./errors.ts";

/** A browser wallet (Phantom, Solflare, wallet-adapter): it signs but never hands over its key. */
export interface WalletSigner { publicKey: PublicKey; signTransaction<T extends Transaction>(tx: T): Promise<T> }
/** Anything that can co-sign a relayed transaction: a Keypair or a browser wallet. */
export type TxSigner = Signer | WalletSigner;
export const isWalletSigner = (s: TxSigner): s is WalletSigner => typeof (s as WalletSigner).signTransaction === "function" && !(s as Signer).secretKey;
/** Keypairs sign first (partialSign), then each wallet adds its signature. Returns the fully signed transaction. */
export async function coSign(tx: Transaction, signers: TxSigner[]): Promise<Transaction> {
  const keys = signers.filter((s): s is Signer => !isWalletSigner(s));
  if (keys.length) tx.partialSign(...keys);
  for (const w of signers.filter(isWalletSigner)) tx = await w.signTransaction(tx);
  return tx;
}

export interface SendStats { signature: string; computeUnits?: number; txBytes: number; ms: number }
/**
 * Fee payer abstraction. Private actions are submitted by a relayer so the owner's identity wallet is
 * never a signer or fee payer of the confidential path. The relayer sees: timing, submitted instruction
 * data (public anyway), and the client's network address. It cannot redirect outputs (bound by proofs).
 */
export interface Relayer { publicKey: PublicKey; send(ixs: TransactionInstruction[], extraSigners?: TxSigner[], opts?: { cu?: number }): Promise<SendStats> }

export class LocalRelayer implements Relayer {
  log: SendStats[] = [];
  constructor(readonly connection: Connection, readonly keypair: Keypair) {}
  get publicKey() { return this.keypair.publicKey; }
  async send(ixs: TransactionInstruction[], extraSigners: TxSigner[] = [], opts: { cu?: number } = {}): Promise<SendStats> {
    let tx = new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: opts.cu ?? 600_000 }), ...ixs);
    tx.feePayer = this.keypair.publicKey;
    const t0 = performance.now();
    let txBytes = 0;
    try {
      const { blockhash, lastValidBlockHeight } = await this.connection.getLatestBlockhash("confirmed");
      tx.recentBlockhash = blockhash;
      const others = extraSigners.filter((s) => !s.publicKey.equals(this.keypair.publicKey));
      tx.partialSign(this.keypair);
      tx = await coSign(tx, others);
      const wire = tx.serialize();
      txBytes = wire.length;
      const signature = await this.connection.sendRawTransaction(wire, { skipPreflight: false, preflightCommitment: "confirmed" });
      const conf = await this.connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed");
      if (conf.value.err) { const e: any = new Error(`transaction ${signature} failed: ${JSON.stringify(conf.value.err)}`); e.signature = signature; throw e; }
      const info = await this.connection.getTransaction(signature, { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
      const s: SendStats = { signature, computeUnits: info?.meta?.computeUnitsConsumed ?? undefined, txBytes, ms: performance.now() - t0 };
      this.log.push(s);
      return s;
    } catch (e: any) {
      if (!e?.logs && e?.getLogs) { try { e.logs = await e.getLogs(this.connection); } catch {} }
      throw decodeError(e);
    }
  }
}
