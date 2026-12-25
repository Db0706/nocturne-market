// Browser/CLI relayer client: the fee-payer key lives in a relayer service, never in the client.
// The client builds and partially signs (one-time record/mint keypairs, paying wallets) and the service
// validates the transaction against its policy, adds the fee-payer signature and submits it.
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, Signer, Transaction, TransactionInstruction } from "@solana/web3.js";
import { Relayer, SendStats, TxSigner, coSign, isWalletSigner } from "./relayer.ts";
import { SealedError, decodeError } from "./errors.ts";

const b64 = (u: Uint8Array) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };

export interface HttpRelayerOptions {
  /** Sent on every request, e.g. the game's own session token when a game server fronts the relayer. */
  headers?: Record<string, string>;
  /** Per-request timeout (default 60 s: a relay waits for confirmation). */
  timeoutMs?: number;
}
/** fetch with a timeout and a SealedError for network failures, so callers branch on one error type. */
async function call(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  try { return await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }); }
  catch (e: any) {
    if (e?.name === "TimeoutError" || e?.name === "AbortError") throw new SealedError("Timeout", `relayer did not answer within ${Math.round(timeoutMs / 1000)} s`);
    throw new SealedError("RelayerUnavailable", `cannot reach the relayer (${String(e?.message ?? e).slice(0, 120)})`);
  }
}
/** A proxy or crashed relayer can answer with HTML or nothing: never let that surface as a JSON SyntaxError. */
async function body(r: Response): Promise<any> {
  const text = await r.text();
  try { return text ? JSON.parse(text) : {}; } catch { return { error: `relayer answered ${r.status} with a non-JSON body` }; }
}

export class HttpRelayer implements Relayer {
  readonly timeoutMs: number;
  /** `headers` go on every request, e.g. the game's own session token when a game server fronts the relayer. */
  constructor(readonly connection: Connection, readonly url: string, readonly publicKey: PublicKey, readonly headers: Record<string, string> = {}, timeoutMs = 60_000) {
    this.url = url.replace(/\/+$/, ""); this.timeoutMs = timeoutMs;
  }
  static async connect(connection: Connection, url: string, opts: HttpRelayerOptions = {}) {
    const base = url.replace(/\/+$/, ""); const timeoutMs = opts.timeoutMs ?? 60_000;
    const r = await call(`${base}/relayer`, { headers: opts.headers }, Math.min(timeoutMs, 15_000));
    const b = await body(r);
    if (!r.ok || typeof b.publicKey !== "string") throw new SealedError("RelayerUnavailable", `relayer at ${base} answered ${r.status}${b.error ? `: ${b.error}` : ""}`);
    return new HttpRelayer(connection, base, new PublicKey(b.publicKey), opts.headers ?? {}, timeoutMs);
  }
  async send(ixs: TransactionInstruction[], extraSigners: TxSigner[] = [], opts: { cu?: number } = {}): Promise<SendStats> {
    const t0 = performance.now();
    // Browser wallets rewrite an unsigned transaction to add their own priority fee, which here the relayer would pay (and
    // refuses above a cap). They cannot change one that already carries a signature, so when no keypair signs anyway, a
    // one-time key signs first. It is attached to the compute-limit instruction, which ignores accounts: it has no authority.
    const limit = ComputeBudgetProgram.setComputeUnitLimit({ units: opts.cu ?? 600_000 });
    if (extraSigners.length && extraSigners.every(isWalletSigner)) {
      const lock = Keypair.generate();
      limit.keys.push({ pubkey: lock.publicKey, isSigner: true, isWritable: false });
      extraSigners = [lock, ...extraSigners];
    }
    let tx = new Transaction().add(limit, ...ixs);
    tx.feePayer = this.publicKey;
    tx.recentBlockhash = (await this.connection.getLatestBlockhash("confirmed")).blockhash;
    if (extraSigners.length) tx = await coSign(tx, extraSigners);
    const wire = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
    const r = await call(`${this.url}/relay`, { method: "POST", headers: { ...this.headers, "content-type": "application/json" }, body: JSON.stringify({ tx: b64(wire) }) }, this.timeoutMs);
    const res = await body(r);
    if (!r.ok) {
      if (res.code) throw new SealedError(res.code, res.detail ?? res.code, res.logs);
      if (r.status === 429) throw new SealedError("RateLimited", res.error ?? "relayer quota reached; retry later");
      throw decodeError(new Error(res.error ?? `relay ${r.status}`));
    }
    if (typeof res.signature !== "string") throw new SealedError("RelayerUnavailable", "relayer accepted the request but returned no signature");
    return { signature: res.signature, computeUnits: res.computeUnits, txBytes: wire.length, ms: performance.now() - t0 };
  }
}
