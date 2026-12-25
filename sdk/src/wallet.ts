import type { TxSigner } from "./relayer.ts";
import { Keypair, PublicKey, SYSVAR_RENT_PUBKEY } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { scrypt } from "@noble/hashes/scrypt";
import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { randomBytes } from "@noble/hashes/utils";
import { sha256 } from "@noble/hashes/sha256";
import { Deployment, RecordInfo, b32, bn, spendArgs } from "./deployment.ts";
import { RECORD_KIND, RECORD_STATUS, VERIFIER_VERSION, PROVIDER_KIND } from "./constants.ts";
import * as Proven from "./proven-auction.ts";
import * as Arc from "./arcium-auction.ts";
import { Fe, randomFe, randomBytes32, toBe32, fromBe, concat, h2f, u64le, equalBytes } from "./field.ts";
import * as H from "./hash.ts";
import { ShieldedKeys, ShieldedAddress } from "./keys.ts";
import { encodeNote, decodeNote, decodeDelta, sealToOwner, openAsOwner, NoteOpening, PT } from "./payload.ts";
import { spendWitness, deriveNote, claimWitness, mintWitness, SpendRequest } from "./witness.ts";
import { prove } from "./proof.ts";
import * as C from "./ctx.ts";
import { LocalTree } from "./tree.ts";
import { SealedError } from "./errors.ts";
import { sealSessionInput, resultKey, sealBid } from "./session-io.ts";
import type { ShieldedFunding } from "./shielded.ts";
import { coreAssetId, decodeCoreAsset, MPL_CORE_ID } from "./seal.ts";
import { sealRuleFields } from "./payload.ts";

/** Bid account size (state.rs Bid::SIZE): a ticket-funded bid reimburses its rent. */
const BID_SIZE = 158;
const isShielded = (f: unknown): f is ShieldedFunding => (f as any)?.kind === "shielded";

export type NoteStatus = "live" | "spent" | "pending";
export interface OwnedNote { cm: Fe; nf: Fe; leafIndex: number; record: PublicKey; opening: NoteOpening; status: NoteStatus; via: "note" | "delta" }
export interface Entitlement { leaf: Fe; leafIndex: number; record: PublicKey; opening: NoteOpening; claimIndex: bigint; claimed: boolean }
export interface DiscoveryIssue { record: PublicKey; reason: "undecryptable" | "wrong-recipient" | "commitment-mismatch" | "orphan-delta" }
export interface SyncReport { scanned: number; mine: number; issues: DiscoveryIssue[]; ms: number }

const te = new TextEncoder();

/** Owner-side wallet: discovery, private actions and recovery. Plaintext never leaves this object. */
export class OwnerWallet {
  notes: OwnedNote[] = [];
  entitlements: Entitlement[] = [];
  issues: DiscoveryIssue[] = [];
  tree: LocalTree = new LocalTree();
  constructor(readonly d: Deployment, readonly keys: ShieldedKeys) {}
  // Payloads never change, so each record is trial-decrypted once. Result-update records (deltas) are retried
  // only against candidate notes they have not been tried with. Memory only: cleared when the wallet object goes.
  private opened = new Map<string, ReturnType<typeof openAsOwner>>();
  private deltaTried = new Map<string, Set<Fe>>();
  private resultKeys = new Map<Fe, ReturnType<typeof resultKey>>();
  private openOnce(r: RecordInfo) {
    const a = r.address.toBase58(); let o = this.opened.get(a);
    if (!o) { o = openAsOwner(this.keys.view, r.payload, this.d.domain, r.kind); this.opened.set(a, o); }
    return o;
  }

  address(): ShieldedAddress { return this.keys.address(); }
  invoice(): ShieldedAddress { return this.keys.invoice(); }
  live(): OwnedNote[] { return this.notes.filter((n) => n.status === "live"); }
  findByAsset(asset: Fe): OwnedNote | undefined { return this.live().find((n) => n.opening.asset === asset); }

  // --------------------------------------------------------------- discovery
  /** discoverNotes: trial-decrypt every encrypted record; verify commitments; resolve rule-result deltas; check spends. */
  async sync(): Promise<SyncReport> {
    this.d.requireLoaded();
    const t0 = performance.now();
    const { tree, records } = await this.d.syncTree();
    this.tree = tree;
    const notes: OwnedNote[] = []; const ents: Entitlement[] = []; const issues: DiscoveryIssue[] = [];
    const deltas: { rec: RecordInfo }[] = [];
    for (const r of records) {
      if (r.status !== RECORD_STATUS.BOUND && r.status !== RECORD_STATUS.COMMITTED) continue;
      if (r.kind !== RECORD_KIND.NOTE && r.kind !== RECORD_KIND.ENTITLEMENT) continue;
      const o = this.openOnce(r);
      if (!o.ok) { if (o.reason === "undecryptable") issues.push({ record: r.address, reason: "undecryptable" }); else if (r.kind === RECORD_KIND.NOTE) deltas.push({ rec: r }); continue; }
      const type = o.plaintext[0];
      if (type === PT.NOTE) {
        const n = decodeNote(o.plaintext);
        const cm = deriveNote(this.d.domain, n, this.keys.ownerPk(n.div)).cm;
        if (cm !== r.cm) { issues.push({ record: r.address, reason: "commitment-mismatch" }); continue; }
        notes.push({ cm, nf: H.nullifier(this.keys.nk, cm), leafIndex: r.leafIndex, record: r.address, opening: n, status: r.status === RECORD_STATUS.COMMITTED ? "live" : "pending", via: "note" });
      } else if (type === PT.ENTITLEMENT) {
        const n = decodeNote(o.plaintext);
        const claimIndex = n.div;
        const secret = this.claimSecret(claimIndex);
        const d = deriveNote(this.d.domain, n, 0n);
        const leaf = H.entitlementLeaf(this.d.domain, n.coll, n.asset, d.policy, d.state, H.claimSecretHash(secret));
        if (leaf !== r.cm) { issues.push({ record: r.address, reason: "wrong-recipient" }); continue; }
        ents.push({ leaf, leafIndex: r.leafIndex, record: r.address, opening: n, claimIndex, claimed: false });
      }
    }
    // Rule-result deltas are sealed to a one-time key derived from (seed, refund cm) of a base note we hold.
    const bases = notes.filter((n) => n.status === "pending" || n.status === "live");
    for (const { rec } of deltas) {
      const tried = this.deltaTried.get(rec.address.toBase58()) ?? new Set<Fe>();
      this.deltaTried.set(rec.address.toBase58(), tried);
      for (const b of bases) {
        if (tried.has(b.cm)) continue;
        let rk = this.resultKeys.get(b.cm); if (!rk) { rk = resultKey(this.keys.seed, b.cm); this.resultKeys.set(b.cm, rk); }
        const o = openAsOwner(rk, rec.payload, this.d.domain, RECORD_KIND.NOTE);
        if (!o.ok) { tried.add(b.cm); continue; }
        const x = decodeDelta(o.plaintext);
        if (x.baseCm !== b.cm) { issues.push({ record: rec.address, reason: "orphan-delta" }); break; }
        const n: NoteOpening = { ...b.opening, version: x.newVersion, ruleCommit: x.newRuleCommit, ruleBlob: x.ruleBlob };
        const cm = deriveNote(this.d.domain, n, this.keys.ownerPk(n.div)).cm;
        if (cm !== rec.cm) { issues.push({ record: rec.address, reason: "commitment-mismatch" }); break; }
        notes.push({ cm, nf: H.nullifier(this.keys.nk, cm), leafIndex: rec.leafIndex, record: rec.address, opening: n, status: rec.status === RECORD_STATUS.COMMITTED ? "live" : "pending", via: "delta" });
        break;
      }
    }
    const spent = await this.d.nullifierSpent(notes.map((n) => n.nf));
    notes.forEach((n, i) => { if (spent[i]) n.status = "spent"; });
    const cl = await Promise.all(ents.map((e) => this.d.connection.getAccountInfo(this.d.pda.claimNullifier(H.claimNullifier(this.claimSecret(e.claimIndex))), "confirmed")));
    ents.forEach((e, i) => (e.claimed = cl[i] !== null));
    this.notes = notes; this.entitlements = ents; this.issues = issues;
    return { scanned: records.length, mine: notes.length + ents.length, issues, ms: performance.now() - t0 };
  }

  /** readOwnerFields: owner-readable values only. Rule-only/sealed values are never available here. */
  readOwnerFields(n: OwnedNote) { return { collection: n.opening.collection, asset: n.opening.asset, schema: n.opening.schema, version: n.opening.version, fields: [...n.opening.fields] }; }

  // --------------------------------------------------------------- internals
  private requireLive(n: OwnedNote) {
    if (n.status !== "live") throw new SealedError(n.status === "spent" ? "NullifierSpent" : "LockedAsset", n.status === "spent" ? "This note is already spent." : "This asset is locked (pending session, offer or lease).");
  }
  private async spend(n: OwnedNote, req: Omit<SpendRequest, "domain" | "root" | "keys" | "note" | "leafIndex" | "path">) {
    this.requireLive(n);
    const w = spendWitness({ ...req, domain: this.d.domain, root: this.tree.root(), keys: this.keys, note: n.opening, leafIndex: n.leafIndex, path: this.tree.path(n.leafIndex) });
    const p = await prove("spend", w.inputs);
    this.d.hint(this.d.pda.nullifier(w.nf), "NullifierSpent");
    if (w.ctxNf !== 0n) this.d.hint(this.d.pda.contextNullifier(w.ctxNf), "ContextAlreadyUsed");
    return { w, proveMs: p.ms, args: spendArgs({ proof: p.proof, root: this.tree.root(), nf: w.nf, outA: w.outA, outB: w.outB, provBind: w.provBind, wmask: req.outA?.wmask ?? 0 }) };
  }
  private payloadFor(to: { div: Fe; viewPub: Uint8Array }, n: NoteOpening, blind: Fe) {
    return sealToOwner(to.viewPub, encodeNote({ ...n, div: to.div, blind }), this.d.domain, RECORD_KIND.NOTE);
  }
  private claimSecret(index: bigint): Fe { return h2f(te.encode("NSA/claim/v1"), this.keys.seed, u64le(index)); }

  // --------------------------------------------------------------- transfer / update
  /** transferPrivate. The relayer pays fees; no owner wallet signs. */
  async transfer(n: OwnedNote, to: ShieldedAddress) {
    const blind = randomFe();
    const payload = this.payloadFor(to, n.opening, blind);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    const ctx = C.ctxTransfer(this.d.domain, C.payloadHash(payload));
    const s = await this.spend(n, { ctx, outA: { ownerPk: to.ownerPk, blind } });
    const ix = await this.d.program.methods.transferPrivate(s.args as any)
      .accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), record, payer: this.d.relayer.publicKey }).instruction();
    const stats = await this.d.send([ix], [], 500_000);
    n.status = "spent";
    return { outCm: s.w.outA, record, stats, proveMs: s.proveMs };
  }

  /** updateEncryptedState (owner-writable fields only, per the note's policy). Bumps the state version. */
  async updateOwnerFields(n: OwnedNote, fieldsNew: bigint[]) {
    const wmask = fieldsNew.reduce((m, v, i) => (v !== n.opening.fields[i] ? m | (1 << i) : m), 0);
    if (wmask === 0) throw new SealedError("NoChange", "no field changed");
    const me = this.invoice(); const blind = randomFe(); const osaltNew = randomFe();
    const payload = sealToOwner(me.viewPub, encodeNote({ ...n.opening, div: me.div, blind, fields: fieldsNew, osalt: osaltNew, version: n.opening.version + 1 }), this.d.domain, RECORD_KIND.NOTE);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    const ctx = C.ctxTransfer(this.d.domain, C.payloadHash(payload));
    const s = await this.spend(n, { ctx, outA: { ownerPk: me.ownerPk, blind, fieldsNew, osaltNew, wmask } });
    const ix = await this.d.program.methods.transferPrivate(s.args as any).accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), record, payer: this.d.relayer.publicKey }).instruction();
    const stats = await this.d.send([ix], [], 500_000);
    n.status = "spent";
    return { outCm: s.w.outA, stats };
  }

  // --------------------------------------------------------------- proof of use
  /** proveEligibility / authoriseUse. lease=true keeps the asset locked until expiry or revocation. */
  async authoriseUse(n: OwnedNote, p: { app: PublicKey; actionTag: Uint8Array; expiry: bigint; lease: boolean; revokeKey: PublicKey; pred?: { sel: number; min: bigint }; scope?: Fe }) {
    const me = this.invoice(); const blind = randomFe();
    const payload = this.payloadFor(me, n.opening, blind);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    const id = randomBytes32(); const auth = this.d.pda.auth(id);
    const ctx = C.ctxAttest(this.d.domain, p.app, p.actionTag, p.expiry, p.lease, p.revokeKey, C.payloadHash(payload), auth);
    const scope = p.scope ?? 0n;
    const s = await this.spend(n, { ctx, outA: { ownerPk: me.ownerPk, blind }, revealColl: true, pred: p.pred, scope });
    const ctxNf = H.contextNullifier(n.opening.asset, scope);
    const ix = await this.d.program.methods.authoriseUse(s.args as any, {
      id: Array.from(id), app: p.app, actionTag: Array.from(p.actionTag), expiry: bn(p.expiry), lease: p.lease, revokeKey: p.revokeKey,
      predSel: p.pred?.sel ?? 6, predMin: bn(p.pred?.min ?? 0n), scope: b32(scope), ctxNf: b32(ctxNf),
    }).accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), collection: n.opening.collection, auth, contextNullifier: scope === 0n ? null : this.d.pda.contextNullifier(ctxNf), record, payer: this.d.relayer.publicKey }).instruction();
    const stats = await this.d.send([ix], [], 600_000);
    n.status = "spent";
    return { auth, id, stats, refundCm: s.w.outA };
  }
  async releaseUse(auth: PublicKey, caller: TxSigner) {
    const a = await this.d.program.account.authRecord.fetch(auth);
    const ix = await this.d.program.methods.releaseUse().accountsPartial({ auth, record: a.refundRecord, caller: caller.publicKey }).instruction();
    return this.d.send([ix], [caller], 200_000);
  }

  // --------------------------------------------------------------- disclosure
  async discloseFields(n: OwnedNote, mask: number, audience: PublicKey) {
    const me = this.invoice(); const blind = randomFe();
    const payload = this.payloadFor(me, n.opening, blind);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    const id = randomBytes32(); const disclosure = this.d.pda.disclosure(id);
    const ctx = C.ctxDisclose(this.d.domain, audience, C.payloadHash(payload), disclosure);
    const s = await this.spend(n, { ctx, outA: { ownerPk: me.ownerPk, blind }, revealColl: true, disclose: mask });
    const values = n.opening.fields.map((v) => bn(v));
    const ix = await this.d.program.methods.discloseFields(s.args as any, Array.from(id), audience, mask, values as any)
      .accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), collection: n.opening.collection, disclosure, record, payer: this.d.relayer.publicKey }).instruction();
    const stats = await this.d.send([ix], [], 600_000);
    n.status = "spent";
    return { disclosure, stats };
  }

  // --------------------------------------------------------------- sessions (join / list)
  /**
   * joinSession: consumes the note (locks the asset) and seals inputs to the provider. The stake comes from
   * `funding`: a public wallet (signs, and is visible) or a ShieldedPurse (a ticket from the pool; no wallet
   * appears). `payout` defaults to the funding wallet, or to a fresh inbox of the purse.
   */
  async joinSession(n: OwnedNote, session: PublicKey, seat: number, funding: TxSigner | ShieldedFunding | null, payout: PublicKey | null, providerPub: Uint8Array, move: Uint8Array = new Uint8Array(), opts: { revealAsset?: boolean; inputHeader?: Uint8Array } = {}) {
    const s = await this.d.program.account.session.fetch(session);
    const auction = s.kind === 1;
    if (opts.revealAsset && (!auction || seat !== 0)) throw new SealedError("InvalidActionInput", "revealAsset is for auction listings (seat 0)");
    const stake = auction ? 0n : BigInt(s.stake.toString());
    const payTo = payout ?? (isShielded(funding) ? await funding.inbox() : funding ? funding.publicKey : null);
    if (!payTo) throw new SealedError("InvalidActionInput", "a payout address is required");
    let ticket: PublicKey | null = null; let player: TxSigner | null = null;
    if (stake > 0n) {
      if (isShielded(funding)) ticket = await funding.ticketFor(session, C.bindJoin(seat, n.nf), stake);
      else if (funding) player = funding;
      else throw new SealedError("NoFunding", "this session has a stake: pass a wallet or a shielded purse");
    } else if (funding && !isShielded(funding)) player = funding;
    const me = this.invoice(); const blind = randomFe();
    const refundPayload = this.payloadFor(me, n.opening, blind);
    const refundCm = H.noteCommit(H.partialNote(this.d.domain, n.opening.coll, n.opening.asset, me.ownerPk, H.policyHash(n.opening.coll, n.opening.wmask, n.opening.dmask, n.opening.polVer), blind), deriveNote(this.d.domain, n.opening, 0n).state);
    const pbBlind = randomFe();
    const partialA = H.partialNote(this.d.domain, n.opening.coll, n.opening.asset, me.ownerPk, H.policyHash(n.opening.coll, n.opening.wmask, n.opening.dmask, n.opening.polVer), blind);
    const { div: _d, blind: _b, ...openingNoKeys } = n.opening;
    const sealed = sealSessionInput(providerPub, session, { partialA, opening: openingNoKeys, pbBlind, resultPub: resultKey(this.keys.seed, refundCm).publicKey, move });
    const input = opts.inputHeader ? concat(opts.inputHeader, sealed) : sealed; // Arcium listings: vault header first
    const [{ record: inputRecord }, { record: refundRecord }] = [await this.d.createRecord(RECORD_KIND.SESSION_INPUT, input), await this.d.createRecord(RECORD_KIND.NOTE, refundPayload)];
    const ctx = C.ctxJoin(this.d.domain, auction, session, seat, payTo, C.payloadHash(input), C.payloadHash(refundPayload), Uint8Array.from(s.termsHash));
    const sp = await this.spend(n, { ctx, outA: { ownerPk: me.ownerPk, blind }, revealColl: true, revealAsset: !!opts.revealAsset, pbBlind });
    if (sp.w.outA !== refundCm) throw new SealedError("Internal", "refund commitment mismatch");
    if (sp.w.nf !== n.nf) throw new SealedError("Internal", "asset nullifier mismatch");
    const rule = await this.d.program.account.rule.fetch(s.rule);
    const col = await this.d.program.account.collection.fetch(n.opening.collection);
    const recPda = this.d.pda.recognition(n.opening.collection, s.rule);
    const recognition = !rule.authority.equals(col.authority) && (await this.d.connection.getAccountInfo(recPda, "confirmed")) ? recPda : null;
    const join = {
      nullifier: this.d.pda.nullifier(sp.w.nf), session, rule: s.rule, collection: n.opening.collection, recognition, inputRecord, refundRecord,
      player: player?.publicKey ?? null, payer: this.d.relayer.publicKey, ticket,
    };
    const ix = opts.revealAsset
      ? await this.d.program.methods.listRevealed(sp.args as any, payTo, b32(n.opening.asset)).accountsPartial({ join, listing: this.d.pda.listing(session), payer: this.d.relayer.publicKey } as any).instruction()
      : await this.d.program.methods.joinSession(sp.args as any, seat, payTo).accountsPartial(join).instruction();
    const stats = await this.d.send([ix], player ? [player] : [], 600_000);
    n.status = "spent";
    this.notes.push({ cm: refundCm, nf: H.nullifier(this.keys.nk, refundCm), leafIndex: -1, record: refundRecord, opening: { ...n.opening, div: me.div, blind }, status: "pending", via: "note" });
    return { refundCm, inputRecord, refundRecord, payout: payTo, ticket, stats, proveMs: sp.proveMs };
  }

  /**
   * submitSealedBid: amount sealed to the provider; `deposit` (>= amount) is public. Funded by a public
   * wallet (which also gets the change back) or by a ShieldedPurse (ticket in, change back to a fresh inbox).
   */
  async submitSealedBid(session: PublicKey, funding: TxSigner | ShieldedFunding, amount: bigint, deposit: bigint, providerPub: Uint8Array, executorPk?: Proven.Point, arcium?: Arc.ArciumCipher) {
    if (deposit < amount) throw new SealedError("InvalidBid", "deposit must cover the bid");
    const me = this.invoice();
    const s0: any = await this.d.program.account.session.fetch(session);
    const rule: any = await this.d.program.account.rule.fetch(s0.rule);
    const proven = rule.providerKind === PROVIDER_KIND.PROVEN_TEST_EXECUTOR;
    const blind = randomFe();
    let payload: Uint8Array; let proofArgs: { pk: number[][]; proof: any } | null = null;
    if (rule.providerKind === PROVIDER_KIND.ARCIUM) {
      // Only the cluster can read the amount; nothing goes to the node. Keys come from the seed (recoverable).
      if (!arcium) throw new SealedError("InvalidActionInput", "this auction is decided by Arcium: pass the cluster cipher");
      payload = Arc.sealArciumBid(arcium, this.keys.seed, session, amount);
    } else payload = sealBid(providerPub, session, { amount, ownerPk: me.ownerPk, div: me.div, blind, viewPub: me.viewPub });
    const box = payload;
    if (proven) {
      // Proven auction: commitment + circuit ciphertext to the executor key, checked against the rule's computation_id
      // here (so a node cannot hand us a key it doesn't own) and proven to agree, with amount <= deposit.
      if (!executorPk) throw new SealedError("InvalidActionInput", "this auction needs the executor's proving key (node manifest provenKey)");
      if (Buffer.compare(Buffer.from(Proven.provenComputationId(executorPk)), Buffer.from(s0.computationId)) !== 0) throw new SealedError("WrongExecutorKey", "executor key does not match the auction's rule");
      const enc = Proven.encryptBid(session, executorPk, amount, me.ownerPk, blind);
      payload = concat(Proven.encodeBidHeader(enc.pub), box);
      const pr = await prove("bid", Proven.bidWitness(session, deposit, executorPk, enc.pub, enc.secret));
      proofArgs = { pk: [Array.from(toBe32(executorPk[0])), Array.from(toBe32(executorPk[1]))], proof: pr.proof };
    }
    const { record } = await this.d.createRecord(RECORD_KIND.BID, payload);
    let ixArgs: Record<string, PublicKey | null>; let signers: TxSigner[];
    if (isShielded(funding)) {
      const bidder = await funding.inbox();
      const rent = BigInt(await this.d.connection.getMinimumBalanceForRentExemption(BID_SIZE));
      const ticket = await funding.ticketFor(session, C.bindBid(record, bidder, deposit), deposit + rent);
      ixArgs = { bidder, funder: null, ticket, payer: this.d.relayer.publicKey }; signers = [];
    } else {
      ixArgs = { bidder: funding.publicKey, funder: funding.publicKey, ticket: null, payer: funding.publicKey }; signers = [funding];
    }
    const s = await this.d.program.account.session.fetch(session);
    const bid = this.d.pda.bid(session, s.bids);
    const accts = { session, bid, record, rule: s0.rule, ...ixArgs } as any;
    const ix = proofArgs
      ? await this.d.program.methods.submitProvenBid(bn(deposit), proofArgs.pk as any, proofArgs.proof).accountsPartial(accts).instruction()
      : await this.d.program.methods.submitSealedBid(bn(deposit)).accountsPartial(accts).instruction();
    const stats = await this.d.send([ix], signers, proofArgs ? 500_000 : 100_000);
    return { bid, index: s.bids, bidder: ixArgs.bidder!, stats };
  }

  /** Arcium auction, winner: the cluster's key for this bid (see Arc.openDelivery) opens the card; prove the claim and take it. */
  async claimArciumWin(session: PublicKey, vaultKey: Uint8Array) {
    const s: any = await this.d.program.account.session.fetch(session);
    if (s.winBid === 0xffffffff) throw new SealedError("SessionState", "auction not decided yet");
    const { input, seat } = await Arc.openSeat(this.d, session, vaultKey);
    const me = this.invoice(); const blind = randomFe();
    const w = Proven.claimWinWitness({ claimSecret: Arc.claimSecret(this.keys.seed, session), domain: this.d.domain, seat, owner: me.ownerPk, blind });
    const bid = this.d.pda.bid(session, s.winBid); const b: any = await this.d.program.account.bid.fetch(bid);
    const rec = await this.d.fetchRecord(b.record); const hdr = Arc.decodeBid(rec.payload);
    if (!hdr || hdr.claimHash !== w.claimHash) throw new SealedError("Unauthorised", "the winning bid is not this wallet's");
    const { proof } = await prove("claimwin", w);
    const opening: NoteOpening = { ...input.opening, div: me.div, blind } as NoteOpening;
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, this.payloadFor(me, opening, blind));
    const ix = await this.d.program.methods.claimArciumWin(b32(w.cmWin), proof as any)
      .accountsPartial({ session, rule: s.rule, collection: input.opening.collection, bid, bidRecord: b.record, record }).instruction();
    const stats = await this.d.send([ix], [], 600_000);
    this.notes.push({ cm: w.cmWin, nf: H.nullifier(this.keys.nk, w.cmWin), leafIndex: -1, record, opening, status: "pending", via: "note" });
    return { cmWin: w.cmWin, record, stats };
  }

  // --------------------------------------------------------------- private sale
  async createPrivateOffer(n: OwnedNote, buyer: ShieldedAddress, p: { price: bigint; expiry: bigint; buyerWallet?: PublicKey; sellerPayout: PublicKey }) {
    const me = this.invoice(); const blindA = randomFe(), blindB = randomFe();
    const payA = this.payloadFor(buyer, n.opening, blindA), payB = this.payloadFor(me, n.opening, blindB);
    const [{ record: recA }, { record: recB }] = [await this.d.createRecord(RECORD_KIND.NOTE, payA), await this.d.createRecord(RECORD_KIND.NOTE, payB)];
    const id = randomBytes32(); const offer = this.d.pda.offer(id);
    const buyerWallet = p.buyerWallet ?? PublicKey.default;
    const ctx = C.ctxOffer(this.d.domain, offer, p.price, p.expiry, buyerWallet, p.sellerPayout, C.payloadHash(payA), C.payloadHash(payB));
    const s = await this.spend(n, { ctx, outA: { ownerPk: buyer.ownerPk, blind: blindA }, outB: { ownerPk: me.ownerPk, blind: blindB } });
    const ix = await this.d.program.methods.createPrivateOffer(s.args as any, { id: Array.from(id), price: bn(p.price), buyer: buyerWallet, expiry: bn(p.expiry), sellerPayout: p.sellerPayout })
      .accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), offer, recA, recB, payer: this.d.relayer.publicKey }).instruction();
    const stats = await this.d.send([ix], [], 600_000);
    n.status = "spent";
    return { offer, id, recA, recB, stats };
  }
  /** Buyer-side check BEFORE paying: the delivered note must decrypt with our key and open to the offered commitment. */
  async inspectOffer(offer: PublicKey): Promise<{ ok: true; opening: NoteOpening; price: bigint; expiry: bigint } | { ok: false; reason: string }> {
    const o = await this.d.program.account.offer.fetch(offer);
    if (o.state !== 0) return { ok: false, reason: "offer not open" };
    const rec = await this.d.fetchRecord(o.recA);
    const op = openAsOwner(this.keys.view, rec.payload, this.d.domain, RECORD_KIND.NOTE);
    if (!op.ok) return { ok: false, reason: op.reason === "not-mine" ? "note is not addressed to this wallet" : "note ciphertext is unusable" };
    const n = decodeNote(op.plaintext);
    const cm = deriveNote(this.d.domain, n, this.keys.ownerPk(n.div)).cm;
    if (cm !== fromBe(Uint8Array.from(o.outA))) return { ok: false, reason: "delivered note does not match the offered commitment" };
    return { ok: true, opening: n, price: BigInt(o.price.toString()), expiry: BigInt(o.expiry.toString()) };
  }
  /** Pay for an offer from a public wallet, or from a ShieldedPurse (open offers only): no buyer wallet appears. */
  async acceptPrivateOffer(offer: PublicKey, funding: TxSigner | ShieldedFunding) {
    const check = await this.inspectOffer(offer);
    if (!check.ok) throw new SealedError("InvalidOfferNote", `Refusing to pay: ${check.reason}`);
    const o = await this.d.program.account.offer.fetch(offer);
    const base = { offer, recA: o.recA, recB: o.recB, seller: o.sellerPayout, treasury: o.treasury };
    if (isShielded(funding)) {
      if (!o.buyer.equals(PublicKey.default)) throw new SealedError("WrongBuyer", "this offer names a public buyer wallet; shielded payment needs an open offer");
      const ticket = await funding.ticketFor(offer, C.bindOffer(), BigInt(o.price.toString()));
      const ix = await this.d.program.methods.acceptPrivateOffer().accountsPartial({ ...base, buyer: null, ticket, payer: this.d.relayer.publicKey }).instruction();
      return this.d.send([ix], [], 250_000);
    }
    const ix = await this.d.program.methods.acceptPrivateOffer().accountsPartial({ ...base, buyer: funding.publicKey, ticket: null, payer: null }).instruction();
    return this.d.send([ix], [funding], 200_000);
  }
  async cancelOffer(offer: PublicKey, caller: TxSigner) {
    const o = await this.d.program.account.offer.fetch(offer);
    const ix = await this.d.program.methods.cancelOffer().accountsPartial({ offer, recA: o.recA, recB: o.recB, caller: caller.publicKey }).instruction();
    return this.d.send([ix], [caller], 200_000);
  }

  // --------------------------------------------------------------- claim
  /** Material the claimant gives the issuer: the issuer cannot compute the claim nullifier from it. */
  entitlementRequest(claimIndex: bigint) { return { csHash: H.claimSecretHash(this.claimSecret(claimIndex)), viewPub: this.keys.view.publicKey, claimIndex }; }
  async redeemClaim(e: Entitlement) {
    const n = e.opening; const me = this.invoice(); const blind = randomFe();
    const payload = this.payloadFor(me, { ...n, div: me.div }, blind);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    const ctx = C.ctxClaim(this.d.domain, C.payloadHash(payload));
    const dn = deriveNote(this.d.domain, n, 0n);
    const w = claimWitness({ domain: this.d.domain, root: this.tree.root(), ctx, secret: this.claimSecret(e.claimIndex), ent: { coll: n.coll, asset: n.asset, policy: dn.policy, state: dn.state }, leafIndex: e.leafIndex, path: this.tree.path(e.leafIndex), ownerPk: me.ownerPk, blind });
    const p = await prove("claim", w.inputs);
    const ix = await this.d.program.methods.redeemClaim({ verifierVersion: VERIFIER_VERSION, proof: p.proof, root: b32(this.tree.root()), cnf: b32(w.cnf), out: b32(w.out) })
      .accountsPartial({ claimNullifier: this.d.pda.claimNullifier(w.cnf), record, payer: this.d.relayer.publicKey }).instruction();
    const stats = await this.d.send([ix], [], 500_000);
    e.claimed = true;
    return { out: w.out, stats, proveMs: p.ms };
  }

  // --------------------------------------------------------------- export / re-entry
  async exportPublic(n: OwnedNote, owner: PublicKey, mask: number) {
    const mint = Keypair.generate(), ownerToken = Keypair.generate();
    const exportRecord = this.d.pda.exportRecord(n.opening.collection, n.opening.asset);
    const ctx = C.ctxExport(this.d.domain, owner, exportRecord, mint.publicKey);
    const s = await this.spend(n, { ctx, revealColl: true, revealAsset: true, disclose: mask });
    const ix = await this.d.program.methods.exportPublic(s.args as any, { assetId: b32(n.opening.asset), mask, values: n.opening.fields.map((v) => bn(v)) as any })
      .accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), collection: n.opening.collection, exportRecord, mint: mint.publicKey, ownerToken: ownerToken.publicKey, owner, payer: this.d.relayer.publicKey, tokenProgram: TOKEN_PROGRAM_ID, rent: SYSVAR_RENT_PUBKEY })
      .instruction();
    const stats = await this.d.send([ix], [mint, ownerToken], 700_000);
    n.status = "spent";
    return { exportRecord, mint: mint.publicKey, ownerToken: ownerToken.publicKey, stats };
  }
  /** Public holder burns the exported token; a fresh private note (same asset id) is minted to `to`. */
  async reenterPrivate(exportRecord: PublicKey, holder: Keypair, holderToken: PublicKey, opening: Omit<NoteOpening, "div" | "blind">, to: ShieldedAddress) {
    const er = await this.d.program.account.exportRecord.fetch(exportRecord);
    const col = await this.d.program.account.collection.fetch(er.collection);
    const policy = fromBe(Uint8Array.from(col.policyHash));
    const n: NoteOpening = { ...opening, div: to.div, blind: randomFe(), wmask: col.ownerWriteMask, dmask: col.discloseMask, polVer: col.policyVersion };
    const w = mintWitness({ domain: this.d.domain, coll: n.coll, policy, schema: n.schema, asset: n.asset, recipient: to.ownerPk, blind: n.blind, ownerCommit: H.ownerCommit(n.fields, n.osalt), ruleCommit: n.ruleCommit, kind: 0 });
    if (w.inputs.schema !== BigInt(n.schema) || n.version !== 1) throw new SealedError("InvalidReentry", "re-entry restarts at state version 1");
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, sealToOwner(to.viewPub, encodeNote(n), this.d.domain, RECORD_KIND.NOTE));
    const p = await prove("mint", w.inputs);
    const ix = await this.d.program.methods.reenterPrivate({ verifierVersion: VERIFIER_VERSION, proof: p.proof, schemaIndex: n.schema, leaf: b32(w.leaf) })
      .accountsPartial({ collection: er.collection, schema: this.d.pda.schema(er.collection, n.schema), exportRecord, mint: er.publicAsset, holderToken, holder: holder.publicKey, record, tokenProgram: TOKEN_PROGRAM_ID })
      .instruction();
    return this.d.send([ix], [holder], 500_000);
  }

  // --------------------------------------------------------------- seal / unseal (external Core assets)
  /**
   * sealCore: move a Metaplex Core asset from `owner`'s public wallet into the program vault and receive a
   * private note for it (to this wallet, or `opts.to`). `wrapCollection` is the Nocturne collection that wraps
   * the asset's Core collection. The owner wallet signs (it is public: the asset leaves it on chain); the relayer
   * pays. `providerPub` seals the (unused, zero) rule fields like any other note.
   */
  async sealCore(owner: TxSigner, coreAsset: PublicKey, wrapCollection: PublicKey, providerPub: Uint8Array,
    opts: { to?: ShieldedAddress; schema?: number; ownerFields?: bigint[] } = {}) {
    this.d.requireLoaded();
    const info = await this.d.connection.getAccountInfo(coreAsset, "confirmed");
    const core = decodeCoreAsset(info);
    if (!core) throw new SealedError("NotCoreAsset", "not a Metaplex Core asset");
    if (!core.owner.equals(owner.publicKey)) throw new SealedError("Unauthorised", "owner does not hold this asset");
    const wrap = await this.d.program.account.wrapConfig.fetch(this.d.pda.wrap(wrapCollection));
    if (!core.collection || !core.collection.equals(wrap.coreCollection)) throw new SealedError("WrongCoreCollection", "asset is not in the wrapped Core collection");
    const col = await this.d.program.account.collection.fetch(wrapCollection);
    const to = opts.to ?? this.address(); const schema = opts.schema ?? 0;
    const fields = opts.ownerFields ?? [0n, 0n, 0n, 0n, 0n, 0n]; const zero = [0n, 0n, 0n, 0n, 0n, 0n];
    const coll = fromBe(Uint8Array.from(col.collectionId)), policy = fromBe(Uint8Array.from(col.policyHash));
    const rsalt = randomFe();
    const n: NoteOpening = { collection: wrapCollection, coll, asset: coreAssetId(coreAsset), div: to.div, blind: randomFe(), wmask: col.ownerWriteMask, dmask: col.discloseMask,
      polVer: col.policyVersion, schema, version: 1, fields, osalt: randomFe(), ruleCommit: H.ruleCommit(zero, rsalt), ruleBlob: sealRuleFields(providerPub, coll, schema, zero, rsalt) };
    const w = mintWitness({ domain: this.d.domain, coll, policy, schema, asset: n.asset, recipient: to.ownerPk, blind: n.blind, ownerCommit: H.ownerCommit(n.fields, n.osalt), ruleCommit: n.ruleCommit, kind: 0 });
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, sealToOwner(to.viewPub, encodeNote(n), this.d.domain, RECORD_KIND.NOTE));
    const p = await prove("mint", w.inputs);
    const ix = await this.d.program.methods.sealCore({ verifierVersion: VERIFIER_VERSION, proof: p.proof, schemaIndex: schema, leaf: b32(w.leaf) })
      .accountsPartial({ collection: wrapCollection, schema: this.d.pda.schema(wrapCollection, schema), wrap: this.d.pda.wrap(wrapCollection), sealRecord: this.d.pda.seal(coreAsset),
        coreAsset, coreCollection: wrap.coreCollection, vault: this.d.pda.coreVault(), owner: owner.publicKey, payer: this.d.relayer.publicKey, record, coreProgram: MPL_CORE_ID })
      .instruction();
    const stats = await this.d.send([ix], [owner], 400_000);
    return { asset: n.asset, leaf: w.leaf, record, proveMs: p.ms, stats };
  }

  /**
   * unsealCore: spend the note and have the vault hand the Core asset to `recipient` (a public wallet).
   * If a permanent delegate already took the asset out of the vault, the note is still consumed and the
   * result says `delivered: false` (check sealStatus first).
   */
  async unsealCore(n: OwnedNote, coreAsset: PublicKey, recipient: PublicKey) {
    if (n.opening.asset !== coreAssetId(coreAsset)) throw new SealedError("InvalidActionInput", "note does not hold this Core asset");
    const wrap = await this.d.program.account.wrapConfig.fetch(this.d.pda.wrap(n.opening.collection));
    const ctx = C.ctxCoreUnseal(this.d.domain, recipient, coreAsset);
    const s = await this.spend(n, { ctx, revealColl: true, revealAsset: true });
    const ix = await this.d.program.methods.unsealCore(s.args as any)
      .accountsPartial({ nullifier: this.d.pda.nullifier(s.w.nf), collection: n.opening.collection, wrap: this.d.pda.wrap(n.opening.collection), sealRecord: this.d.pda.seal(coreAsset),
        coreAsset, coreCollection: wrap.coreCollection, vault: this.d.pda.coreVault(), recipient, payer: this.d.relayer.publicKey, coreProgram: MPL_CORE_ID })
      .instruction();
    const stats = await this.d.send([ix], [], 600_000);
    n.status = "spent";
    const after = decodeCoreAsset(await this.d.connection.getAccountInfo(coreAsset, "confirmed"));
    return { delivered: !!after && after.owner.equals(recipient), stats };
  }

  // --------------------------------------------------------------- backup / restore / rotation
  /** backUpWallet: password-encrypted seed (scrypt N=2^15 + XChaCha20-Poly1305). Notes are re-derived by rescanning. */
  backup(password: string): string {
    const salt = randomBytes(16); const nonce = randomBytes(24);
    const key = scrypt(te.encode(password), salt, { N: 2 ** 15, r: 8, p: 1, dkLen: 32 });
    const ct = xchacha20poly1305(key, nonce, te.encode("NSA/backup/v1")).encrypt(this.keys.seed);
    return JSON.stringify({ v: 1, kdf: "scrypt", N: 32768, r: 8, p: 1, salt: Buffer.from(salt).toString("base64"), nonce: Buffer.from(nonce).toString("base64"), ct: Buffer.from(ct).toString("base64"), check: Buffer.from(sha256(this.keys.view.publicKey)).toString("hex").slice(0, 16) });
  }
  /** restoreWallet on a clean client: decrypt seed, then rescan the chain. */
  static async restore(d: Deployment, backup: string, password: string): Promise<OwnerWallet> {
    const b = JSON.parse(backup);
    if (b.v !== 1 || b.kdf !== "scrypt") throw new SealedError("BackupFormat", "unsupported backup format");
    const key = scrypt(te.encode(password), Buffer.from(b.salt, "base64"), { N: b.N, r: b.r, p: b.p, dkLen: 32 });
    let seed: Uint8Array;
    try { seed = xchacha20poly1305(key, Buffer.from(b.nonce, "base64"), te.encode("NSA/backup/v1")).decrypt(Buffer.from(b.ct, "base64")); }
    catch { throw new SealedError("BackupDecrypt", "wrong password or corrupted backup"); }
    const w = new OwnerWallet(d, new ShieldedKeys(seed));
    if (Buffer.from(sha256(w.keys.view.publicKey)).toString("hex").slice(0, 16) !== b.check) throw new SealedError("BackupDecrypt", "backup integrity check failed");
    await w.sync();
    return w;
  }
  /** rotateKeys: move every live note to a new seed's address. Old keys keep only what they already saw. */
  async rotateTo(next: ShieldedKeys) {
    const moved = [];
    for (const n of this.live()) { await this.sync(); const cur = this.notes.find((x) => x.cm === n.cm)!; moved.push(await this.transfer(cur, next.invoice())); }
    return moved;
  }
}
