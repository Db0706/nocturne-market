// Arcium sealed-bid auctions: the record layouts, the keys a bidder and a seller derive, and opening the listed card
// once the cluster has delivered its vault key to the winner.
//
// Nobody outside Arcium MPC sees a bid amount or the card's private opening:
// * a bid record carries the amount encrypted to the cluster (Enc<Shared, u64>) and a public claimHash;
// * the seller seals the seat input to a one-time "vault" X25519 key K and gives K to the cluster (Enc<Shared>);
// * after the auction the cluster reveals only (winner, price) and re-encrypts K to the winning bid's key;
// * the winner opens the seat with K and proves (claimwin circuit) that the winning claimHash is theirs.
//
// The Rescue cipher Arcium uses lives in a separate package (Arcium's client is GPL-3.0); this module only needs an
// `ArciumCipher`, so the core SDK carries no Arcium code.
import { Connection, PublicKey } from "@solana/web3.js";
import { sha256 } from "@noble/hashes/sha256";
import { randomBytes } from "@noble/hashes/utils";
import { Fe, toBe32, fromBe, concat, h2f } from "./field.ts";
import { X25519Keypair, x25519Keypair } from "./box.ts";
import * as H from "./hash.ts";
import * as C from "./ctx.ts";
import { openSessionInput, SessionInput } from "./session-io.ts";
import { claimHash } from "./proven-auction.ts";
import type { SellerSeat } from "./proven-auction.ts";
import type { Deployment } from "./deployment.ts";
import { SealedError } from "./errors.ts";

/** Encrypts to / decrypts from the Arcium cluster (MXE) with our X25519 secret. Values are < 2^128; ciphertexts are 32 bytes. */
export interface ArciumCipher {
  encrypt(secret: Uint8Array, values: bigint[], nonce: Uint8Array): Uint8Array[];
  decrypt(secret: Uint8Array, ciphertexts: Uint8Array[], nonce: Uint8Array): bigint[];
}

const te = new TextEncoder();
export const BID_MAGIC = te.encode("NSB3");
export const BID_LEN = 4 + 32 + 16 + 32 + 32;
export const VAULT_MAGIC = te.encode("NSV1");
export const VAULT_HEADER = 4 + 32 + 16 + 32 + 32;

export interface BidHeader { pub: Uint8Array; nonce: Uint8Array; ct: Uint8Array; claimHash: Fe }
export function encodeBid(b: BidHeader): Uint8Array { return concat(BID_MAGIC, b.pub, b.nonce, b.ct, toBe32(b.claimHash)); }
export function decodeBid(p: Uint8Array): BidHeader | null {
  if (p.length !== BID_LEN || !equal(p.subarray(0, 4), BID_MAGIC)) return null;
  return { pub: p.slice(4, 36), nonce: p.slice(36, 52), ct: p.slice(52, 84), claimHash: fromBe(p.subarray(84, 116)) };
}
export interface VaultHeader { pub: Uint8Array; nonce: Uint8Array; ct: [Uint8Array, Uint8Array] }
export function encodeVault(v: VaultHeader): Uint8Array { return concat(VAULT_MAGIC, v.pub, v.nonce, v.ct[0], v.ct[1]); }
export function decodeVault(p: Uint8Array): VaultHeader | null {
  if (p.length < VAULT_HEADER || !equal(p.subarray(0, 4), VAULT_MAGIC)) return null;
  return { pub: p.slice(4, 36), nonce: p.slice(36, 52), ct: [p.slice(52, 84), p.slice(84, 116)] };
}

/** The bidder's one-time key for this auction (encrypts the amount; the cluster delivers the card key to it). Recoverable from the seed. */
export const bidKey = (seed: Uint8Array, session: PublicKey): X25519Keypair => x25519Keypair(sha256(concat(te.encode("NSA/arcium-bid-key/v1"), seed, session.toBytes())));
/** The secret behind the bid's public claimHash. Recoverable from the seed. */
export const claimSecret = (seed: Uint8Array, session: PublicKey): Fe => h2f(te.encode("NSA/arcium-claim/v1"), seed, session.toBytes());
/** The seller's key for handing the vault key to the cluster. */
export const vaultSenderKey = (seed: Uint8Array, session: PublicKey): X25519Keypair => x25519Keypair(sha256(concat(te.encode("NSA/arcium-vault-sender/v1"), seed, session.toBytes())));

/** 32-byte key <-> two little-endian u128 halves (the circuit's layout). */
export function split(k: Uint8Array): [bigint, bigint] { return [le(k.subarray(0, 16)), le(k.subarray(16, 32))]; }
export function join(lo: bigint, hi: bigint): Uint8Array { return concat(toLe(lo), toLe(hi)); }

/** The bid record payload: amount encrypted to the cluster, plus the claimHash. */
export function sealArciumBid(cipher: ArciumCipher, seed: Uint8Array, session: PublicKey, amount: bigint): Uint8Array {
  const k = bidKey(seed, session); const nonce = randomBytes(16);
  const [ct] = cipher.encrypt(k.secretKey, [amount], nonce);
  return encodeBid({ pub: k.publicKey, nonce, ct, claimHash: claimHash(claimSecret(seed, session)) });
}

/** The add-on's public auction state for a session (raw account read: no add-on code needed). Null until opened. */
export interface ArciumAuctionState { stage: number; pending: boolean; folded: number; winIndex: number; price: bigint; published: boolean; delivered: boolean; deliveryNonce: Uint8Array; deliveryCt: [Uint8Array, Uint8Array] }
export const arciumAuctionPda = (addon: PublicKey, session: PublicKey) => PublicKey.findProgramAddressSync([te.encode("auction"), session.toBytes()], addon)[0];
export async function readArciumAuction(conn: Connection, addon: PublicKey, session: PublicKey): Promise<ArciumAuctionState | null> {
  const a = await conn.getAccountInfo(arciumAuctionPda(addon, session), "confirmed");
  if (!a || a.data.length < 389) return null;
  const b = Uint8Array.from(a.data); const v = new DataView(b.buffer);
  // Layout (Anchor, after the 8-byte discriminator): encrypted_state 96, state_nonce 16, session 32, bump, stage, pending,
  // pending_offset 8, pending_since 8, reserve 8, folded u32, win_index u32, price u64, published, vault_pub 32,
  // vault_nonce 16, vault_ct 64, delivered, delivery_nonce 16, delivery_ct 64.
  return { stage: b[153], pending: b[154] === 1, folded: v.getUint32(179, true), winIndex: v.getUint32(183, true), price: v.getBigUint64(187, true),
    published: b[195] === 1, delivered: b[308] === 1, deliveryNonce: b.slice(309, 325), deliveryCt: [b.slice(325, 357), b.slice(357, 389)] };
}
/** True when the winning bid of a decided session is this seed's (its claim hash matches). */
export function isMyWinningBid(bidPayload: Uint8Array, seed: Uint8Array, session: PublicKey): boolean {
  const h = decodeBid(bidPayload); return !!h && h.claimHash === claimHash(claimSecret(seed, session));
}

/** A fresh vault key for a listing, and the header that hands it to the cluster. The seat input is sealed to `vault.publicKey`. */
export function newVault(cipher: ArciumCipher, seed: Uint8Array, session: PublicKey) {
  const k = randomBytes(32); const vault = x25519Keypair(k);
  const sender = vaultSenderKey(seed, session); const nonce = randomBytes(16);
  const [c0, c1] = cipher.encrypt(sender.secretKey, split(k), nonce);
  return { key: k, vault, header: encodeVault({ pub: sender.publicKey, nonce, ct: [c0, c1] }) };
}

/** The winner's copy of the vault key, delivered by the cluster (nonce + two ciphertexts, from the add-on's auction account). */
export function openDelivery(cipher: ArciumCipher, seed: Uint8Array, session: PublicKey, nonce: Uint8Array, cts: [Uint8Array, Uint8Array]): Uint8Array {
  const [lo, hi] = cipher.decrypt(bidKey(seed, session).secretKey, cts, nonce);
  return join(lo, hi);
}

/**
 * Opens the listing's seat with the vault key and checks it against what the seller bound on chain (provider binding
 * and refund note). A seller who sealed a wrong opening fails here; the auction then ends in refunds.
 */
export async function openSeat(d: Deployment, session: PublicKey, vaultKey: Uint8Array): Promise<{ input: SessionInput; seat: SellerSeat }> {
  const s: any = await d.program.account.session.fetch(session);
  const st = s.seats[0];
  const inputRec = await d.fetchRecord(st.inputRecord); const refundRec = await d.fetchRecord(st.refundRecord);
  if (!decodeVault(inputRec.payload)) throw new SealedError("ProviderInput", "listing has no vault header");
  const input = openSessionInput(x25519Keypair(vaultKey), session, inputRec.payload.subarray(VAULT_HEADER));
  if (!input) throw new SealedError("ProviderInput", "the vault key does not open this listing");
  const o = input.opening;
  const state = H.stateHash(o.schema, o.version, H.ownerCommit(o.fields, o.osalt), o.ruleCommit);
  const ctx = C.ctxJoin(d.domain, true, session, 0, st.payout, inputRec.payloadHash, refundRec.payloadHash, Uint8Array.from(s.termsHash));
  const provBind = fromBe(Uint8Array.from(st.provBind));
  if (H.provBind(ctx, input.partialA, state, o.asset, o.coll, input.pbBlind) !== provBind) throw new SealedError("ProviderInput", "listing opening does not match its on-chain binding");
  if (H.noteCommit(input.partialA, state) !== fromBe(Uint8Array.from(st.refundCm))) throw new SealedError("ProviderInput", "listing refund note mismatch");
  const policy = H.policyHash(o.coll, o.wmask, o.dmask, o.polVer);
  return { input, seat: { ctx, partialA: input.partialA, state, asset: o.asset, coll: o.coll, pbBlind: input.pbBlind, provBind, policy } };
}

function equal(a: Uint8Array, b: Uint8Array) { return a.length === b.length && a.every((x, i) => x === b[i]); }
function le(b: Uint8Array): bigint { let v = 0n; for (let i = b.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[i]); return v; }
function toLe(v: bigint): Uint8Array { const o = new Uint8Array(16); for (let i = 0; i < 16; i++) { o[i] = Number(v & 0xffn); v >>= 8n; } return o; }
