// Authenticated public-key encryption: X25519 ECDH -> HKDF-SHA256 -> XChaCha20-Poly1305.
// Only maintained primitives (@noble/*). No custom cryptography.
import { x25519 } from "@noble/curves/ed25519";
import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";
import { randomBytes } from "@noble/hashes/utils";
import { concat } from "./field.ts";

const te = new TextEncoder();
export interface X25519Keypair { secretKey: Uint8Array; publicKey: Uint8Array }
export function x25519Keypair(secret?: Uint8Array): X25519Keypair {
  const sk = secret ?? x25519.utils.randomPrivateKey();
  return { secretKey: sk, publicKey: x25519.getPublicKey(sk) };
}
function derive(shared: Uint8Array, epk: Uint8Array, rpk: Uint8Array, info: string) {
  const okm = hkdf(sha256, shared, concat(epk, rpk), te.encode(info), 33);
  return { key: okm.subarray(0, 32), tag: okm[32] };
}
/** Sealed box: epk(32) | nonce(24) | ciphertext+tag. */
export function seal(recipientPub: Uint8Array, plaintext: Uint8Array, info: string, aad: Uint8Array): { box: Uint8Array; viewTag: number } {
  const eph = x25519Keypair();
  const shared = x25519.getSharedSecret(eph.secretKey, recipientPub);
  const { key, tag } = derive(shared, eph.publicKey, recipientPub, info);
  const nonce = randomBytes(24);
  const ct = xchacha20poly1305(key, nonce, concat(te.encode(info), aad)).encrypt(plaintext);
  return { box: concat(eph.publicKey, nonce, ct), viewTag: tag };
}
export function viewTagFor(recipient: X25519Keypair, epk: Uint8Array, info: string): number {
  const shared = x25519.getSharedSecret(recipient.secretKey, epk);
  return derive(shared, epk, recipient.publicKey, info).tag;
}
/** Returns null on any authentication failure (wrong key, tampering, wrong AAD). */
export function open(recipient: X25519Keypair, box: Uint8Array, info: string, aad: Uint8Array): Uint8Array | null {
  if (box.length < 32 + 24 + 16) return null;
  try {
    const epk = box.subarray(0, 32), nonce = box.subarray(32, 56), ct = box.subarray(56);
    const shared = x25519.getSharedSecret(recipient.secretKey, epk);
    const { key } = derive(shared, epk, recipient.publicKey, info);
    return xchacha20poly1305(key, nonce, concat(te.encode(info), aad)).decrypt(ct);
  } catch { return null; }
}
