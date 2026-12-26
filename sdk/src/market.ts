// MarketClient: sealed-bid auctions of sealed Metaplex Core cards on a node running market mode.
// What is public: the card (which asset is listed), the seller's wallet (it sealed and listed), reserve, deadlines,
// bid deposits, the winning price. What is not: bid amounts (sealed to the provider), and, when bids are paid from
// the shielded pool, who bid. The provider (a test executor on dev nodes) decrypts every bid to pick the winner.
import { PublicKey } from "@solana/web3.js";
import type { Deployment } from "./deployment.ts";
import type { GameClient } from "./sessions.ts";
import type { OwnerWallet } from "./wallet.ts";
import type { ShieldedPurse } from "./shielded.ts";
import type { TxSigner } from "./relayer.ts";
import { SealedError } from "./errors.ts";
import { coreAssetId, listingHoldsCore, sealStatus } from "./seal.ts";
import * as Arc from "./arcium-auction.ts";
import type { ArciumCipher } from "./arcium-auction.ts";

/** Node manifest `arcium`: the Arcium add-on the node cranks (present with NSA_ARCIUM_AUCTIONS=1). */
export interface ArciumInfo { addon: string; authority: string; clusterOffset: number; mxeX25519: string; crank: string; marketRule: string | null; licence?: string; error?: string }

export interface MarketInfo { coreCollection: string; wrapCollection: string; schema: number; auctionRule: string; demoCards: boolean; title: string; legacyAuctionRules?: string[]; proven?: boolean;
  /** True when `auctionRule` is decided by Arcium's MPC cluster: bids are encrypted to the cluster (market.useArcium). */
  arcium?: boolean }
export interface MarketListing {
  session: string; coreAsset: string; name: string; uri: string | null; inVault: boolean; state: string; seller: string;
  reserve: string; minDeposit: string; bidDeadline: number; computeDeadline: number; bids: number; price: string | null; sold: boolean;
}
export interface CardMetadata { name: string; image?: string; description?: string; attributes?: { trait_type: string; value: string | number }[] }

/** How long the winner of an Arcium auction has to claim, after bidding closes. Unclaimed: the sale is cancelled, the
 *  card returns to the seller and the winner's deposit is refunded (losers are refunded at the decision). */
export const ARCIUM_CLAIM_SECONDS = 24 * 3600;
const EXECUTOR_SETTLE_SECONDS = 600;

export class MarketClient {
  readonly wrap: PublicKey; readonly rule: PublicKey; readonly coreCollection: PublicKey;
  private cipher: ArciumCipher | null = null;
  constructor(readonly url: string, readonly info: MarketInfo, readonly d: Deployment, readonly games: GameClient, readonly providerPub: Uint8Array, private headers: Record<string, string> = {}, readonly provenKey?: [bigint, bigint], readonly arcium?: ArciumInfo) {
    this.wrap = new PublicKey(info.wrapCollection); this.rule = new PublicKey(info.auctionRule); this.coreCollection = new PublicKey(info.coreCollection);
  }
  /** Arcium market: listings and bids need the cluster cipher (GPL-3.0 code, so it is injected, not bundled here). */
  get needsArcium() { return !!this.info.arcium; }
  /** The cluster's x25519 key (hex in the manifest), for building the cipher. */
  get arciumMxeKey(): Uint8Array | null { return this.arcium?.mxeX25519 ? Uint8Array.from(this.arcium.mxeX25519.match(/../g)!.map((h) => parseInt(h, 16))) : null; }
  useArcium(cipher: ArciumCipher) { this.cipher = cipher; return this; }
  private arc(): ArciumCipher {
    if (!this.cipher) throw new SealedError("InvalidActionInput", "this market's auctions are decided by Arcium: call market.useArcium(cipher) first");
    return this.cipher;
  }
  /** Arcium auctions: the add-on's public state (opened, bids folded, decided, key delivered). Null for other auctions. */
  async arciumState(session: PublicKey) { return this.arcium ? Arc.readArciumAuction(this.d.connection, new PublicKey(this.arcium.addon), session) : null; }
  /**
   * Arcium auction, after the decision: is the winning bid this wallet's, and can it be claimed yet (key delivered)?
   * Reads the winning bid's claim hash; nothing is revealed about other bids.
   */
  async arciumWin(wallet: OwnerWallet, session: PublicKey): Promise<{ mine: boolean; ready: boolean; claimed: boolean }> {
    const s: any = await this.d.program.account.session.fetch(session);
    if (s.winBid === 0xffffffff) return { mine: false, ready: false, claimed: false };
    const b: any = await this.d.program.account.bid.fetch(this.d.pda.bid(session, s.winBid));
    const rec = await this.d.fetchRecord(b.record);
    if (!Arc.isMyWinningBid(rec.payload, wallet.keys.seed, session)) return { mine: false, ready: false, claimed: false };
    const a = await this.arciumState(session);
    return { mine: true, ready: !!a?.delivered, claimed: s.state !== 2 /* past COMPUTE_PENDING: claimed */ };
  }
  /** Arcium auction, winner: open the cluster's delivery, prove the claim and take the card (no wallet signature). */
  async claimArciumWin(wallet: OwnerWallet, session: PublicKey) {
    const a = await this.arciumState(session);
    if (!a?.delivered) throw new SealedError("SessionState", "the cluster has not delivered the card's key yet");
    const key = Arc.openDelivery(this.arc(), wallet.keys.seed, session, a.deliveryNonce, a.deliveryCt);
    return wallet.claimArciumWin(session, key);
  }
  private isArcium(provider: PublicKey) { return !!this.arcium && provider.toBase58() === this.arcium.authority; }
  /** An Arcium market encrypts to the cluster. If the chain says someone else decides, nobody could open it: stop before it is created. */
  private async requireArcium(what: "rule" | "session", address: PublicKey) {
    if (!this.info.arcium) return;
    const a: any = await this.d.program.account[what].fetch(address);
    if (!this.isArcium(a.provider)) throw new SealedError("ProviderInput", "this auction would not be decided by Arcium, so your encrypted data could not be opened. Nothing was sent.");
  }
  private async get<T>(path: string): Promise<T> {
    const r = await fetch(`${this.url}${path}`, { headers: this.headers });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new SealedError((b as any).code ?? "RelayerUnavailable", (b as any).detail ?? `${path} answered ${r.status}`);
    return b as T;
  }

  /** Every listing on this market, newest bid deadline first (indexed by the node; verify with verifyListing). */
  async listings(): Promise<MarketListing[]> { return (await this.get<{ listings: MarketListing[] }>("/market/listings")).listings; }
  /** A card's public facts: Core name/uri, whether this market accepts it, and its seal status. */
  card(coreAsset: PublicKey | string) { return this.get<any>(`/market/card?asset=${coreAsset.toString()}`); }
  /** The card's off-chain metadata (name, image, attributes) from its Core uri. */
  async metadata(uri: string): Promise<CardMetadata | null> { try { const r = await fetch(uri); return r.ok ? await r.json() : null; } catch { return null; } }
  /** DEMO collections only: the node mints a test card to `owner` (rate-limited on public nodes). */
  async mintDemo(owner: PublicKey): Promise<{ coreAsset: string }> {
    const r = await fetch(`${this.url}/market/mint`, { method: "POST", headers: { ...this.headers, "content-type": "application/json" }, body: JSON.stringify({ owner: owner.toBase58() }) });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new SealedError(b.code ?? (r.status === 429 ? "RateLimited" : "RelayerUnavailable"), b.detail ?? `mint answered ${r.status}`);
    return b;
  }
  /** Checks a listing on chain, not trusting the node: the session uses this market's rule, its revealed asset is this card, and the card is in the vault. */
  async verifyListing(session: PublicKey, coreAsset: PublicKey) {
    const s: any = await this.d.program.account.session.fetch(session);
    if (this.info.arcium && !this.isArcium(s.provider)) return { ok: false as const, reason: "this auction is not decided by Arcium" };
    if (!s.rule.equals(this.rule)) return { ok: false as const, reason: "not this market's auction rule" };
    if (!(await listingHoldsCore(this.d, session, coreAsset))) return { ok: false as const, reason: "listing does not prove this card" };
    const st = await sealStatus(this.d, coreAsset);
    if (st.state !== "sealed" || !st.inVault) return { ok: false as const, reason: `card is ${st.state}${st.inVault ? "" : ", not in the vault"}` };
    return { ok: true as const };
  }

  /**
   * Seal a card from the seller's wallet and list it. Two wallet signatures (seal, create auction); the listing
   * proof is relayed. Proceeds go to the seller's shielded purse by default (private), or to `proceedsTo`.
   */
  async sealAndList(wallet: OwnerWallet, purse: ShieldedPurse, signer: TxSigner, coreAsset: PublicKey,
    t: { reserve: bigint; minDeposit: bigint; bidSeconds: number; settleSeconds?: number; proceedsTo?: PublicKey }, onStep?: (step: "seal" | "auction" | "list") => void) {
    await this.requireArcium("rule", this.rule);
    const id = coreAssetId(coreAsset);
    let note = wallet.live().find((n) => n.opening.asset === id && n.opening.collection.equals(this.wrap));
    if (!note) {
      onStep?.("seal");
      await wallet.sealCore(signer, coreAsset, this.wrap, this.providerPub, { schema: this.info.schema });
      for (let i = 0; i < 20 && !note; i++) { await wallet.sync(); note = wallet.live().find((n) => n.opening.asset === id); if (!note) await sleep(1500); }
      if (!note) throw new SealedError("Internal", "sealed note not found after sealing; sync the wallet and list again");
    }
    // An earlier attempt may have landed although its answer was lost: say so before opening another auction for the card.
    if ((await this.d.nullifierSpent([note.nf]))[0]) throw new SealedError("NullifierSpent", "this card is already in an auction (an earlier attempt went through), or it was already unsealed");
    onStep?.("auction");
    const now = await chainNow(this.d);
    const session = await this.games.createAuction(signer, this.rule, { reserve: t.reserve, minDeposit: t.minDeposit, bidDeadline: now + t.bidSeconds, computeDeadline: now + t.bidSeconds + (t.settleSeconds ?? (this.info.arcium ? ARCIUM_CLAIM_SECONDS : EXECUTOR_SETTLE_SECONDS)) });
    onStep?.("list");
    // Arcium: the seat is sealed to a fresh vault key that only the cluster holds (header first in the input record).
    const v = this.info.arcium ? Arc.newVault(this.arc(), wallet.keys.seed, session) : null;
    const r = await wallet.joinSession(note, session, 0, t.proceedsTo ? null : purse, t.proceedsTo ?? null, v ? v.vault.publicKey : this.providerPub, undefined, { revealAsset: true, ...(v ? { inputHeader: v.header } : {}) });
    return { session, payout: r.payout };
  }

  /**
   * Place a sealed bid. Private by default: paid from the shielded purse, so no wallet of the bidder appears.
   * `deposit` (>= amount, >= the listing's min deposit) is public; the amount stays sealed. Losing deposits and
   * over-deposit come back to the purse after settlement (purse.claimPayouts()).
   */
  async bid(wallet: OwnerWallet, funding: ShieldedPurse | TxSigner, session: PublicKey, amount: bigint, deposit: bigint) {
    if (deposit < amount) throw new SealedError("InvalidActionInput", "deposit must cover the bid amount");
    await this.requireArcium("session", session);
    return wallet.submitSealedBid(session, funding as any, amount, deposit, this.providerPub, this.provenKey, this.info.arcium ? this.arc() : undefined);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function chainNow(d: Deployment) {
  return (await d.connection.getBlockTime(await d.connection.getSlot("confirmed"))) ?? Math.floor(Date.now() / 1000);
}
