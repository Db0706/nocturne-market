// SPDX-License-Identifier: GPL-3.0-or-later
// Browser stand-in for the parts of Node's `crypto` that @arcium-hq/client imports. Only @arcium-hq/client resolves
// `crypto` to this file (vite.config.ts). The cipher this app uses needs only randomness and hashing; AES and other
// paths throw rather than run with a weak substitute.
import { Buffer } from "buffer";
import { sha256 } from "@noble/hashes/sha256";
import { sha3_256 } from "@noble/hashes/sha3";

export function randomBytes(n: number): Buffer {
  const b = new Uint8Array(n); globalThis.crypto.getRandomValues(b); return Buffer.from(b);
}
export function createHash(alg: string) {
  const h = alg === "sha256" ? sha256.create() : alg === "sha3-256" ? sha3_256.create() : null;
  if (!h) throw new Error(`createHash(${alg}) is not available in the browser build`);
  const api = { update(d: Uint8Array | string) { h.update(typeof d === "string" ? new TextEncoder().encode(d) : d); return api; }, digest: () => Buffer.from(h.digest()) };
  return api;
}
const unavailable = (name: string) => () => { throw new Error(`${name} is not available in the browser build`); };
export const createCipheriv = unavailable("createCipheriv");
export const createDecipheriv = unavailable("createDecipheriv");
export default { randomBytes, createHash, createCipheriv, createDecipheriv };
