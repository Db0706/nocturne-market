// SPDX-License-Identifier: GPL-3.0-or-later
// The Arcium cluster cipher for confidential-bid auctions. Bids and the listing's vault key are encrypted to Arcium's
// MPC cluster (x25519 shared key + Rescue cipher from @arcium-hq/client, GPL-3.0): no single cluster node, and not the
// Nocturne node, can read a bid. Loaded on demand, only when the market's auctions are decided by Arcium.
import type { ArciumCipher } from "@nocturneprivacy/sealed-sdk";

export async function arciumCipher(mxePub: Uint8Array): Promise<ArciumCipher> {
  const { RescueCipher, x25519 } = await import("@arcium-hq/client");
  const c = (sk: Uint8Array) => new RescueCipher(x25519.getSharedSecret(sk, mxePub));
  return {
    encrypt: (sk, vs, nonce) => c(sk).encrypt(vs, nonce).map((x: number[]) => Uint8Array.from(x)),
    decrypt: (sk, cts, nonce) => c(sk).decrypt(cts.map((x) => Array.from(x)), nonce),
  };
}
