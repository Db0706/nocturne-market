// Provider-sealed session inputs and bids. Layouts are fixed; see docs/ENCRYPTION.md.
import { PublicKey } from "@solana/web3.js";
import { sha256 } from "@noble/hashes/sha256";
import { Fe, toBe32, fromBe, concat } from "./field.ts";
import { seal, open, X25519Keypair, x25519Keypair } from "./box.ts";
import { INPUT_INFO, BID_INFO, NoteOpening } from "./payload.ts";

export interface SessionInput {
  partialA: Fe; opening: Omit<NoteOpening, "div" | "blind">; pbBlind: Fe;
  /** One-time X25519 key for the result delta; derived from the owner seed + refund cm (recoverable). */
  resultPub: Uint8Array; move: Uint8Array;
}
const u16 = (v: number) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; };
const u32 = (v: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; };
const u64 = (v: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, v, true); return b; };

export function encodeSessionInput(x: SessionInput): Uint8Array {
  const o = x.opening;
  return concat(toBe32(x.partialA), o.collection.toBytes(), toBe32(o.coll), toBe32(o.asset), new Uint8Array([o.wmask, o.dmask]), u32(o.polVer), u32(o.schema), u32(o.version),
    ...o.fields.map(u64), toBe32(o.osalt), toBe32(o.ruleCommit), toBe32(x.pbBlind), x.resultPub, u16(o.ruleBlob.length), o.ruleBlob, u16(x.move.length), x.move);
}
export function decodeSessionInput(b: Uint8Array): SessionInput {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength); const f = (o: number) => fromBe(b.subarray(o, o + 32));
  const blobLen = d.getUint16(318, true); const mo = 320 + blobLen; const moveLen = d.getUint16(mo, true);
  return {
    partialA: f(0), pbBlind: f(254), resultPub: b.slice(286, 318), move: b.slice(mo + 2, mo + 2 + moveLen),
    opening: { collection: new PublicKey(b.subarray(32, 64)), coll: f(64), asset: f(96), wmask: b[128], dmask: b[129], polVer: d.getUint32(130, true), schema: d.getUint32(134, true),
      version: d.getUint32(138, true), fields: [0, 1, 2, 3, 4, 5].map((i) => d.getBigUint64(142 + 8 * i, true)), osalt: f(190), ruleCommit: f(222), ruleBlob: b.slice(320, 320 + blobLen) },
  };
}
export const sealSessionInput = (providerPub: Uint8Array, session: PublicKey, x: SessionInput) => seal(providerPub, encodeSessionInput(x), INPUT_INFO, session.toBytes()).box;
export function openSessionInput(provider: X25519Keypair, session: PublicKey, box: Uint8Array): SessionInput | null {
  const pt = open(provider, box, INPUT_INFO, session.toBytes()); return pt ? decodeSessionInput(pt) : null;
}

export interface SealedBid { amount: bigint; ownerPk: Fe; div: Fe; blind: Fe; viewPub: Uint8Array }
export const sealBid = (providerPub: Uint8Array, session: PublicKey, b: SealedBid) =>
  seal(providerPub, concat(u64(b.amount), toBe32(b.ownerPk), toBe32(b.div), toBe32(b.blind), b.viewPub), BID_INFO, session.toBytes()).box;
export function openBid(provider: X25519Keypair, session: PublicKey, box: Uint8Array): SealedBid | null {
  const pt = open(provider, box, BID_INFO, session.toBytes());
  if (!pt || pt.length !== 136) return null;
  return { amount: new DataView(pt.buffer, pt.byteOffset).getBigUint64(0, true), ownerPk: fromBe(pt.subarray(8, 40)), div: fromBe(pt.subarray(40, 72)), blind: fromBe(pt.subarray(72, 104)), viewPub: pt.slice(104, 136) };
}
/** Deterministic one-time result key for a session seat (recoverable from the seed on restore). */
export function resultKey(seed: Uint8Array, refundCm: Fe): X25519Keypair {
  return x25519Keypair(sha256(concat(new TextEncoder().encode("NSA/result-key/v1"), seed, toBe32(refundCm))));
}
