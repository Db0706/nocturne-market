import type { TxSigner } from "./relayer.ts";
// Shielded SOL purse: value notes in the shared note tree. Lets a holder stake, bid, buy and get paid
// without any transaction naming their wallet. Only deposit (wallet -> pool) and withdraw (pool -> address)
// touch a public address; see docs/PRIVACY.md for what stays visible.
//
// Key material is the same seed as the asset wallet. Every one-time key is derived from the seed so a
// restore from backup finds everything again:
//   inbox k          div = h2f("NSA/inbox/v1", seed, k)        (gap limit INBOX_GAP)
//   ticket refund    div = h2f("NSA/tkt-refund/v1", seed, nf0)  (nf0 = the ticket's first spent value note)
import { Keypair, PublicKey, type TransactionInstruction } from "@solana/web3.js";
import { Deployment, b32, bn } from "./deployment.ts";
import { RECORD_KIND, RECORD_STATUS, VERIFIER_VERSION } from "./constants.ts";
import { Fe, fromBe, h2f, randomFe, toBe32, u64le, equalBytes } from "./field.ts";
import * as H from "./hash.ts";
import * as C from "./ctx.ts";
import { ShieldedKeys, ShieldedAddress } from "./keys.ts";
import { PT, decodeVNote, encodeVNote, openAsOwner, sealToOwner } from "./payload.ts";
import { ValueNote, ValueOutput, vspendWitness } from "./witness.ts";
import { prove } from "./proof.ts";
import { LocalTree } from "./tree.ts";
import { SealedError } from "./errors.ts";
import type { SendStats } from "./relayer.ts";

const te = new TextEncoder();
const INBOX_GAP = 20;
const VMINT = te.encode("NSA/vmint");

export type VNoteStatus = "live" | "spent" | "pending";
export interface OwnedValueNote extends ValueNote { nf: Fe; record: PublicKey; status: VNoteStatus; source: "transfer" | "inbox" | "ticket-refund" }
export interface InboxInfo { index: number; address: PublicKey; ownerPk: Fe; claimable: bigint }

/** What the asset wallet needs from a purse to fund an action privately (see OwnerWallet.joinSession etc.). */
export interface ShieldedFunding {
  readonly kind: "shielded";
  /** Lock exactly `amount` lamports from the purse into a ticket for (target, bind); returns the ticket address. */
  ticketFor(target: PublicKey, bind: Uint8Array, amount: bigint): Promise<PublicKey>;
  /** A fresh program-owned payout address that only this purse can turn into a note. */
  inbox(): Promise<PublicKey>;
}

/** Split a key into the (hi, lo) field pair the program uses (crypto.rs split_key). */
function splitKey(k: PublicKey): [Fe, Fe] { const b = k.toBytes(); return [fromBe(b.subarray(0, 16)), fromBe(b.subarray(16))]; }

export class ShieldedPurse implements ShieldedFunding {
  readonly kind = "shielded" as const;
  notes: OwnedValueNote[] = [];
  inboxes: InboxInfo[] = [];
  tree = new LocalTree();
  private nextInbox = 0;
  /** Ticket refund keys we know about without a rescan: ticket -> refund div. */
  private ticketRefunds = new Map<string, Fe>();
  /** Fee the purse offers a relayer on withdrawals (lamports). */
  withdrawFee = 0n;

  constructor(readonly d: Deployment, readonly keys: ShieldedKeys) {}
  /** Each record's payload is trial-decrypted once (payloads never change). */
  private opened = new Map<string, ReturnType<typeof openAsOwner>>();

  // ------------------------------------------------------------------ keys
  private inboxDiv(k: number): Fe { return h2f(te.encode("NSA/inbox/v1"), this.keys.seed, u64le(k)); }
  private refundDiv(nf0: Fe): Fe { return h2f(te.encode("NSA/tkt-refund/v1"), this.keys.seed, toBe32(nf0)); }
  inboxAt(k: number): { address: PublicKey; ownerPk: Fe; div: Fe } {
    const div = this.inboxDiv(k); const ownerPk = this.keys.ownerPk(div);
    return { address: this.d.pda.inbox(ownerPk), ownerPk, div };
  }

  balance(): bigint { return this.live().reduce((a, n) => a + n.amount, 0n); }
  pendingPayouts(): bigint { return this.inboxes.reduce((a, i) => a + i.claimable, 0n); }
  live(): OwnedValueNote[] { return this.notes.filter((n) => n.status === "live"); }

  // ------------------------------------------------------------------ discovery
  /** Rescan: value notes sent to us (encrypted records), program-minted notes (inbox claims, ticket refunds), inbox balances. */
  async sync() {
    this.d.requireLoaded();
    const { tree, records } = await this.d.syncTree();
    this.tree = tree;
    const dom = this.d.domain;
    // Inboxes: walk the derived sequence until INBOX_GAP consecutive unopened ones.
    const inboxes: InboxInfo[] = []; const byAddr = new Map<string, { ownerPk: Fe; div: Fe }>();
    for (let k = 0, gap = 0; gap < INBOX_GAP; k += INBOX_GAP) {
      const batch = Array.from({ length: INBOX_GAP }, (_, i) => ({ k: k + i, ...this.inboxAt(k + i) }));
      const infos = await this.d.connection.getMultipleAccountsInfo(batch.map((b) => b.address), "confirmed");
      gap = 0;
      for (let i = 0; i < batch.length; i++) {
        const b = batch[i]; byAddr.set(b.address.toBase58(), { ownerPk: b.ownerPk, div: b.div });
        if (!infos[i]) { gap++; continue; }
        gap = 0;
        const rent = BigInt(await this.d.connection.getMinimumBalanceForRentExemption(infos[i]!.data.length));
        inboxes.push({ index: b.k, address: b.address, ownerPk: b.ownerPk, claimable: BigInt(infos[i]!.lamports) - rent });
      }
    }
    this.inboxes = inboxes;
    this.nextInbox = Math.max(this.nextInbox, inboxes.length ? inboxes[inboxes.length - 1].index + 1 : 0);

    const notes: OwnedValueNote[] = []; const minted: typeof records = [];
    for (const r of records) {
      if (r.kind !== RECORD_KIND.NOTE || (r.status !== RECORD_STATUS.BOUND && r.status !== RECORD_STATUS.COMMITTED)) continue;
      const status: VNoteStatus = r.status === RECORD_STATUS.COMMITTED ? "live" : "pending";
      if (r.payload.length === 49 && equalBytes(r.payload.subarray(0, 9), VMINT)) { minted.push(r); continue; }
      const a = r.address.toBase58(); let o = this.opened.get(a);
      if (!o) { o = openAsOwner(this.keys.view, r.payload, dom, RECORD_KIND.NOTE); this.opened.set(a, o); }
      if (!o.ok || o.plaintext[0] !== PT.VNOTE) continue;
      const v = decodeVNote(o.plaintext);
      const cm = H.vnoteCommit(dom, v.amount, this.keys.ownerPk(v.div), v.blind);
      if (cm !== r.cm) continue;
      notes.push({ ...v, cm, leafIndex: r.leafIndex, nf: H.vnullifier(this.keys.nk, cm), record: r.address, status, source: "transfer" });
    }
    // Program-minted notes: blinding = H(VBLIND, source, leaf index) is public; only the owner key is ours.
    const spentNow = await this.d.nullifierSpent(notes.map((n) => n.nf));
    const refundCands = new Map(this.ticketRefunds);
    const tryMinted = (owners: () => Iterable<{ ownerPk: Fe; div: Fe; kind: OwnedValueNote["source"] }>) => {
      for (const r of minted) {
        if (notes.some((n) => n.record.equals(r.address))) continue;
        const source = new PublicKey(r.payload.subarray(9, 41));
        const amount = new DataView(r.payload.buffer, r.payload.byteOffset + 41, 8).getBigUint64(0, true);
        const [hi, lo] = splitKey(source);
        const blind = H.vblind(hi, lo, BigInt(r.leafIndex));
        for (const o of owners.call(null)) {
          if (H.vnoteCommit(dom, amount, o.ownerPk, blind) !== r.cm) continue;
          notes.push({ amount, div: o.div, blind, cm: r.cm, leafIndex: r.leafIndex, nf: H.vnullifier(this.keys.nk, r.cm), record: r.address,
            status: r.status === RECORD_STATUS.COMMITTED ? "live" : "pending", source: o.kind });
          break;
        }
      }
    };
    tryMinted(() => [...byAddr.values()].map((x) => ({ ...x, kind: "inbox" as const })));
    // Ticket refunds: the refund key derives from the ticket's first spent input, so iterate to a fixed point.
    for (let round = 0; round < 8; round++) {
      const before = notes.length;
      const spent = await this.d.nullifierSpent(notes.map((n) => n.nf));
      for (const [i, n] of notes.entries()) if (spent[i]) { const div = this.refundDiv(n.nf); refundCands.set(n.nf.toString(), div); }
      tryMinted(() => [...refundCands.values()].map((div) => ({ div, ownerPk: this.keys.ownerPk(div), kind: "ticket-refund" as const })));
      if (notes.length === before) break;
    }
    const spent = await this.d.nullifierSpent(notes.map((n) => n.nf));
    notes.forEach((n, i) => { if (spent[i]) n.status = "spent"; });
    void spentNow;
    this.notes = notes;
    return { balance: this.balance(), notes: notes.length, inboxes: inboxes.length, pendingPayouts: this.pendingPayouts() };
  }

  // ------------------------------------------------------------------ core spend
  private async record(to: { div: Fe; viewPub: Uint8Array } | null, amount: bigint) {
    const me = to ?? this.keys.invoice();
    const blind = randomFe();
    const payload = sealToOwner(me.viewPub, encodeVNote({ amount, div: me.div, blind }), this.d.domain, RECORD_KIND.NOTE);
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, payload);
    return { record, payload, out: { amount, ownerPk: (me as ShieldedAddress).ownerPk ?? this.keys.ownerPk(me.div), blind } as ValueOutput };
  }

  /** Up to two live notes covering `amount`, merging small notes first when two are not enough. */
  private async pick(amount: bigint): Promise<OwnedValueNote[]> {
    for (let guard = 0; guard < 16; guard++) {
      const live = this.live().sort((a, b) => (a.amount < b.amount ? -1 : 1));
      const one = live.find((n) => n.amount >= amount);
      if (one) return [one];
      for (let i = live.length - 1; i > 0; i--) for (let j = i - 1; j >= 0; j--) if (live[i].amount + live[j].amount >= amount) return [live[i], live[j]];
      if (live.reduce((a, n) => a + n.amount, 0n) < amount) throw new SealedError("InsufficientFunds", `shielded balance ${this.balance()} < ${amount}`);
      await this.merge(live[0], live[1]);
    }
    throw new SealedError("InsufficientFunds", "could not assemble inputs");
  }

  private async vspend(p: { inputs: OwnedValueNote[]; outputs: { to: { div: Fe; viewPub: Uint8Array; ownerPk?: Fe } | null; amount: bigint }[]; pubIn?: bigint; pubOut?: bigint; ctx: (r0?: Uint8Array, r1?: Uint8Array) => Fe }) {
    const outs = p.outputs.filter((o) => o.amount > 0n);
    const recs = [];
    for (const o of outs) recs.push(await this.record(o.to, o.amount));
    const ctx = p.ctx(recs[0] ? C.payloadHash(recs[0].payload) : undefined, recs[1] ? C.payloadHash(recs[1].payload) : undefined);
    const root = this.tree.root();
    const w = vspendWitness({ domain: this.d.domain, root, ctx, keys: this.keys, inputs: p.inputs.map((n) => ({ note: n, path: this.tree.path(n.leafIndex) })),
      outputs: recs.map((r) => r.out), pubIn: p.pubIn, pubOut: p.pubOut });
    const pr = await prove("vspend", w.inputs);
    w.nfs.forEach((nf) => nf !== 0n && this.d.hint(this.d.pda.nullifier(nf), "NullifierSpent"));
    const args = { verifierVersion: VERIFIER_VERSION, proof: pr.proof, root: b32(root), nf: w.nfs.map(b32), out: w.outs.map(b32) };
    const accts = {
      nf0: w.nfs[0] !== 0n ? this.d.pda.nullifier(w.nfs[0]) : null, nf1: w.nfs[1] !== 0n ? this.d.pda.nullifier(w.nfs[1]) : null,
      rec0: recs[0]?.record ?? null, rec1: recs[1]?.record ?? null,
    };
    const done = (stats: SendStats) => {
      for (const n of p.inputs) n.status = "spent";
      return { stats, proveMs: pr.ms, nfs: w.nfs, outs: w.outs };
    };
    return { args, accts, done, nf0: w.nfs[0], nfs: w.nfs };
  }

  /** Send a spend of our notes. If the reply is lost, the chain settles it: these nullifiers can only be used by this spend, so
   *  once they exist it landed. Without this, a finished payment could be reported as failed and be made twice. */
  private async sendSpend(ix: TransactionInstruction, nfs: Fe[]): Promise<SendStats> {
    try { return await this.d.send([ix], [], 600_000); }
    catch (e) {
      // Answers from the chain itself (refused, already spent elsewhere…) are final; only a missing answer is in doubt.
      if (!(e instanceof SealedError) || !["RelayerUnavailable", "Unknown", "Timeout"].includes(e.code)) throw e;
      const used = nfs.filter((n) => n !== 0n);
      for (let i = 0; used.length && i < 8; i++) {
        await new Promise((ok) => setTimeout(ok, 1500));
        if ((await this.d.nullifierSpent(used).catch(() => [false])).every(Boolean)) return { signature: "", txBytes: 0, ms: 0 }; // landed; its signature was in the lost reply
      }
      throw e;
    }
  }

  // ------------------------------------------------------------------ public edges
  /** Wallet -> pool. The depositing wallet and amount are public; the notes it creates are not. */
  async deposit(from: TxSigner, amount: bigint, screener?: TxSigner) {
    if (this.tree.size === 0) await this.sync(); // the proof needs a recent tree root, even with nothing to spend
    const v = await this.vspend({ inputs: [], outputs: [{ to: null, amount }], pubIn: amount, ctx: (r0, r1) => C.ctxVDeposit(this.d.domain, from.publicKey, amount, r0, r1) });
    const ix = await this.d.program.methods.shieldDeposit(v.args as any, bn(amount))
      .accountsPartial({ pool: this.d.pda.pool(), depositor: from.publicKey, screener: screener?.publicKey ?? null, rec0: v.accts.rec0, rec1: v.accts.rec1 }).instruction();
    const r = v.done(await this.d.send([ix], screener ? [from, screener] : [from], 600_000));
    await this.sync();
    return r;
  }

  /** Pool -> any address (a fresh wallet, an exchange…). The destination and amount are public. */
  async withdraw(to: PublicKey, amount: bigint, fee: bigint = this.withdrawFee) {
    const inputs = await this.pick(amount);
    const total = inputs.reduce((a, n) => a + n.amount, 0n);
    const payer = this.d.relayer.publicKey;
    const v = await this.vspend({ inputs, outputs: [{ to: null, amount: total - amount }], pubOut: amount, ctx: (r0, r1) => C.ctxVWithdraw(this.d.domain, to, amount, payer, fee, r0, r1) });
    const ix = await this.d.program.methods.shieldWithdraw(v.args as any, bn(amount), bn(fee))
      .accountsPartial({ pool: this.d.pda.pool(), ...v.accts, recipient: to, payer }).instruction();
    const r = v.done(await this.sendSpend(ix, v.nfs));
    await this.sync();
    return r;
  }

  // ------------------------------------------------------------------ private moves
  /** Pay another shielded address. Nothing public but nullifiers and commitments. */
  async send(to: ShieldedAddress, amount: bigint) {
    const inputs = await this.pick(amount);
    const total = inputs.reduce((a, n) => a + n.amount, 0n);
    const v = await this.vspend({ inputs, outputs: [{ to, amount }, { to: null, amount: total - amount }], ctx: (r0, r1) => C.ctxVTransfer(this.d.domain, r0, r1) });
    const ix = await this.d.program.methods.shieldTransfer(v.args as any).accountsPartial({ ...v.accts, payer: this.d.relayer.publicKey }).instruction();
    const r = v.done(await this.sendSpend(ix, v.nfs));
    await this.sync();
    return r;
  }

  private async merge(a: OwnedValueNote, b: OwnedValueNote) {
    const v = await this.vspend({ inputs: [a, b], outputs: [{ to: null, amount: a.amount + b.amount }], ctx: (r0, r1) => C.ctxVTransfer(this.d.domain, r0, r1) });
    const ix = await this.d.program.methods.shieldTransfer(v.args as any).accountsPartial({ ...v.accts, payer: this.d.relayer.publicKey }).instruction();
    v.done(await this.sendSpend(ix, v.nfs));
    await this.sync();
  }

  // ------------------------------------------------------------------ tickets and inboxes (ShieldedFunding)
  async ticketFor(target: PublicKey, bind: Uint8Array, amount: bigint, ttlSecs = 3600): Promise<PublicKey> {
    const inputs = await this.pick(amount);
    const total = inputs.reduce((a, n) => a + n.amount, 0n);
    const nf0 = H.vnullifier(this.keys.nk, inputs[0].cm);
    const refundDiv = this.refundDiv(nf0); const refundPk = this.keys.ownerPk(refundDiv);
    const expiry = BigInt(Math.floor(Date.now() / 1000) + ttlSecs);
    const ticket = this.d.hint(this.d.pda.ticket(target, bind), "TicketExists");
    const v = await this.vspend({ inputs, outputs: [{ to: null, amount: total - amount }], pubOut: amount,
      ctx: (r0, r1) => C.ctxVTicket(this.d.domain, target, bind, amount, refundPk, expiry, r0, r1) });
    const ix = await this.d.program.methods.shieldTicket(v.args as any, { target, bind: Array.from(bind), amount: bn(amount), refundPk: b32(refundPk), expiry: bn(expiry) })
      .accountsPartial({ pool: this.d.pda.pool(), ticket, ...v.accts, payer: this.d.relayer.publicKey }).instruction();
    v.done(await this.sendSpend(ix, v.nfs));
    this.ticketRefunds.set(nf0.toString(), refundDiv);
    await this.sync();
    return ticket;
  }

  /** After expiry, an unused ticket's SOL comes back as a note (permissionless; anyone may crank it). */
  async reclaimTicket(ticket: PublicKey) {
    const t = await this.d.program.account.ticket.fetch(ticket);
    const amount = BigInt(t.amount.toString());
    const { record } = await this.d.createRecord(RECORD_KIND.NOTE, C.vmintPayload(ticket, amount));
    const ix = await this.d.program.methods.reclaimTicket().accountsPartial({ pool: this.d.pda.pool(), ticket, ticketPayer: t.payer, record }).instruction();
    const stats = await this.d.send([ix], [], 400_000);
    await this.sync();
    return stats;
  }

  /** A fresh payout address (opens it on chain through the relayer). Use it as seat payout, bid refund, sale proceeds. */
  async inbox(): Promise<PublicKey> {
    const k = this.nextInbox++;
    const ib = this.inboxAt(k);
    if (!(await this.d.connection.getAccountInfo(ib.address, "confirmed"))) {
      const ix = await this.d.program.methods.openInbox(b32(ib.ownerPk)).accountsPartial({ inbox: ib.address, payer: this.d.relayer.publicKey }).instruction();
      await this.d.send([ix], [], 100_000);
    }
    return ib.address;
  }

  /** Turn every inbox balance into notes (one claim per inbox with funds). */
  async claimPayouts() {
    await this.sync();
    const out = [];
    for (const ib of this.inboxes) {
      if (ib.claimable <= 0n) continue;
      const { record } = await this.d.createRecord(RECORD_KIND.NOTE, C.vmintPayload(ib.address, ib.claimable));
      const ix = await this.d.program.methods.claimInbox(bn(ib.claimable)).accountsPartial({ pool: this.d.pda.pool(), inbox: ib.address, record }).instruction();
      out.push({ inbox: ib.address, amount: ib.claimable, stats: await this.d.send([ix], [], 300_000) });
    }
    await this.sync();
    return out;
  }
}
