import { sha256 } from "@noble/hashes/sha256";
import bs58 from "bs58";
import { x25519Keypair, X25519Keypair } from "./box.ts";
import { Fe, h2f, toBe32, fromBe, concat, randomFe } from "./field.ts";
import { ownerPk, nullifierKey } from "./hash.ts";

const te = new TextEncoder();
const ADDRESS_VERSION = 1;

/**
 * Private credentials derived from one 32-byte seed:
 *  - spend key (in-circuit secret, proves control; never leaves the client, never a Solana signer)
 *  - nullifier key nk = H(NK, spend)
 *  - view key (X25519) for note discovery/decryption
 * Normal Solana wallets are only used for public payments; fees go through a relayer.
 */
export class ShieldedKeys {
  readonly spendSk: Fe; readonly nk: Fe; readonly view: X25519Keypair;
  constructor(readonly seed: Uint8Array) {
    if (seed.length !== 32) throw new Error("seed must be 32 bytes");
    this.spendSk = h2f(te.encode("NSA/key/spend/v1"), seed);
    this.nk = nullifierKey(this.spendSk);
    this.view = x25519Keypair(sha256(concat(te.encode("NSA/key/view/v1"), seed)));
  }
  static random(): ShieldedKeys { return new ShieldedKeys(crypto.getRandomValues(new Uint8Array(32))); }
  ownerPk(div: Fe = 0n): Fe { return ownerPk(this.spendSk, div); }
  /** Static address (div = 0). */
  address(): ShieldedAddress { return { div: 0n, ownerPk: this.ownerPk(0n), viewPub: this.view.publicKey }; }
  /** One-time receiving info: fresh diversifier so counterparties cannot correlate receipts by owner key. */
  invoice(): ShieldedAddress { const div = randomFe(); return { div, ownerPk: this.ownerPk(div), viewPub: this.view.publicKey }; }
}

export interface ShieldedAddress { div: Fe; ownerPk: Fe; viewPub: Uint8Array }
export function encodeAddress(a: ShieldedAddress): string {
  return "nsa" + bs58.encode(concat(new Uint8Array([ADDRESS_VERSION]), toBe32(a.div), toBe32(a.ownerPk), a.viewPub));
}
export function decodeAddress(s: string): ShieldedAddress {
  if (!s.startsWith("nsa")) throw new Error("not a sealed-asset address");
  const b = bs58.decode(s.slice(3));
  if (b.length !== 97 || b[0] !== ADDRESS_VERSION) throw new Error("malformed address");
  return { div: fromBe(b.subarray(1, 33)), ownerPk: fromBe(b.subarray(33, 65)), viewPub: b.subarray(65, 97) };
}
