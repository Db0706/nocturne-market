// Plaintext layouts for encrypted on-chain records. Fixed offsets, little-endian integers,
// big-endian field elements, zero padded to NOTE_PLAINTEXT_SIZE. See docs/ENCRYPTION.md.
import { PublicKey } from "@solana/web3.js";
import { NOTE_PLAINTEXT_SIZE } from "./constants.ts";
import { Fe, toBe32, fromBe, concat } from "./field.ts";
import { seal, open, X25519Keypair, viewTagFor } from "./box.ts";

export const PT = { NOTE: 0, DELTA: 2, ENTITLEMENT: 3, VNOTE: 4 } as const;

export interface NoteOpening {
  collection: PublicKey; coll: Fe; asset: Fe; div: Fe; blind: Fe;
  wmask: number; dmask: number; polVer: number;
  schema: number; version: number; fields: bigint[]; osalt: Fe; ruleCommit: Fe;
  /** Rule-only/sealed fields sealed to the rule provider; opaque to the owner. */
  ruleBlob: Uint8Array;
}
export interface DeltaOpening {
  baseCm: Fe; session: PublicKey; newVersion: number; newRuleCommit: Fe; outcome: number;
  revealed: { slot: number; value: bigint }[]; ruleBlob: Uint8Array;
}

const u32 = (v: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; };
const u16 = (v: number) => { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; };
const u64 = (v: bigint) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, v, true); return b; };
const dv = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);

function pad(b: Uint8Array): Uint8Array {
  if (b.length > NOTE_PLAINTEXT_SIZE) throw new Error(`plaintext ${b.length} > ${NOTE_PLAINTEXT_SIZE}`);
  const o = new Uint8Array(NOTE_PLAINTEXT_SIZE); o.set(b); return o;
}

export function encodeNote(n: NoteOpening, type: number = PT.NOTE): Uint8Array {
  if (n.fields.length !== 6) throw new Error("6 owner fields");
  return pad(concat(new Uint8Array([type]), n.collection.toBytes(), toBe32(n.coll), toBe32(n.asset), toBe32(n.div), toBe32(n.blind),
    new Uint8Array([n.wmask, n.dmask]), u32(n.polVer), u32(n.schema), u32(n.version), ...n.fields.map(u64),
    toBe32(n.osalt), toBe32(n.ruleCommit), u16(n.ruleBlob.length), n.ruleBlob));
}
export function decodeNote(b: Uint8Array): NoteOpening {
  const d = dv(b); const f = (o: number) => fromBe(b.subarray(o, o + 32));
  const blobLen = d.getUint16(287, true);
  return {
    collection: new PublicKey(b.subarray(1, 33)), coll: f(33), asset: f(65), div: f(97), blind: f(129),
    wmask: b[161], dmask: b[162], polVer: d.getUint32(163, true), schema: d.getUint32(167, true), version: d.getUint32(171, true),
    fields: [0, 1, 2, 3, 4, 5].map((i) => d.getBigUint64(175 + 8 * i, true)), osalt: f(223), ruleCommit: f(255),
    ruleBlob: b.slice(289, 289 + blobLen),
  };
}
/** Shielded SOL note opening. Padded like every note so value and asset records look the same. */
export interface VNoteOpening { amount: bigint; div: Fe; blind: Fe }
export function encodeVNote(n: VNoteOpening): Uint8Array { return pad(concat(new Uint8Array([PT.VNOTE]), u64(n.amount), toBe32(n.div), toBe32(n.blind))); }
export function decodeVNote(b: Uint8Array): VNoteOpening { return { amount: dv(b).getBigUint64(1, true), div: fromBe(b.subarray(9, 41)), blind: fromBe(b.subarray(41, 73)) }; }
export function encodeDelta(x: DeltaOpening): Uint8Array {
  const rev = concat(...x.revealed.map((r) => concat(new Uint8Array([r.slot]), u64(r.value))));
  return pad(concat(new Uint8Array([PT.DELTA]), toBe32(x.baseCm), x.session.toBytes(), u32(x.newVersion), toBe32(x.newRuleCommit),
    new Uint8Array([x.outcome, x.revealed.length]), rev, u16(x.ruleBlob.length), x.ruleBlob));
}
export function decodeDelta(b: Uint8Array): DeltaOpening {
  const d = dv(b); const n = b[102]; const revealed = [];
  for (let i = 0; i < n; i++) revealed.push({ slot: b[103 + 9 * i], value: d.getBigUint64(104 + 9 * i, true) });
  const o = 103 + 9 * n; const len = d.getUint16(o, true);
  return { baseCm: fromBe(b.subarray(1, 33)), session: new PublicKey(b.subarray(33, 65)), newVersion: d.getUint32(65, true),
    newRuleCommit: fromBe(b.subarray(69, 101)), outcome: b[101], revealed, ruleBlob: b.slice(o + 2, o + 2 + len) };
}

// ---------------------------------------------------------------- envelopes
const NOTE_INFO = "NSA/note/v1";
const ENVELOPE_VERSION = 1;
/** Record payload: version | viewTag | sealed box. AAD binds deployment domain and record kind. */
export function sealToOwner(viewPub: Uint8Array, plaintext: Uint8Array, domain: Fe, recordKind: number): Uint8Array {
  const { box, viewTag } = seal(viewPub, plaintext, NOTE_INFO, concat(toBe32(domain), new Uint8Array([recordKind])));
  return concat(new Uint8Array([ENVELOPE_VERSION, viewTag]), box);
}
export type OpenResult = { ok: true; plaintext: Uint8Array } | { ok: false; reason: "not-mine" | "malformed" | "undecryptable" };
export function openAsOwner(view: X25519Keypair, payload: Uint8Array, domain: Fe, recordKind: number): OpenResult {
  if (payload.length < 2 + 32 + 24 + 16 || payload[0] !== ENVELOPE_VERSION) return { ok: false, reason: "malformed" };
  const epk = payload.subarray(2, 34);
  if (viewTagFor(view, epk, NOTE_INFO) !== payload[1]) return { ok: false, reason: "not-mine" };
  const pt = open(view, payload.subarray(2), NOTE_INFO, concat(toBe32(domain), new Uint8Array([recordKind])));
  // A matching view tag with failed authentication = addressed to us (1/256 false-positive) but corrupted.
  return pt ? { ok: true, plaintext: pt } : { ok: false, reason: "undecryptable" };
}

// ---------------------------------------------------------------- provider-sealed data
export const RULE_INFO = "NSA/rule/v1";
export const INPUT_INFO = "NSA/session-input/v1";
export const BID_INFO = "NSA/bid/v1";
export function ruleBlobAad(coll: Fe, schema: number) { return concat(toBe32(coll), u32(schema)); }
export function sealRuleFields(providerPub: Uint8Array, coll: Fe, schema: number, g: bigint[], rsalt: Fe): Uint8Array {
  return seal(providerPub, concat(...g.map(u64), toBe32(rsalt)), RULE_INFO, ruleBlobAad(coll, schema)).box;
}
export function openRuleFields(provider: X25519Keypair, blob: Uint8Array, coll: Fe, schema: number): { g: bigint[]; rsalt: Fe } | null {
  const pt = open(provider, blob, RULE_INFO, ruleBlobAad(coll, schema));
  if (!pt || pt.length !== 80) return null;
  const d = dv(pt);
  return { g: [0, 1, 2, 3, 4, 5].map((i) => d.getBigUint64(8 * i, true)), rsalt: fromBe(pt.subarray(48, 80)) };
}
