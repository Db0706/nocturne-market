import type { TxSigner } from "./relayer.ts";
import { Keypair, PublicKey } from "@solana/web3.js";
import { Deployment, bn } from "./deployment.ts";
import { randomBytes32 } from "./field.ts";
import { SESSION_STATE_NAME } from "./constants.ts";

export interface SessionView { address: PublicKey; state: string; stateCode: number; kind: number; joined: number; nSeats: number; outcome: number; pot: bigint; bids: number; joinDeadline: number; computeDeadline: number; raw: any }

/** Game integrator: session lifecycle, cranks, settlement and refunds. */
export class GameClient {
  constructor(readonly d: Deployment) {}
  private async create(method: "createSession" | "createAuction", creator: TxSigner, rule: PublicKey, t: { stake: bigint; minDeposit?: bigint; joinDeadline: number; computeDeadline: number }) {
    const id = randomBytes32(); const session = this.d.pda.session(id);
    const ix = await (this.d.program.methods as any)[method]({ id: Array.from(id), stake: bn(t.stake), minDeposit: bn(t.minDeposit ?? 0n), joinDeadline: bn(t.joinDeadline), computeDeadline: bn(t.computeDeadline) })
      .accountsPartial({ rule, session, creator: creator.publicKey, payer: this.d.relayer.publicKey }).instruction();
    await this.d.send([ix], [creator], 100_000);
    return session;
  }
  createSession(creator: TxSigner, rule: PublicKey, t: { stake: bigint; joinDeadline: number; computeDeadline: number }) { return this.create("createSession", creator, rule, t); }
  createAuction(seller: TxSigner, rule: PublicKey, t: { reserve: bigint; minDeposit: bigint; bidDeadline: number; computeDeadline: number }) {
    return this.create("createAuction", seller, rule, { stake: t.reserve, minDeposit: t.minDeposit, joinDeadline: t.bidDeadline, computeDeadline: t.computeDeadline });
  }
  async view(session: PublicKey): Promise<SessionView> {
    const s: any = await this.d.program.account.session.fetch(session);
    return { address: session, state: SESSION_STATE_NAME[s.state], stateCode: s.state, kind: s.kind, joined: s.joined, nSeats: s.nSeats, outcome: s.outcome, pot: BigInt(s.pot.toString()),
      bids: s.bids, joinDeadline: Number(s.joinDeadline), computeDeadline: Number(s.computeDeadline), raw: s };
  }
  private async crank(name: string, session: PublicKey, caller: TxSigner) {
    const ix = await (this.d.program.methods as any)[name]().accountsPartial({ session, caller: caller.publicKey }).instruction();
    return this.d.send([ix], [caller], 100_000);
  }
  queueComputation(session: PublicKey, caller: TxSigner) { return this.crank("queueComputation", session, caller); }
  closeAuction(session: PublicKey, caller: TxSigner) { return this.crank("closeAuction", session, caller); }
  expireSession(session: PublicKey, caller: TxSigner) { return this.crank("expireSession", session, caller); }
  cancelSession(session: PublicKey, creator: TxSigner) { return this.crank("cancelSession", session, creator); }
  async settleSession(session: PublicKey) {
    const s = (await this.view(session)).raw;
    const ix = await this.d.program.methods.settleSession().accountsPartial({ session, treasury: s.treasury, payout0: s.seats[0].payout, payout1: s.nSeats > 1 ? s.seats[1].payout : s.seats[0].payout }).instruction();
    return this.d.send([ix], [], 100_000);
  }
  async refundSeat(session: PublicKey, seat: number) {
    const s = (await this.view(session)).raw;
    const ix = await this.d.program.methods.refundSeat(seat).accountsPartial({ session, refundRecord: s.seats[seat].refundRecord, payout: s.seats[seat].payout }).instruction();
    return this.d.send([ix], [], 200_000);
  }
  async bids(session: PublicKey) {
    const all = await this.d.program.account.bid.all([{ memcmp: { offset: 8, bytes: session.toBase58() } }]);
    return all.map((b) => ({ address: b.publicKey, ...b.account })).sort((a, b) => a.index - b.index);
  }
  async settleAuction(session: PublicKey) {
    const s = (await this.view(session)).raw;
    const bid = this.d.pda.bid(session, s.winBid);
    const b = await this.d.program.account.bid.fetch(bid);
    const ix = await this.d.program.methods.settleAuction().accountsPartial({ session, bid, bidder: b.bidder, seller: s.seats[0].payout, treasury: s.treasury }).instruction();
    return this.d.send([ix], [], 100_000);
  }
  async claimAuctionRefund(session: PublicKey, bid: PublicKey) {
    const b = await this.d.program.account.bid.fetch(bid);
    const ix = await this.d.program.methods.claimAuctionRefund().accountsPartial({ session, bid, bidder: b.bidder }).instruction();
    return this.d.send([ix], [], 100_000);
  }
}
