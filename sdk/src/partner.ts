// Partner-facing layer: the few calls a game needs, with the wiring and the foot-guns taken care of.
//
//   const nx = await connectNode("https://your-node.example");
//   const wallet = nx.newWallet();                      // or await nx.restoreWallet(backup, password)
//   await wallet.sync();
//   await nx.join(wallet, note, session, { funding: purse, move });
//   const end = await nx.waitForSession(session);       // "SETTLED" | "REFUNDABLE" | ...
//
// Everything below is built on the lower-level classes (Deployment, OwnerWallet, GameClient, StudioClient),
// which stay exported for anything this layer does not cover.
import { MarketClient, MarketInfo, ArciumInfo } from "./market.ts";
import type { TxSigner } from "./relayer.ts";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { Deployment } from "./deployment.ts";
import { HttpRelayer, HttpRelayerOptions } from "./http-relayer.ts";
import { GameClient, SessionView } from "./sessions.ts";
import { OwnerWallet, OwnedNote } from "./wallet.ts";
import { ShieldedPurse, ShieldedFunding } from "./shielded.ts";
import { ShieldedKeys } from "./keys.ts";
import { setArtifactDir } from "./proof.ts";
import { SealedError } from "./errors.ts";
import { FIELD_CLASS, WRITER, RULE_KIND } from "./constants.ts";
import type { FieldSpecInput } from "./studio.ts";
import type { GameDef } from "./games.ts";
import type { RuleImpl } from "./rules/types.ts";

// ------------------------------------------------------------------ manifest + connect

/** What a Nocturne node publishes at GET /deployment. */
export interface NodeManifest {
  warning?: string; network: string; rpc: string; programId: string; domain: string; relayer: string; treasury: string; feeBps: number;
  /** provenKey: the executor's BabyJubjub key [x, y] (hex) for proven auctions; checked against each rule's computation_id. */
  provider: { kind: string; signer: string; x25519: string; provenKey?: [string, string] };
  games: Record<string, { title: string; studio: string; collection: string; schema: number; rule: string; auctionRule?: string; ownerLabels: string[]; ownerWriteMask: number; discloseMask: number }>;
  /** Present when the node runs market mode (sealed-bid auctions of sealed Metaplex Core cards). */
  market?: MarketInfo;
  /** Present when the node cranks Arcium auctions (NSA_ARCIUM_AUCTIONS=1). */
  arcium?: ArciumInfo;
}
export interface ConnectOptions extends HttpRelayerOptions {
  /** Override the RPC from the manifest (e.g. your own provider URL). */
  rpc?: string;
  /** Where circuit artifacts load from. Default: NSA_ARTIFACTS if set (Node), else `${nodeUrl}/artifacts`. Files are hash-checked either way. */
  artifacts?: string;
}

const isBrowser = typeof (globalThis as any).window !== "undefined";
export const hexToBytes = (hex: string): Uint8Array => {
  if (!/^(?:[0-9a-f]{2})*$/i.test(hex)) throw new SealedError("InvalidActionInput", "expected an even-length hex string");
  return Uint8Array.from(hex.match(/../g) ?? [], (h) => parseInt(h, 16));
};

/** A connected node: deployment, relayer, game client and the provider key, ready to use. */
export class NocturneNode {
  readonly games: GameClient;
  /** The rule provider's X25519 public key: sealed moves, inputs and bids are encrypted to it. */
  readonly providerPub: Uint8Array;
  constructor(readonly url: string, readonly manifest: NodeManifest, readonly d: Deployment, private headers: Record<string, string> = {}) {
    this.games = new GameClient(d);
    this.providerPub = hexToBytes(manifest.provider.x25519);
    this.provenKey = manifest.provider.provenKey ? [BigInt("0x" + manifest.provider.provenKey[0]), BigInt("0x" + manifest.provider.provenKey[1])] : undefined;
  }
  /** Executor key for proven auctions (bids are encrypted to it; the SDK checks it against the auction's rule). */
  readonly provenKey?: [bigint, bigint];
  /** True on anything but a value-bearing deployment: the provider is a test executor and keys are dev keys. */
  get isDevelopment() { return /DEVELOPMENT|test/i.test(`${this.manifest.warning ?? ""} ${this.manifest.provider.kind}`); }

  /** A game's on-chain addresses, by the key in your GameDef. */
  game(key: string) {
    const g = this.manifest.games[key];
    if (!g) throw new SealedError("UnknownGame", `node has no game "${key}" (has: ${Object.keys(this.manifest.games).join(", ") || "none"})`);
    return { ...g, collection: new PublicKey(g.collection), rule: new PublicKey(g.rule), auctionRule: g.auctionRule ? new PublicKey(g.auctionRule) : undefined };
  }

  /** The node's card market. Throws when the node does not run market mode. */
  market(): MarketClient {
    if (!this.manifest.market) throw new SealedError("UnknownGame", "this node does not run a market (no Metaplex Core program, or NSA_MARKET=0)");
    return new MarketClient(this.url, this.manifest.market, this.d, this.games, this.providerPub, this.headers, this.provenKey, this.manifest.arcium?.addon ? this.manifest.arcium : undefined);
  }

  /** A brand-new player wallet. Persist ONLY `wallet.backup(password)`, never the seed. */
  newWallet(): OwnerWallet { return new OwnerWallet(this.d, ShieldedKeys.random()); }
  /** Decrypt a backup and rescan the chain for the player's assets. */
  restoreWallet(backup: string, password: string): Promise<OwnerWallet> { return OwnerWallet.restore(this.d, backup, password); }
  /** The shielded SOL purse for a wallet (same seed), so stakes, bids and payouts never name a public wallet. */
  purse(wallet: OwnerWallet): ShieldedPurse { return new ShieldedPurse(this.d, wallet.keys); }

  /**
   * Join a session with a sealed move. `funding` is a ShieldedPurse (private: no wallet appears) or a public
   * Keypair (visible and linkable to the seat). Payout defaults to a fresh purse inbox or the funding wallet.
   */
  join(wallet: OwnerWallet, note: OwnedNote, session: PublicKey, opts: { seat?: number; funding?: TxSigner | ShieldedFunding | null; payout?: PublicKey | null; move?: Uint8Array } = {}) {
    return wallet.joinSession(note, session, opts.seat ?? 0, opts.funding ?? null, opts.payout ?? null, this.providerPub, opts.move ?? new Uint8Array());
  }
  /** Sealed bid: `amount` is hidden (sealed to the provider), `deposit` (>= amount) is public. */
  bid(wallet: OwnerWallet, auction: PublicKey, funding: Keypair | ShieldedFunding, amount: bigint, deposit: bigint) {
    return wallet.submitSealedBid(auction, funding, amount, deposit, this.providerPub, this.provenKey);
  }
  /** Wait until a session reaches an end state. See waitForSession. */
  waitForSession(session: PublicKey, opts?: WaitOptions) { return waitForSession(this.games, session, opts); }
}

/**
 * Connect to a Nocturne node (devnode or your own deployment server) in one call: reads its manifest, points
 * the prover at its circuit artifacts, connects the relayer and loads + verifies the deployment.
 */
export async function connectNode(nodeUrl: string, opts: ConnectOptions = {}): Promise<NocturneNode> {
  const url = nodeUrl.replace(/\/+$/, "");
  let manifest: NodeManifest;
  try {
    const r = await fetch(`${url}/deployment`, { headers: opts.headers, signal: AbortSignal.timeout(15_000) });
    if (!r.ok) throw new Error(`answered ${r.status}`);
    manifest = await r.json();
  } catch (e: any) { throw new SealedError("RelayerUnavailable", `cannot read the deployment manifest at ${url}/deployment (${String(e?.message ?? e).slice(0, 120)})`); }
  if (!manifest?.programId || !manifest?.provider?.x25519) throw new SealedError("RelayerUnavailable", `${url}/deployment is not a Nocturne manifest`);
  const envDir = (globalThis as any).process?.env?.NSA_ARTIFACTS as string | undefined;
  setArtifactDir(opts.artifacts ?? (isBrowser || !envDir ? `${url}/artifacts` : envDir));
  const rpc = opts.rpc ?? manifest.rpc;
  const conn = new Connection(rpc, { commitment: "confirmed", fetch: patientFetch as any, disableRetryOnRateLimit: true });
  const relayer = await HttpRelayer.connect(conn, url, opts);
  const d = await new Deployment(conn, relayer, new PublicKey(manifest.programId)).load();
  // Solana's public endpoints allow about 40 calls per method in 10 s, and a replay costs one call per transaction: past a
  // few, one full scan is the cheaper way to catch up.
  if (/^https:\/\/api\.(devnet|testnet|mainnet-beta)\.solana\.com/.test(rpc)) d.incrementalLimit = 15;
  if (d.domain.toString() !== manifest.domain) throw new SealedError("DomainMismatch", "the node's manifest and the chain disagree about this deployment");
  return new NocturneNode(url, manifest, d, (opts.headers ?? {}) as Record<string, string>);
}

/** fetch that waits out an RPC's rate limit (HTTP 429), up to about 45 s. Resending is safe: a transaction is the same signed bytes. */
export async function patientFetch(input: any, init?: any): Promise<Response> {
  for (let k = 0; ; k++) {
    const r = await fetch(input, init);
    if (r.status !== 429 || k >= 8) return r;
    const asked = Number(r.headers.get("retry-after")) * 1000;
    await new Promise((ok) => setTimeout(ok, Math.min(asked > 0 ? asked : 1000 * 1.6 ** k, 10_000) + Math.random() * 500));
  }
}

// ------------------------------------------------------------------ waiting on sessions

export type SessionEnd = "SETTLED" | "REFUNDABLE" | "REFUNDED" | "RESULT_VERIFIED";
export interface WaitOptions {
  /** States that end the wait. Default: SETTLED, REFUNDABLE, REFUNDED. */
  until?: string[];
  timeoutMs?: number; intervalMs?: number; signal?: AbortSignal;
  /** Called on every state change (drive your UI from this). */
  onState?: (v: SessionView) => void;
}
/** Poll a session until it reaches one of `until`. Throws SealedError("Timeout") rather than hanging a game loop. */
export async function waitForSession(games: GameClient, session: PublicKey, o: WaitOptions = {}): Promise<SessionView> {
  const until = new Set(o.until ?? ["SETTLED", "REFUNDABLE", "REFUNDED"]);
  const deadline = Date.now() + (o.timeoutMs ?? 120_000); const every = o.intervalMs ?? 1_500;
  let last = "";
  for (;;) {
    if (o.signal?.aborted) throw new SealedError("Timeout", "wait aborted");
    const v = await games.view(session);
    if (v.state !== last) { last = v.state; o.onState?.(v); }
    if (until.has(v.state)) return v;
    if (Date.now() > deadline) throw new SealedError("Timeout", `session still ${v.state} after ${Math.round((o.timeoutMs ?? 120_000) / 1000)} s`);
    await new Promise((r) => setTimeout(r, every));
  }
}

// ------------------------------------------------------------------ defining a game

/** One field of a game asset. Values are u64 bigints. */
export interface FieldDef {
  name: string;
  /** owner: the holder reads it. hidden: only the rule reads it. sealed: nobody until a LOOT result reveals it. */
  visibility: "owner" | "hidden" | "sealed";
  /** Who may change it after mint. Default "none". "owner" applies to owner fields only; "rule" to hidden/sealed ones. */
  writer?: "none" | "owner" | "rule";
  /** The holder may publicly disclose it (owner fields only). */
  disclosable?: boolean;
}
export interface GameSpec {
  key: string; title: string; rule: RuleImpl;
  /** Unique per studio key across every game it serves (the reference games use 1-3). */
  nonce: bigint;
  /** Up to 6 fields the holder can read. */
  owner: FieldDef[];
  /** Up to 6 fields only the rule sees (hidden) or nobody sees until revealed (sealed). */
  hidden: FieldDef[];
  /** May the holder export the asset to a public SPL token? Default false. */
  exportEnabled?: boolean;
}

/**
 * Build a GameDef from named fields: pads to the 12 fixed slots and derives ownerWriteMask / discloseMask from
 * the fields themselves, so the masks can never disagree with the schema. Rejects combinations the program would.
 */
export function defineGame(spec: GameSpec): GameDef {
  const bad = (m: string) => { throw new SealedError("InvalidSchema", `${spec.key}: ${m}`); };
  if (!/^[a-z0-9-]{1,32}$/.test(spec.key)) bad("key must be 1-32 chars of a-z, 0-9 and '-'");
  if (spec.owner.length > 6) bad("at most 6 owner fields");
  if (spec.hidden.length > 6) bad("at most 6 hidden/sealed fields");
  if (spec.nonce <= 0n) bad("nonce must be > 0");
  const names = new Set<string>();
  const W = { none: WRITER.NONE, owner: WRITER.OWNER, rule: WRITER.RULE } as const;
  const slot = (f: FieldDef, side: "owner" | "hidden"): FieldSpecInput => {
    if (!f.name || f.name.length > 16) bad(`field name "${f.name}" must be 1-16 chars`);
    if (names.has(f.name)) bad(`duplicate field name "${f.name}"`); names.add(f.name);
    const writer = f.writer ?? "none";
    if (side === "owner") {
      if (f.visibility !== "owner") bad(`"${f.name}" is in owner[] but has visibility "${f.visibility}"`);
      if (writer === "rule") bad(`"${f.name}": owner fields cannot be rule-written (put it in hidden[])`);
    } else {
      if (f.visibility === "owner") bad(`"${f.name}" is in hidden[] but has visibility "owner"`);
      if (writer === "owner") bad(`"${f.name}": hidden fields cannot be owner-written`);
      if (f.disclosable) bad(`"${f.name}": only owner fields can be disclosable`);
    }
    const cls = f.visibility === "owner" ? FIELD_CLASS.OWNER : f.visibility === "hidden" ? FIELD_CLASS.RULE : FIELD_CLASS.SEALED;
    return { name: f.name, class: cls, size: 8, writer: W[writer], disclosable: !!f.disclosable, revealRuleKind: f.visibility === "sealed" ? RULE_KIND.LOOT : 0 };
  };
  const padOwner: FieldSpecInput = { name: "-", class: FIELD_CLASS.PUBLIC, size: 1, writer: WRITER.NONE, disclosable: false, revealRuleKind: 0 };
  const padRule: FieldSpecInput = { ...padOwner, class: FIELD_CLASS.RULE };
  const owner = spec.owner.map((f) => slot(f, "owner"));
  const hidden = spec.hidden.map((f) => slot(f, "hidden"));
  let ownerWriteMask = 0, discloseMask = 0;
  spec.owner.forEach((f, i) => { if (f.writer === "owner") ownerWriteMask |= 1 << i; if (f.disclosable) discloseMask |= 1 << i; });
  return {
    key: spec.key, title: spec.title, impl: spec.rule, nonce: spec.nonce, exportEnabled: !!spec.exportEnabled, ownerWriteMask, discloseMask,
    ownerLabels: [...spec.owner.map((f) => f.name), ...Array(6 - spec.owner.length).fill("")],
    fields: [...owner, ...Array(6 - owner.length).fill(padOwner), ...hidden, ...Array(6 - hidden.length).fill(padRule)],
  };
}
/** Map named values onto the six slots of one side, in the order the fields were defined (missing = 0). */
export function slots(fields: FieldDef[], values: Record<string, bigint | number>): bigint[] {
  const known = new Set(fields.map((f) => f.name));
  for (const k of Object.keys(values)) if (!known.has(k)) throw new SealedError("InvalidActionInput", `unknown field "${k}"`);
  return [...fields.map((f) => BigInt(values[f.name] ?? 0)), ...Array(6 - fields.length).fill(0n)];
}
