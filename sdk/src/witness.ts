import { SealedError } from "./errors.ts";
// Witness construction for MINT / CLAIM / SPEND. Every public value the program recomputes is derived
// here with the same formulas, so a mismatch fails locally before submission.
import { TREE_DEPTH } from "./constants.ts";
import { Fe, randomFe } from "./field.ts";
import * as H from "./hash.ts";
import { NoteOpening } from "./payload.ts";
import { ShieldedKeys } from "./keys.ts";

export interface NoteDerived { policy: Fe; ownerCommit: Fe; state: Fe; partial: Fe; cm: Fe }
export function deriveNote(domain: Fe, n: NoteOpening, ownerPk: Fe): NoteDerived {
  const policy = H.policyHash(n.coll, n.wmask, n.dmask, n.polVer);
  const oc = H.ownerCommit(n.fields, n.osalt);
  const state = H.stateHash(n.schema, n.version, oc, n.ruleCommit);
  const partial = H.partialNote(domain, n.coll, n.asset, ownerPk, policy, n.blind);
  return { policy, ownerCommit: oc, state, partial, cm: H.noteCommit(partial, state) };
}

export function mintWitness(p: { domain: Fe; coll: Fe; policy: Fe; schema: number; asset: Fe; recipient: Fe; blind: Fe; ownerCommit: Fe; ruleCommit: Fe; kind: 0 | 1 }) {
  const state = H.stateHash(p.schema, 1, p.ownerCommit, p.ruleCommit);
  const mk = H.marker(p.domain, p.coll, p.asset);
  const leaf = p.kind === 0 ? H.noteCommit(H.partialNote(p.domain, p.coll, p.asset, p.recipient, p.policy, p.blind), state)
    : H.entitlementLeaf(p.domain, p.coll, p.asset, p.policy, state, p.recipient);
  return {
    inputs: { domain: p.domain, coll: p.coll, policy: p.policy, schema: BigInt(p.schema), marker: mk, leaf, kind: BigInt(p.kind),
      asset: p.asset, recipient: p.recipient, blind: p.blind, owner_commit: p.ownerCommit, rule_commit: p.ruleCommit },
    marker: mk, leaf, state,
  };
}

export function claimWitness(p: { domain: Fe; root: Fe; ctx: Fe; secret: Fe; ent: { coll: Fe; asset: Fe; policy: Fe; state: Fe }; leafIndex: number; path: Fe[]; ownerPk: Fe; blind: Fe }) {
  const cnf = H.claimNullifier(p.secret);
  const out = H.noteCommit(H.partialNote(p.domain, p.ent.coll, p.ent.asset, p.ownerPk, p.ent.policy, p.blind), p.ent.state);
  return {
    inputs: { domain: p.domain, root: p.root, cnf, out, ctx: p.ctx, secret: p.secret, coll: p.ent.coll, asset: p.ent.asset, policy: p.ent.policy,
      state: p.ent.state, leaf_index: BigInt(p.leafIndex), path: p.path, owner: p.ownerPk, blind: p.blind },
    cnf, out,
  };
}

export interface SpendOutput { ownerPk: Fe; blind: Fe }
export interface SpendRequest {
  domain: Fe; root: Fe; ctx: Fe; keys: ShieldedKeys; note: NoteOpening; leafIndex: number; path: Fe[];
  outA?: SpendOutput & { fieldsNew?: bigint[]; osaltNew?: Fe; wmask?: number };
  outB?: SpendOutput;
  revealColl?: boolean; revealAsset?: boolean;
  pred?: { sel: number; min: bigint };
  disclose?: number; // mask
  scope?: Fe;
  pbBlind?: Fe;
}
export function spendWitness(r: SpendRequest) {
  if (r.path.length !== TREE_DEPTH) throw new Error("path length");
  const n = r.note;
  const pkIn = r.keys.ownerPk(n.div);
  const d = deriveNote(r.domain, n, pkIn);
  const nf = H.nullifier(r.keys.nk, d.cm);
  const wmask = r.outA?.wmask ?? 0;
  const fieldsNew = r.outA?.fieldsNew ?? n.fields;
  const osaltNew = r.outA?.osaltNew ?? n.osalt;
  for (let i = 0; i < 6; i++) if (!((wmask >> i) & 1) && fieldsNew[i] !== n.fields[i]) throw new SealedError("PolicyViolation", `owner field ${i} is not writable under this asset's policy`);
  if ((wmask & ~n.wmask) !== 0) throw new SealedError("PolicyViolation", "this asset's policy does not allow the owner to write these fields");
  const stateA = wmask === 0 ? d.state : H.stateHash(n.schema, n.version + 1, H.ownerCommit(fieldsNew, osaltNew), n.ruleCommit);
  const a = r.outA ?? { ownerPk: 0n, blind: 0n };
  const b = r.outB ?? { ownerPk: 0n, blind: 0n };
  const partialA = H.partialNote(r.domain, n.coll, n.asset, a.ownerPk, d.policy, a.blind);
  const outA = r.outA ? H.noteCommit(partialA, stateA) : 0n;
  const outB = r.outB ? H.noteCommit(H.partialNote(r.domain, n.coll, n.asset, b.ownerPk, d.policy, b.blind), d.state) : 0n;
  const pbBlind = r.pbBlind ?? randomFe();
  const provBind = H.provBind(r.ctx, partialA, d.state, n.asset, n.coll, pbBlind);
  const predSel = r.pred?.sel ?? 6, predMin = r.pred?.min ?? 0n;
  const dmask = r.disclose ?? 0;
  if ((dmask & ~n.dmask) !== 0) throw new SealedError("PolicyViolation", "this asset's policy does not allow disclosing these fields");
  const disc = H.disclosureHash(dmask, n.fields);
  const scope = r.scope ?? 0n;
  const ctxNf = H.contextNullifier(n.asset, scope);
  const pub = {
    domain: r.domain, root: r.root, nf, out_a: outA, out_b: outB, ctx: r.ctx, coll_pub: r.revealColl ? n.coll : 0n, asset_pub: r.revealAsset ? n.asset : 0n,
    prov_bind: provBind, pred_sel: BigInt(predSel), pred_min: predMin, disc, wmask: BigInt(wmask), scope, ctx_nf: ctxNf,
  };
  const inputs = {
    ...pub,
    spend_sk: r.keys.spendSk, div_in: n.div, coll: n.coll, asset: n.asset, blind_in: n.blind,
    pol_wmask: BigInt(n.wmask), pol_dmask: BigInt(n.dmask), pol_ver: BigInt(n.polVer),
    schema: BigInt(n.schema), version: BigInt(n.version), f: n.fields, osalt: n.osalt, rule_commit: n.ruleCommit,
    leaf_index: BigInt(r.leafIndex), path: r.path,
    a_en: r.outA ? 1n : 0n, pk_a: a.ownerPk, blind_a: a.blind, b_en: r.outB ? 1n : 0n, pk_b: b.ownerPk, blind_b: b.blind,
    f_new: fieldsNew, osalt_new: osaltNew, pb_blind: pbBlind, disc_mask: BigInt(dmask),
  };
  return { inputs, nf, outA, outB, provBind, pbBlind, partialA, stateIn: d.state, stateA, derived: d, ctxNf, disc };
}

// ---------------------------------------------------------------- shielded SOL (VSPEND)
/** A value note the wallet can spend. */
export interface ValueNote { amount: bigint; div: Fe; blind: Fe; leafIndex: number; cm: Fe }
export interface ValueOutput { amount: bigint; ownerPk: Fe; blind: Fe }
export interface VSpendRequest {
  domain: Fe; root: Fe; ctx: Fe; keys: ShieldedKeys;
  inputs: { note: ValueNote; path: Fe[] }[];   // 0..2
  outputs: ValueOutput[];                        // 0..2
  pubIn?: bigint; pubOut?: bigint;
}
const U64 = (1n << 64n) - 1n;
export function vspendWitness(r: VSpendRequest) {
  if (r.inputs.length > 2 || r.outputs.length > 2) throw new SealedError("InvalidActionInput", "at most two value inputs and two outputs");
  const pubIn = r.pubIn ?? 0n, pubOut = r.pubOut ?? 0n;
  for (const v of [pubIn, pubOut, ...r.inputs.map((i) => i.note.amount), ...r.outputs.map((o) => o.amount)]) if (v < 0n || v > U64) throw new SealedError("InvalidActionInput", "amount out of u64 range");
  const sumIn = r.inputs.reduce((a, i) => a + i.note.amount, 0n) + pubIn, sumOut = r.outputs.reduce((a, o) => a + o.amount, 0n) + pubOut;
  if (sumIn !== sumOut) throw new SealedError("InsufficientFunds", `shielded balance mismatch: in ${sumIn} != out ${sumOut}`);
  const zeroPath = () => Array(TREE_DEPTH).fill(0n);
  const ins = [0, 1].map((i) => r.inputs[i]);
  const outs = [0, 1].map((i) => r.outputs[i]);
  const nfs = ins.map((x) => {
    if (!x) return 0n;
    if (x.path.length !== TREE_DEPTH) throw new Error("path length");
    const cm = H.vnoteCommit(r.domain, x.note.amount, r.keys.ownerPk(x.note.div), x.note.blind);
    if (cm !== x.note.cm) throw new SealedError("InvalidActionInput", "value note opening does not match its commitment");
    return H.vnullifier(r.keys.nk, cm);
  });
  if (nfs[0] !== 0n && nfs[0] === nfs[1]) throw new SealedError("InvalidActionInput", "the same value note cannot be spent twice");
  const cms = outs.map((o) => (o ? H.vnoteCommit(r.domain, o.amount, o.ownerPk, o.blind) : 0n));
  const inputs = {
    domain: r.domain, root: r.root, nf0: nfs[0], nf1: nfs[1], out0: cms[0], out1: cms[1], pub_in: pubIn, pub_out: pubOut, ctx: r.ctx,
    spend_sk: r.keys.spendSk,
    in_en: ins.map((x) => (x ? 1n : 0n)), in_amt: ins.map((x) => x?.note.amount ?? 0n), in_div: ins.map((x) => x?.note.div ?? 0n),
    in_blind: ins.map((x) => x?.note.blind ?? 0n), in_idx: ins.map((x) => BigInt(x?.note.leafIndex ?? 0)), in_path: ins.map((x) => x?.path ?? zeroPath()),
    out_en: outs.map((o) => (o ? 1n : 0n)), out_amt: outs.map((o) => o?.amount ?? 0n), out_pk: outs.map((o) => o?.ownerPk ?? 0n), out_blind: outs.map((o) => o?.blind ?? 0n),
  };
  return { inputs, nfs, outs: cms };
}
