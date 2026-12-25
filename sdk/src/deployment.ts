// Node (CJS interop) exposes Anchor as a default export; the browser ESM build only has named exports.
// Reflect.get, not `.default`: bundlers (webpack/Next) reject a static `.default` read on a module without one.
import type { TxSigner } from "./relayer.ts";
import * as anchorNs from "@coral-xyz/anchor";
const anchorPkg: any = Reflect.get(anchorNs, "default") ?? anchorNs;
import type { Program as AnchorProgram, BN as BNType } from "@coral-xyz/anchor";
const { AnchorProvider, BN, Program } = anchorPkg as unknown as typeof import("@coral-xyz/anchor");
/** Anchor needs a wallet object; the SDK never signs through Anchor (all signing is explicit), so it refuses. */
const READ_ONLY_WALLET = {
  publicKey: PublicKey.default,
  signTransaction: async () => { throw new Error("read-only provider: the SDK never signs through Anchor"); },
  signAllTransactions: async () => { throw new Error("read-only provider: the SDK never signs through Anchor"); },
} as any;
export { BN };
import { Connection, Keypair, PublicKey, SystemProgram, TransactionInstruction } from "@solana/web3.js";
import idlJson from "./idl/sealed_assets.json" with { type: "json" };
import type { SealedAssets } from "./idl/sealed_assets.ts";
import { RECORD_STATUS, VERIFIER_VERSION } from "./constants.ts";
import { Fe, fromBe, toBe32 } from "./field.ts";
import { pdas } from "./pdas.ts";
import { LocalTree } from "./tree.ts";
import { Relayer, SendStats } from "./relayer.ts";
import { EncodedProof } from "./proof.ts";
import { SealedError, withHint } from "./errors.ts";
import { deploymentDomain } from "./hash.ts";

export const IDL = idlJson as any;
export const PROGRAM_ID = new PublicKey(IDL.address);
export const b32 = (x: Fe | Uint8Array) => Array.from(typeof x === "bigint" ? toBe32(x) : x);
export const bn = (x: bigint | number) => new BN(x.toString());

export interface RecordInfo { address: PublicKey; kind: number; status: number; uploader: PublicKey; payloadHash: Uint8Array; cm: Fe; leafIndex: number; slot: number; payload: Uint8Array }
export interface SpendArgsWire { verifierVersion: number; proof: EncodedProof; root: number[]; nf: number[]; outA: number[]; outB: number[]; provBind: number[]; wmask: number }
export function spendArgs(p: { proof: EncodedProof; root: Fe; nf: Fe; outA: Fe; outB: Fe; provBind: Fe; wmask?: number; verifierVersion?: number }): SpendArgsWire {
  return { verifierVersion: p.verifierVersion ?? VERIFIER_VERSION, proof: p.proof, root: b32(p.root), nf: b32(p.nf), outA: b32(p.outA), outB: b32(p.outB), provBind: b32(p.provBind), wmask: p.wmask ?? 0 };
}

/** A handle on one protocol deployment (program id + config + tree) and a relayer. */
export class Deployment {
  readonly program: AnchorProgram<SealedAssets>;
  readonly pda: ReturnType<typeof pdas>;
  domain: Fe = 0n;
  treasury: PublicKey = PublicKey.default;
  private recordDisc: Buffer;
  constructor(readonly connection: Connection, readonly relayer: Relayer, programId: PublicKey = PROGRAM_ID) {
    const provider = new AnchorProvider(connection, READ_ONLY_WALLET, { commitment: "confirmed" });
    this.program = new Program<SealedAssets>({ ...IDL, address: programId.toBase58() }, provider);
    this.pda = pdas(programId);
    this.recordDisc = Buffer.from(IDL.accounts.find((a: any) => a.name === "DataRecord").discriminator);
  }
  get programId() { return this.program.programId; }
  /** True once load() has read and checked the on-chain config. */
  get loaded() { return this.domain !== 0n; }
  /** Proofs and encrypted records are bound to the deployment domain: building them before load() fails later as InvalidProof. */
  requireLoaded(): void {
    if (!this.loaded) throw new SealedError("NotLoaded", "Call `await deployment.load()` (or use connectNode) before syncing, minting or proving.");
  }

  async load(): Promise<this> {
    const c = await this.program.account.config.fetch(this.pda.config());
    this.domain = fromBe(Uint8Array.from(c.domain)); this.treasury = c.treasury;
    // Do not trust the RPC's domain: recompute it from the program id and chain tag. A mismatch means a
    // wrong/forked deployment, and proofs built for it would be replayable elsewhere or useless here.
    const expect = deploymentDomain(this.program.programId, BigInt(c.chainTag.toString()));
    if (expect !== this.domain) throw new SealedError("DomainMismatch", "On-chain deployment domain does not match H(program id, chain tag).");
    return this;
  }
  async config() { return this.program.account.config.fetch(this.pda.config()); }
  /** Address → meaning of "already exists" (bounded). Registered when the SDK derives protocol PDAs. */
  private hints = new Map<string, { code: string; detail?: string }>();
  hint(address: PublicKey, code: string, detail?: string) {
    this.hints.set(address.toBase58(), { code, detail });
    if (this.hints.size > 4096) this.hints.delete(this.hints.keys().next().value!);
    return address;
  }
  async send(ixs: TransactionInstruction[], signers: TxSigner[] = [], cu?: number): Promise<SendStats> {
    try { return await this.relayer.send(ixs, signers, { cu }); }
    catch (e) { throw e instanceof SealedError ? withHint(e, this.hints) : e; }
  }

  // ------------------------------------------------------------- records
  /** Upload an encrypted payload to a fresh random-address record (relayer pays rent). */
  async createRecord(kind: number, payload: Uint8Array): Promise<{ record: PublicKey; stats: SendStats }> {
    const kp = Keypair.generate();
    const ix = await this.program.methods.createRecord(kind, Buffer.from(payload))
      .accountsPartial({ record: kp.publicKey, payer: this.relayer.publicKey }).instruction();
    const stats = await this.send([ix], [kp], 60_000);
    return { record: kp.publicKey, stats };
  }
  private decodeRecord(address: PublicKey, data: Buffer | Uint8Array): RecordInfo {
    const d = this.program.coder.accounts.decode("dataRecord", Buffer.from(data));
    return { address, kind: d.kind, status: d.status, uploader: d.uploader, payloadHash: Uint8Array.from(d.payloadHash), cm: fromBe(Uint8Array.from(d.cm)),
      leafIndex: d.leafIndex.toString() === "18446744073709551615" ? -1 : Number(d.leafIndex), slot: Number(d.createdSlot), payload: Uint8Array.from(d.payload) };
  }
  private isRecord(owner: PublicKey, data: Uint8Array) { return owner.equals(this.programId) && data.length >= 8 && this.recordDisc.equals(Buffer.from(data.subarray(0, 8))); }
  /** Every record account (one getProgramAccounts call). Prefer syncTree(), which is incremental after the first call. */
  async fetchRecords(): Promise<RecordInfo[]> {
    const accs = await this.connection.getProgramAccounts(this.programId, { commitment: "confirmed", filters: [{ memcmp: { offset: 0, bytes: (await import("bs58")).default.encode(this.recordDisc) } }] });
    return accs.map(({ pubkey, account }) => this.decodeRecord(pubkey, account.data));
  }
  async fetchRecord(address: PublicKey): Promise<RecordInfo> {
    const info = await this.connection.getAccountInfo(address, "confirmed");
    if (!info || !this.isRecord(info.owner, info.data)) throw new SealedError("RecordState", `${address.toBase58()} is not a record of this deployment`);
    return this.decodeRecord(address, info.data);
  }

  // ------------------------------------------------------------- tree + incremental record index
  async onchainTree() {
    const t = await this.program.account.noteTree.fetch(this.pda.tree());
    const roots = t.roots.map((r: number[]) => fromBe(Uint8Array.from(r)));
    return { nextIndex: Number(t.nextIndex), current: roots[Number(t.rootIndex)], roots };
  }

  /**
   * The SDK's view of every record and the note tree, kept up to date incrementally. Every record change
   * (create, bind, commit, void) happens in a transaction of this program, so after one full scan a sync
   * reads only the program's new transactions since `cursor` and re-fetches the accounts they touched.
   * The result is always checked against the on-chain root; any doubt falls back to a full scan.
   * Everything here is public chain data: it can be persisted unencrypted (exportIndex / importIndex).
   */
  private index = new Map<string, RecordInfo>();
  private notRecords = new Set<string>();
  private cursor: string | undefined;
  private localTree = new LocalTree();
  private primed = false;
  /** "auto": incremental after the first scan. "full": always rescan everything (the old behaviour). */
  syncMode: "auto" | "full" = "auto";
  /** Above this many new program transactions a full rescan is cheaper than replaying them. */
  incrementalLimit = 2_000;
  /** How the last syncTree() ran: for logs, benchmarks and UI ("catching up 140 transactions"). */
  lastSync: { mode: "full" | "incremental"; txs: number; fetched: number; records: number; ms: number } | undefined;

  private async newestSignature(): Promise<string | undefined> {
    return (await this.connection.getSignaturesForAddress(this.programId, { limit: 1 }, "confirmed"))[0]?.signature;
  }
  private async fullScan(): Promise<number> {
    const head = await this.newestSignature(); // taken first: anything after it is replayed next time (idempotent)
    const recs = await this.fetchRecords();
    this.index = new Map(recs.map((r) => [r.address.toBase58(), r]));
    const tree = new LocalTree();
    for (const r of recs) if (r.status === RECORD_STATUS.COMMITTED && r.leafIndex >= 0) tree.insertAt(r.leafIndex, r.cm);
    this.localTree = tree; this.cursor = head; this.primed = true;
    return recs.length;
  }
  /** Replay the program's transactions since the cursor. Returns null when a full rescan is the better move. */
  private async catchUp(): Promise<{ txs: number; fetched: number } | null> {
    const sigs: string[] = [];
    let before: string | undefined;
    for (;;) {
      const page = await this.connection.getSignaturesForAddress(this.programId, { until: this.cursor, before, limit: 1000 }, "confirmed");
      sigs.push(...page.filter((x) => x.err === null).map((x) => x.signature));
      if (sigs.length > this.incrementalLimit) return null;
      if (page.length < 1000) break;
      before = page[page.length - 1].signature;
    }
    if (sigs.length === 0) return { txs: 0, fetched: 0 };
    const touched = new Set<string>();
    for (let i = 0; i < sigs.length; i += 50) {
      const txs = await this.connection.getTransactions(sigs.slice(i, i + 50), { commitment: "confirmed", maxSupportedTransactionVersion: 0 });
      for (const tx of txs) {
        if (!tx) return null; // the RPC no longer has this transaction: we cannot prove we saw everything
        const m: any = tx.transaction.message;
        const keys: PublicKey[] = [...(m.staticAccountKeys ?? m.accountKeys), ...(tx.meta?.loadedAddresses?.writable ?? []), ...(tx.meta?.loadedAddresses?.readonly ?? [])];
        for (const k of keys) {
          const a = k.toBase58(); const known = this.index.get(a);
          if (this.notRecords.has(a) || (known && (known.status === RECORD_STATUS.COMMITTED || known.status === RECORD_STATUS.VOID))) continue;
          touched.add(a);
        }
      }
    }
    const addrs = [...touched];
    for (let i = 0; i < addrs.length; i += 100) {
      const slice = addrs.slice(i, i + 100);
      const infos = await this.connection.getMultipleAccountsInfo(slice.map((a) => new PublicKey(a)), "confirmed");
      infos.forEach((info, j) => {
        const a = slice[j];
        if (!info) { this.index.delete(a); return; }
        if (!this.isRecord(info.owner, info.data)) { if (this.notRecords.size > 50_000) this.notRecords.clear(); this.notRecords.add(a); return; }
        const r = this.decodeRecord(new PublicKey(a), info.data);
        this.index.set(a, r);
        if (r.status === RECORD_STATUS.COMMITTED && r.leafIndex >= 0) this.localTree.insertAt(r.leafIndex, r.cm);
      });
    }
    this.cursor = sigs[0];
    return { txs: sigs.length, fetched: addrs.length };
  }

  /** Bring the record index and tree up to date and check them against the on-chain root. */
  async syncTree(records?: RecordInfo[]): Promise<{ tree: LocalTree; records: RecordInfo[] }> {
    // One at a time: the index is shared, and parallel syncs repeat each other's RPC calls. A call made during a run waits
    // for the next one (never the current one, which may predate the caller's transaction); callers waiting share it.
    if (records) { await this.syncRun?.catch(() => {}); return this.syncOnce(records); }
    if (this.syncNext) return this.syncNext;
    if (!this.syncRun) { const run = this.syncOnce(); this.syncRun = run; return run.finally(() => { if (this.syncRun === run) this.syncRun = null; }); }
    const next: Promise<{ tree: LocalTree; records: RecordInfo[] }> = this.syncRun.catch(() => {}).then(() => {
      this.syncNext = null; const run = this.syncOnce(); this.syncRun = run; return run.finally(() => { if (this.syncRun === run) this.syncRun = null; });
    });
    this.syncNext = next; return next;
  }
  private syncRun: Promise<{ tree: LocalTree; records: RecordInfo[] }> | null = null;
  private syncNext: Promise<{ tree: LocalTree; records: RecordInfo[] }> | null = null;
  private async syncOnce(records?: RecordInfo[]): Promise<{ tree: LocalTree; records: RecordInfo[] }> {
    if (records) { this.index = new Map(records.map((r) => [r.address.toBase58(), r])); this.primed = false; }
    const t0 = performance.now();
    let txs = 0, fetched = 0, mode: "full" | "incremental" = "incremental";
    for (let attempt = 0; attempt < 5; attempt++) {
      let step: { txs: number; fetched: number } | null = null;
      if (this.primed && this.syncMode === "auto" && attempt < 3) {
        try { step = await this.catchUp(); } catch (e) { if (e instanceof SealedError) throw e; step = null; } // leaf conflict or RPC gap -> full
      }
      if (step) { txs += step.txs; fetched += step.fetched; }
      else { mode = "full"; fetched += await this.fullScan(); }
      const on = await this.onchainTree();
      const t = this.localTree;
      if (t.size === on.nextIndex && t.contiguous() && t.root() === on.current) {
        this.lastSync = { mode, txs, fetched, records: this.index.size, ms: performance.now() - t0 };
        return { tree: t, records: [...this.index.values()] };
      }
      // A commit landed between our reads (or the replay missed one): wait, then catch up again; full after 3 tries.
      await new Promise((r) => setTimeout(r, 400));
    }
    throw new SealedError("TreeSync", "Local tree does not match the on-chain root (missing records or concurrent inserts).");
  }
  /** Public chain data only (records, tree leaves, cursor): safe to store unencrypted to make the next load incremental. */
  exportIndex(): string {
    const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
    return JSON.stringify({ v: 1, programId: this.programId.toBase58(), domain: this.domain.toString(), cursor: this.cursor ?? null,
      records: [...this.index.values()].map((r) => [r.address.toBase58(), r.kind, r.status, r.uploader.toBase58(), b64(r.payloadHash), r.cm.toString(), r.leafIndex, r.slot, b64(r.payload)]) });
  }
  /** Load a saved index; the next syncTree() replays only what happened since. Mismatched or bad input is ignored. */
  importIndex(json: string): boolean {
    try {
      const x = JSON.parse(json);
      if (x.v !== 1 || x.programId !== this.programId.toBase58() || (this.loaded && x.domain !== this.domain.toString()) || !x.cursor) return false;
      const ub = (s: string) => Uint8Array.from(Buffer.from(s, "base64"));
      const recs: RecordInfo[] = x.records.map((a: any[]) => ({ address: new PublicKey(a[0]), kind: a[1], status: a[2], uploader: new PublicKey(a[3]), payloadHash: ub(a[4]), cm: BigInt(a[5]), leafIndex: a[6], slot: a[7], payload: ub(a[8]) }));
      const tree = new LocalTree();
      for (const r of recs) if (r.status === RECORD_STATUS.COMMITTED && r.leafIndex >= 0) tree.insertAt(r.leafIndex, r.cm);
      this.index = new Map(recs.map((r) => [r.address.toBase58(), r])); this.localTree = tree; this.cursor = x.cursor; this.primed = true;
      return true;
    } catch { return false; }
  }
  async nullifierSpent(nfs: Fe[]): Promise<boolean[]> {
    const out: boolean[] = [];
    for (let i = 0; i < nfs.length; i += 100) {
      const infos = await this.connection.getMultipleAccountsInfo(nfs.slice(i, i + 100).map((n) => this.pda.nullifier(n)), "confirmed");
      out.push(...infos.map((x) => x !== null));
    }
    return out;
  }
  sys() { return SystemProgram.programId; }
}
