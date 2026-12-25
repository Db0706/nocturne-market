import { sha256 } from "@noble/hashes/sha256";
import { randomBytes } from "@noble/hashes/utils";
import { FIELD_R } from "./constants.ts";

export type Fe = bigint;

export function toBe32(x: bigint): Uint8Array {
  if (x < 0n) throw new Error("negative");
  const out = new Uint8Array(32); let v = x;
  for (let i = 31; i >= 0; i--) { out[i] = Number(v & 0xffn); v >>= 8n; }
  if (v !== 0n) throw new Error("exceeds 256 bits");
  return out;
}
export function fromBe(b: Uint8Array): bigint { let v = 0n; for (const x of b) v = (v << 8n) | BigInt(x); return v; }
export function fe(b: Uint8Array): Fe { const v = fromBe(b); if (v >= FIELD_R) throw new Error("not a field element"); return v; }
export function assertField(x: bigint): Fe { if (x < 0n || x >= FIELD_R) throw new Error("out of field"); return x; }
export function concat(...parts: Uint8Array[]): Uint8Array {
  const n = parts.reduce((s, p) => s + p.length, 0); const o = new Uint8Array(n); let k = 0;
  for (const p of parts) { o.set(p, k); k += p.length; } return o;
}
/** bytes -> field: sha256, top byte cleared (< 2^248). Mirrors crypto::h2f. */
export function h2f(...parts: Uint8Array[]): Fe { const h = sha256(concat(...parts)); h[0] = 0; return fromBe(h); }
/** Uniform random field element (rejection-free: 31 random bytes). */
export function randomFe(): Fe { return fromBe(randomBytes(31)) ; }
export function randomBytes32(): Uint8Array { return randomBytes(32); }
export function u64le(v: bigint | number): Uint8Array { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(v), true); return b; }
export function i64le(v: bigint | number): Uint8Array { const b = new Uint8Array(8); new DataView(b.buffer).setBigInt64(0, BigInt(v), true); return b; }
export function u32le(v: number): Uint8Array { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, v, true); return b; }
export function u16le(v: number): Uint8Array { const b = new Uint8Array(2); new DataView(b.buffer).setUint16(0, v, true); return b; }
export function hex(b: Uint8Array): string { return Buffer.from(b).toString("hex"); }
export function equalBytes(a: Uint8Array, b: Uint8Array): boolean { return a.length === b.length && a.every((x, i) => x === b[i]); }
