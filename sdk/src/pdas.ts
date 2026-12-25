import { PublicKey } from "@solana/web3.js";
import { SEED } from "./constants.ts";
import { toBe32, u32le, u16le, u64le, Fe } from "./field.ts";

const te = (s: string) => Buffer.from(s);
const pda = (programId: PublicKey, seeds: (Uint8Array | Buffer)[]) => PublicKey.findProgramAddressSync(seeds, programId)[0];
export const pdas = (programId: PublicKey) => ({
  config: () => pda(programId, [te(SEED.CONFIG)]),
  tree: () => pda(programId, [te(SEED.TREE)]),
  wrap: (collection: PublicKey) => pda(programId, [te(SEED.WRAP), collection.toBytes()]),
  seal: (coreAsset: PublicKey) => pda(programId, [te(SEED.SEAL), coreAsset.toBytes()]),
  coreVault: () => pda(programId, [te(SEED.CORE_VAULT)]),
  listing: (session: PublicKey) => pda(programId, [te(SEED.LISTING), session.toBytes()]),
  collection: (authority: PublicKey, nonce: bigint) => pda(programId, [te(SEED.COLLECTION), authority.toBytes(), u64le(nonce)]),
  schema: (collection: PublicKey, index: number) => pda(programId, [te(SEED.SCHEMA), collection.toBytes(), u32le(index)]),
  rule: (authority: PublicKey, name: Uint8Array, version: number) => pda(programId, [te(SEED.RULE), authority.toBytes(), name, u16le(version)]),
  recognition: (collection: PublicKey, rule: PublicKey) => pda(programId, [te(SEED.RECOGNITION), collection.toBytes(), rule.toBytes()]),
  marker: (m: Fe) => pda(programId, [te(SEED.MARK), toBe32(m)]),
  nullifier: (nf: Fe) => pda(programId, [te(SEED.NF), toBe32(nf)]),
  claimNullifier: (cnf: Fe) => pda(programId, [te(SEED.CNF), toBe32(cnf)]),
  contextNullifier: (cn: Fe) => pda(programId, [te(SEED.CNULL), toBe32(cn)]),
  session: (id: Uint8Array) => pda(programId, [te(SEED.SESSION), id]),
  bid: (session: PublicKey, index: number) => pda(programId, [te(SEED.BID), session.toBytes(), u32le(index)]),
  offer: (id: Uint8Array) => pda(programId, [te(SEED.OFFER), id]),
  auth: (id: Uint8Array) => pda(programId, [te(SEED.AUTH), id]),
  disclosure: (id: Uint8Array) => pda(programId, [te(SEED.DISCLOSE), id]),
  exportRecord: (collection: PublicKey, asset: Fe) => pda(programId, [te(SEED.EXPORT), collection.toBytes(), toBe32(asset)]),
  pool: () => pda(programId, [te(SEED.POOL)]),
  inbox: (ownerPk: Fe) => pda(programId, [te(SEED.INBOX), toBe32(ownerPk)]),
  ticket: (target: PublicKey, bind: Uint8Array) => pda(programId, [te(SEED.TICKET), target.toBytes(), bind]),
});
export function nameBytes(s: string, len: number): Uint8Array { const b = new Uint8Array(len); b.set(new TextEncoder().encode(s).subarray(0, len)); return b; }
