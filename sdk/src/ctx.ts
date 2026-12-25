// Action-context hashes. MUST mirror programs/sealed_assets/src/crypto.rs::Ctx and each instruction.
import { PublicKey } from "@solana/web3.js";
import { sha256 } from "@noble/hashes/sha256";
import { ACTION, CTX_PREFIX } from "./constants.ts";
import { Fe, h2f, toBe32, concat, u64le, i64le } from "./field.ts";

class CtxBuilder {
  private parts: Uint8Array[];
  constructor(domain: Fe, kind: number) { this.parts = [CTX_PREFIX, toBe32(domain), new Uint8Array([kind])]; }
  key(k: PublicKey) { this.parts.push(k.toBytes()); return this; }
  b32(b: Uint8Array) { if (b.length !== 32) throw new Error("b32"); this.parts.push(b); return this; }
  u64(v: bigint | number) { this.parts.push(u64le(v)); return this; }
  i64(v: bigint | number) { this.parts.push(i64le(v)); return this; }
  u8(v: number) { this.parts.push(new Uint8Array([v])); return this; }
  finish(): Fe { return h2f(concat(...this.parts)); }
}
export const payloadHash = (payload: Uint8Array) => sha256(payload);

export const ctxTransfer = (domain: Fe, recA: Uint8Array) => new CtxBuilder(domain, ACTION.TRANSFER).b32(recA).finish();
export const ctxClaim = (domain: Fe, rec: Uint8Array) => new CtxBuilder(domain, ACTION.CLAIM).b32(rec).finish();
export const ctxAttest = (domain: Fe, app: PublicKey, actionTag: Uint8Array, expiry: bigint, lease: boolean, revokeKey: PublicKey, recA: Uint8Array, auth: PublicKey) =>
  new CtxBuilder(domain, ACTION.ATTEST).key(app).b32(actionTag).i64(expiry).u8(lease ? 1 : 0).key(revokeKey).b32(recA).key(auth).finish();
export const ctxDisclose = (domain: Fe, audience: PublicKey, recA: Uint8Array, disclosure: PublicKey) =>
  new CtxBuilder(domain, ACTION.DISCLOSE).key(audience).b32(recA).key(disclosure).finish();
export const ctxJoin = (domain: Fe, auction: boolean, session: PublicKey, seat: number, payout: PublicKey, inputHash: Uint8Array, refundHash: Uint8Array, termsHash: Uint8Array) =>
  new CtxBuilder(domain, auction ? ACTION.AUCTION_LIST : ACTION.JOIN).key(session).u8(seat).key(payout).b32(inputHash).b32(refundHash).b32(termsHash).finish();
export const ctxOffer = (domain: Fe, offer: PublicKey, price: bigint, expiry: bigint, buyer: PublicKey, payout: PublicKey, recA: Uint8Array, recB: Uint8Array) =>
  new CtxBuilder(domain, ACTION.OFFER).key(offer).u64(price).i64(expiry).key(buyer).key(payout).b32(recA).b32(recB).finish();
export const ctxExport = (domain: Fe, owner: PublicKey, exportRecord: PublicKey, mint: PublicKey) =>
  new CtxBuilder(domain, ACTION.EXPORT).key(owner).key(exportRecord).key(mint).finish();

// Shielded SOL (pool.rs). Each appends the two output records' payload hashes (zeros when absent).
const outs = (c: CtxBuilder, r0?: Uint8Array, r1?: Uint8Array) => c.b32(r0 ?? new Uint8Array(32)).b32(r1 ?? new Uint8Array(32)).finish();
export const ctxVDeposit = (domain: Fe, depositor: PublicKey, amount: bigint, r0?: Uint8Array, r1?: Uint8Array) => outs(new CtxBuilder(domain, ACTION.VDEPOSIT).key(depositor).u64(amount), r0, r1);
export const ctxVTransfer = (domain: Fe, r0?: Uint8Array, r1?: Uint8Array) => outs(new CtxBuilder(domain, ACTION.VTRANSFER), r0, r1);
export const ctxVWithdraw = (domain: Fe, recipient: PublicKey, amount: bigint, payer: PublicKey, fee: bigint, r0?: Uint8Array, r1?: Uint8Array) =>
  outs(new CtxBuilder(domain, ACTION.VWITHDRAW).key(recipient).u64(amount).key(payer).u64(fee), r0, r1);
export const ctxVTicket = (domain: Fe, target: PublicKey, bind: Uint8Array, amount: bigint, refundPk: Fe, expiry: bigint, r0?: Uint8Array, r1?: Uint8Array) =>
  outs(new CtxBuilder(domain, ACTION.VTICKET).key(target).b32(bind).u64(amount).b32(toBe32(refundPk)).i64(expiry), r0, r1);
/** Ticket bindings (pool.rs bind_*): which single action a ticket may fund. */
const te = new TextEncoder();
export const bindJoin = (seat: number, assetNf: Fe) => sha256(concat(te.encode("NSA/tkt/join"), new Uint8Array([seat]), toBe32(assetNf)));
export const bindBid = (record: PublicKey, bidder: PublicKey, deposit: bigint) => sha256(concat(te.encode("NSA/tkt/bid"), record.toBytes(), bidder.toBytes(), u64le(deposit)));
export const bindOffer = () => sha256(te.encode("NSA/tkt/offer"));
/** Payload of the note record that carries a program-minted value note (inbox claim / ticket reclaim). */
export const vmintPayload = (source: PublicKey, amount: bigint) => concat(te.encode("NSA/vmint"), source.toBytes(), u64le(amount));

/** Mirror of session::job_hash. */
export function jobHash(session: PublicKey, termsHash: Uint8Array, seats: { provBind: Uint8Array; inputRecord: PublicKey; refundCm: Uint8Array }[], bids: number): Uint8Array {
  const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, bids, true);
  return sha256(concat(new TextEncoder().encode("NSA/job/v1"), session.toBytes(), termsHash, ...seats.flatMap((s) => [s.provBind, s.inputRecord.toBytes(), s.refundCm]), b));
}

/** unseal_core (seal.rs): binds the public recipient and the Core asset. */
export const ctxCoreUnseal = (domain: Fe, recipient: PublicKey, coreAsset: PublicKey) =>
  new CtxBuilder(domain, ACTION.CORE_UNSEAL).key(recipient).key(coreAsset).finish();
