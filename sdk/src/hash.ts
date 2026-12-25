import * as P from "poseidon-lite";
import { DOM } from "./constants.ts";
import { Fe, assertField, fromBe, h2f } from "./field.ts";

const FNS: Record<number, (x: bigint[]) => bigint> = {
  1: P.poseidon1, 2: P.poseidon2, 3: P.poseidon3, 4: P.poseidon4, 5: P.poseidon5, 6: P.poseidon6, 7: P.poseidon7, 8: P.poseidon8,
  9: P.poseidon9, 10: P.poseidon10, 11: P.poseidon11, 12: P.poseidon12, 13: P.poseidon13, 14: P.poseidon14, 15: P.poseidon15, 16: P.poseidon16,
};
/** circomlib-compatible Poseidon (BN254, x^5). Matches Solana sol_poseidon Bn254X5 big-endian. */
export function poseidon(inputs: bigint[]): Fe {
  const f = FNS[inputs.length]; if (!f) throw new Error(`poseidon arity ${inputs.length}`);
  return f(inputs.map(assertField));
}
export const tagged = (tag: bigint, ...xs: bigint[]): Fe => poseidon([tag, ...xs]);

export const ownerPk = (sk: Fe, div: Fe) => tagged(DOM.PK, sk, div);
export const nullifierKey = (sk: Fe) => tagged(DOM.NK, sk);
export const policyHash = (coll: Fe, wmask: number, dmask: number, ver: number) => tagged(DOM.POLICY, coll, BigInt(wmask), BigInt(dmask), BigInt(ver));
export const partialNote = (domain: Fe, coll: Fe, asset: Fe, owner: Fe, policy: Fe, blind: Fe) => tagged(DOM.PART, domain, coll, asset, owner, policy, blind);
export const stateHash = (schema: number, version: number, ownerCommit: Fe, ruleCommit: Fe) => tagged(DOM.STATE, BigInt(schema), BigInt(version), ownerCommit, ruleCommit);
export const noteCommit = (partial: Fe, state: Fe) => tagged(DOM.NOTE, partial, state);
export const nullifier = (nk: Fe, cm: Fe) => tagged(DOM.NF, nk, cm);
/** Shielded SOL value note: H(VNOTE, domain, amount, owner_pk, blind). */
export const vnoteCommit = (domain: Fe, amount: bigint, owner: Fe, blind: Fe) => tagged(DOM.VNOTE, domain, amount, owner, blind);
export const vnullifier = (nk: Fe, cm: Fe) => tagged(DOM.VNF, nk, cm);
/** Blind of a value note the PROGRAM creates (payouts/refunds): H(VBLIND, seed_hi, seed_lo, index). Public by design. */
export const vblind = (seedHi: Fe, seedLo: Fe, index: bigint) => tagged(DOM.VBLIND, seedHi, seedLo, index);
export const ownerCommit = (f: bigint[], salt: Fe) => { if (f.length !== 6) throw new Error("6 fields"); return tagged(DOM.OWNF, ...f, salt); };
export const ruleCommit = (g: bigint[], salt: Fe) => { if (g.length !== 6) throw new Error("6 fields"); return tagged(DOM.RULEF, ...g, salt); };
export const marker = (domain: Fe, coll: Fe, asset: Fe) => tagged(DOM.MARK, domain, coll, asset);
export const entitlementLeaf = (domain: Fe, coll: Fe, asset: Fe, policy: Fe, state: Fe, csHash: Fe) => tagged(DOM.ENT, domain, coll, asset, policy, state, csHash);
export const claimSecretHash = (secret: Fe) => tagged(DOM.CS, secret);
export const claimNullifier = (secret: Fe) => tagged(DOM.CNF, secret);
export const contextNullifier = (asset: Fe, scope: Fe) => (scope === 0n ? 0n : tagged(DOM.CNULL, asset, scope));
export const provBind = (ctx: Fe, partialA: Fe, state: Fe, asset: Fe, coll: Fe, blind: Fe) => tagged(DOM.PROV, ctx, partialA, state, asset, coll, blind);
export function disclosureHash(mask: number, values: bigint[]): Fe {
  const v = [0, 1, 2, 3, 4, 5].map((i) => ((mask >> i) & 1 ? values[i] ?? 0n : 0n));
  return tagged(DOM.DISC, BigInt(mask), ...v);
}

/** domain = H(DEPLOY, program_id_hi128, program_id_lo128, chain_tag). Mirrors crypto.rs::deployment_domain. */
export function deploymentDomain(programId: { toBytes(): Uint8Array }, chainTag: bigint): Fe {
  const b = programId.toBytes();
  return tagged(DOM.DEPLOY, fromBe(b.subarray(0, 16)), fromBe(b.subarray(16, 32)), chainTag);
}
/** collection_id = h2f(sha256("NSA/coll/v1" || collection_pda)). Mirrors crypto.rs::collection_id. */
export function collectionId(collection: { toBytes(): Uint8Array }): Fe { return h2f(new TextEncoder().encode("NSA/coll/v1"), collection.toBytes()); }
