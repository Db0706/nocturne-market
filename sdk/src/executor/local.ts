// LOCAL TEST EXECUTOR — NOT A CONFIDENTIAL COMPUTE PROVIDER.
// Runs rules in one process holding one X25519 secret and one Solana signing key. Results are
// "authenticated" only in the sense that the program checks this key signed them. It provides NO
// confidentiality against its operator and NO correctness guarantee beyond trusting that operator.
// The program only accepts it when Config.allow_test_providers = true (localnet). See docs/ARCIUM.md
// for the Arcium adapter that replaces it.
import { Keypair, PublicKey } from "@solana/web3.js";
import { sha256 } from "@noble/hashes/sha256";
import { hmac } from "@noble/hashes/hmac";
import { Deployment, b32, BN } from "../deployment.ts";
import { RECORD_KIND } from "../constants.ts";
import { Fe, randomFe, fromBe, toBe32, concat } from "../field.ts";
import * as H from "../hash.ts";
import * as C from "../ctx.ts";
import { X25519Keypair, x25519Keypair } from "../box.ts";
import { encodeDelta, encodeNote, openRuleFields, sealRuleFields, sealToOwner } from "../payload.ts";
import { openSessionInput, openBid, SessionInput } from "../session-io.ts";
import { RuleImpl, SeatView } from "../rules/types.ts";
import { SealedError } from "../errors.ts";
import * as P from "../proven-auction.ts";
import { prove } from "../proof.ts";
import { PROVIDER_KIND } from "../constants.ts";

export const LOCAL_EXECUTOR_LABEL = "LOCAL-TEST-EXECUTOR (trusted operator, no confidentiality, test only)";
export type Fault = "none" | "never" | "late" | "duplicate";

interface VerifiedSeat { input: SessionInput; hidden: bigint[]; state: Fe; ctx: Fe; seatView: SeatView }

export class LocalTestExecutor {
  readonly label = LOCAL_EXECUTOR_LABEL;
  readonly encryption: X25519Keypair;
  /** Per-asset access limit (mitigates repeated-query leakage of hidden stats). */
  private uses = new Map<string, number[]>();
  constructor(readonly d: Deployment, readonly signer: Keypair, readonly rules: Map<string, RuleImpl>, secret: Uint8Array, readonly limits = { perAssetPerHour: 30 }) {
    this.encryption = x25519Keypair(sha256(concat(new TextEncoder().encode("NSA/executor/x25519"), secret)));
    this.randomnessSecret = sha256(concat(new TextEncoder().encode("NSA/executor/rand"), secret));
    this.provenKey = P.executorKeyFromSeed(sha256(concat(new TextEncoder().encode("NSA/executor/babyjub"), secret)));
  }
  /** BabyJubjub key that proven-auction bids are encrypted to (pk is bound in the rule's computation_id). */
  readonly provenKey: P.ExecutorKey;
  /** computation_id to register a proven-auction rule with. */
  provenComputationId() { return P.provenComputationId(this.provenKey.pk); }
  private randomnessSecret: Uint8Array;
  /** Commitment to the randomness secret, published with the rule so it cannot be swapped per session. */
  randomnessCommitment() { return sha256(this.randomnessSecret); }
  get publicKey() { return this.encryption.publicKey; }

  private rateLimit(asset: Fe) {
    const k = asset.toString(); const now = Date.now();
    const recent = (this.uses.get(k) ?? []).filter((t) => now - t < 3600_000);
    if (recent.length >= this.limits.perAssetPerHour) throw new SealedError("RateLimited", "asset exceeded the rule's per-asset query limit");
    recent.push(now); this.uses.set(k, recent);
  }

  /** Decrypt + verify one seat against the on-chain prov_bind (binds session, payout, records, terms). */
  private async verifySeat(session: PublicKey, s: any, i: number): Promise<VerifiedSeat> {
    const seat = s.seats[i];
    const inputRec = await this.d.fetchRecord(seat.inputRecord);
    const refundRec = await this.d.fetchRecord(seat.refundRecord);
    const input = openSessionInput(this.encryption, session, inputRec.payload);
    if (!input) throw new SealedError("ProviderInput", `seat ${i}: input not decryptable by this provider`);
    const o = input.opening;
    const rf = openRuleFields(this.encryption, o.ruleBlob, o.coll, o.schema);
    if (!rf) throw new SealedError("ProviderInput", `seat ${i}: rule blob not decryptable`);
    if (H.ruleCommit(rf.g, rf.rsalt) !== o.ruleCommit) throw new SealedError("ProviderInput", `seat ${i}: rule fields do not match commitment`);
    const state = H.stateHash(o.schema, o.version, H.ownerCommit(o.fields, o.osalt), o.ruleCommit);
    const ctx = C.ctxJoin(this.d.domain, s.kind === 1, session, i, seat.payout, inputRec.payloadHash, refundRec.payloadHash, Uint8Array.from(s.termsHash));
    const pb = H.provBind(ctx, input.partialA, state, o.asset, o.coll, input.pbBlind);
    if (pb !== fromBe(Uint8Array.from(seat.provBind))) throw new SealedError("ProviderInput", `seat ${i}: provider binding mismatch (input not bound to this session/note)`);
    if (H.noteCommit(input.partialA, state) !== fromBe(Uint8Array.from(seat.refundCm))) throw new SealedError("ProviderInput", `seat ${i}: refund note mismatch`);
    return { input, hidden: rf.g, state, ctx, seatView: { seat: i, owner: o.fields, hidden: rf.g, move: input.move, schema: o.schema, version: o.version, collection: o.collection } };
  }

  /** Process a COMPUTE_PENDING game session. Fault injection exists only for race tests. */
  async processSession(session: PublicKey, fault: Fault = "none") {
    const s: any = await this.d.program.account.session.fetch(session);
    if (s.state !== 2) throw new SealedError("SessionState", "session is not COMPUTE_PENDING");
    if (!s.provider.equals(this.signer.publicKey)) throw new SealedError("Unauthorised", "session bound to another provider");
    const rule = this.rules.get(s.rule.toBase58());
    if (!rule) throw new SealedError("UnknownRule", "rule not served by this executor");
    const seats: VerifiedSeat[] = [];
    for (let i = 0; i < s.nSeats; i++) seats.push(await this.verifySeat(session, s, i));
    const job = C.jobHash(session, Uint8Array.from(s.termsHash), seats.map((_, i) => ({ provBind: Uint8Array.from(s.seats[i].provBind), inputRecord: s.seats[i].inputRecord, refundCm: Uint8Array.from(s.seats[i].refundCm) })), s.bids);
    if (Buffer.compare(Buffer.from(job), Buffer.from(s.jobHash)) !== 0) throw new SealedError("ResultMismatch", "job hash mismatch");
    for (const v of seats) this.rateLimit(v.input.opening.asset);
    // Randomness derived only after inputs are frozen in job_hash; secret committed in advance.
    const randomness = hmac(sha256, this.randomnessSecret, job);
    const out = rule.run(seats.map((x) => x.seatView), randomness);
    const resultCms: Fe[] = []; const records: PublicKey[] = [];
    for (let i = 0; i < seats.length; i++) {
      const next = out.hiddenNext[i];
      const v = seats[i];
      if (!next || !rule.mutates) { resultCms.push(0n); records.push(s.seats[i].refundRecord); continue; }
      const o = v.input.opening; const rsalt = randomFe();
      const newRule = H.ruleCommit(next, rsalt);
      const blob = sealRuleFields(this.encryption.publicKey, o.coll, o.schema, next, rsalt);
      const state2 = H.stateHash(o.schema, o.version + 1, H.ownerCommit(o.fields, o.osalt), newRule);
      const cm = H.noteCommit(v.input.partialA, state2);
      const delta = encodeDelta({ baseCm: fromBe(Uint8Array.from(s.seats[i].refundCm)), session, newVersion: o.version + 1, newRuleCommit: newRule, outcome: out.outcome, revealed: out.revealed[i] ?? [], ruleBlob: blob });
      const { record } = await this.d.createRecord(RECORD_KIND.NOTE, sealToOwner(v.input.resultPub, delta, this.d.domain, RECORD_KIND.NOTE));
      resultCms.push(cm); records.push(record);
    }
    const resultHash = sha256(concat(job, new TextEncoder().encode(out.publicSummary)));
    if (fault === "never") return { withheld: true, out };
    if (fault === "late") await this.waitPast(Number(s.computeDeadline));
    const send = () => this.applyResult(session, job, out.outcome, resultCms, resultHash, records);
    const first = await send();
    let second: unknown = null;
    if (fault === "duplicate") { try { await send(); second = "accepted"; } catch (e) { second = e; } }
    return { withheld: false, out, stats: first, duplicate: second, resultCms };
  }

  async applyResult(session: PublicKey, job: Uint8Array, outcome: number, resultCms: Fe[], resultHash: Uint8Array, records: PublicKey[]) {
    const s: any = await this.d.program.account.session.fetch(session);
    const cms = [0, 1].map((i) => b32(resultCms[i] ?? 0n));
    const ix = await this.d.program.methods.applyResult(Array.from(job), outcome, cms as any, Array.from(resultHash))
      .accountsPartial({ session, rule: s.rule, provider: this.signer.publicKey })
      .remainingAccounts(records.map((r) => ({ pubkey: r, isSigner: false, isWritable: true })))
      .instruction();
    return this.d.send([ix], [this.signer], 400_000);
  }

  /** Sealed-bid auction: highest valid bid (bid <= deposit, >= reserve); ties -> lowest index; first price. */
  async processAuction(session: PublicKey) {
    const s: any = await this.d.program.account.session.fetch(session);
    if (s.state !== 2 || s.kind !== 1) throw new SealedError("SessionState", "auction is not COMPUTE_PENDING");
    const rule: any = await this.d.program.account.rule.fetch(s.rule);
    if (rule.providerKind === PROVIDER_KIND.PROVEN_TEST_EXECUTOR) return this.processProvenAuction(session, s);
    const seller = await this.verifySeat(session, s, 0);
    const job = C.jobHash(session, Uint8Array.from(s.termsHash), [{ provBind: Uint8Array.from(s.seats[0].provBind), inputRecord: s.seats[0].inputRecord, refundCm: Uint8Array.from(s.seats[0].refundCm) }], s.bids);
    if (Buffer.compare(Buffer.from(job), Buffer.from(s.jobHash)) !== 0) throw new SealedError("ResultMismatch", "job hash mismatch");
    const reserve = BigInt(s.stake.toString());
    let best: { index: number; amount: bigint; bid: any; sealed: any } | null = null;
    for (let i = 0; i < s.bids; i++) {
      const addr = this.d.pda.bid(session, i);
      const b: any = await this.d.program.account.bid.fetch(addr);
      const rec = await this.d.fetchRecord(b.record);
      if (Buffer.compare(Buffer.from(rec.payloadHash), Buffer.from(b.recordHash)) !== 0) continue;
      const sealed = openBid(this.encryption, session, rec.payload);
      if (!sealed) continue;
      const deposit = BigInt(b.deposit.toString());
      if (sealed.amount > deposit || sealed.amount < reserve) continue;
      if (!best || sealed.amount > best.amount) best = { index: i, amount: sealed.amount, bid: addr, sealed };
    }
    const o = seller.input.opening;
    if (!best) {
      const resultHash = sha256(concat(job, new TextEncoder().encode("auction:v1:no-sale")));
      const ix = await this.d.program.methods.applyAuctionResult(Array.from(job), 0xffffffff, 0 as any, b32(0n), Array.from(resultHash))
        .accountsPartial({ session, provider: this.signer.publicKey, bid: this.d.pda.bid(session, 0), record: s.seats[0].refundRecord, rule: s.rule }).instruction();
      return { winner: null, stats: await this.d.send([ix], [this.signer], 300_000) };
    }
    const policy = H.policyHash(o.coll, o.wmask, o.dmask, o.polVer);
    const cmWin = H.noteCommit(H.partialNote(this.d.domain, o.coll, o.asset, best.sealed.ownerPk, policy, best.sealed.blind), seller.state);
    const payload = sealToOwner(best.sealed.viewPub, encodeNote({ ...o, div: best.sealed.div, blind: best.sealed.blind }), this.d.domain, RECORD_KIND.NOTE);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    const resultHash = sha256(concat(job, new TextEncoder().encode(`auction:v1:winner=${best.index}:price=${best.amount}`)));
        const ix = await this.d.program.methods.applyAuctionResult(Array.from(job), best.index, new BN(best.amount.toString()), b32(cmWin), Array.from(resultHash))
      .accountsPartial({ session, provider: this.signer.publicKey, bid: best.bid, record, rule: s.rule }).instruction();
    return { winner: { index: best.index, price: best.amount }, cmWin, stats: await this.d.send([ix], [this.signer], 300_000) };
  }

  /**
   * Proven auction: open every bid from its circuit ciphertext, decide, and prove the result over all bid commitments.
   * The program verifies the proof, so this executor cannot pick another winner or price, skip a bid, or redirect the card.
   */
  private async processProvenAuction(session: PublicKey, s: any) {
    const seller = await this.verifySeat(session, s, 0);
    const job = C.jobHash(session, Uint8Array.from(s.termsHash), [{ provBind: Uint8Array.from(s.seats[0].provBind), inputRecord: s.seats[0].inputRecord, refundCm: Uint8Array.from(s.seats[0].refundCm) }], s.bids);
    if (Buffer.compare(Buffer.from(job), Buffer.from(s.jobHash)) !== 0) throw new SealedError("ResultMismatch", "job hash mismatch");
    const reserve = BigInt(s.stake.toString());
    const bids: (P.OpenedBid & { addr: PublicKey; div?: Fe; viewPub?: Uint8Array })[] = [];
    for (let i = 0; i < s.bids; i++) {
      const addr = this.d.pda.bid(session, i);
      const b: any = await this.d.program.account.bid.fetch(addr);
      const rec = await this.d.fetchRecord(b.record);
      const dec = P.decodeBidHeader(rec.payload);
      // The program verified each bid's proof at submission, so every header decrypts to its commitment's opening.
      if (!dec) throw new SealedError("ProviderInput", `bid ${i}: no proven header`);
      const o = P.decryptBid(this.provenKey.sk, dec.header);
      if (P.bidCommit(P.sessionFe(session), o.amount, o.owner, o.blind) !== dec.header.commit) throw new SealedError("ProviderInput", `bid ${i}: opening does not match commitment`);
      const legacy = openBid(this.encryption, session, dec.rest); // delivery details only (div, view key)
      bids.push({ ...o, deposit: BigInt(b.deposit.toString()), addr, div: legacy?.div, viewPub: legacy?.viewPub });
    }
    const decision = P.decideAuction(bids, reserve);
    const o = seller.input.opening;
    const policy = H.policyHash(o.coll, o.wmask, o.dmask, o.polVer);
    const seat: P.SellerSeat = { ctx: seller.ctx, partialA: seller.input.partialA, state: seller.state, asset: o.asset, coll: o.coll, pbBlind: seller.input.pbBlind, provBind: fromBe(Uint8Array.from(s.seats[0].provBind)), policy };
    const w = decision ? bids[decision.win] : null;
    const cmWin = w ? H.noteCommit(H.partialNote(this.d.domain, o.coll, o.asset, w.owner, policy, w.blind), seller.state) : 0n;
    const { proof } = await prove("auction", P.auctionWitness({ session, domain: this.d.domain, reserve, bids, seat, decision, cmWin }));
    let record: PublicKey;
    if (w) {
      if (!w.viewPub || w.div === undefined) throw new SealedError("ProviderInput", "winning bid has no readable delivery details");
      const payload = sealToOwner(w.viewPub, encodeNote({ ...o, div: w.div, blind: w.blind }), this.d.domain, RECORD_KIND.NOTE);
      record = (await this.d.createRecord(RECORD_KIND.NOTE, payload)).record;
    } else record = s.seats[0].refundRecord;
    const ix = await this.d.program.methods.applyProvenAuctionResult(Array.from(job), decision ? decision.win : 0xffffffff, new BN((decision?.price ?? 0n).toString()), b32(cmWin), proof as any)
      .accountsPartial({ session, rule: s.rule, collection: o.collection, provider: this.signer.publicKey, bid: w ? w.addr : this.d.pda.bid(session, 0), record }).instruction();
    const stats = await this.d.send([ix], [this.signer], 600_000);
    return decision ? { winner: { index: decision.win, price: decision.price }, cmWin, stats } : { winner: null, stats };
  }

  private async waitPast(deadline: number) {
    for (;;) { const t = await this.d.connection.getBlockTime(await this.d.connection.getSlot("confirmed")); if (t && t > deadline) return; await new Promise((r) => setTimeout(r, 500)); }
  }
}
