// Wallet connection. Injected wallets (Phantom, Solflare, Backpack) sign; their keys never reach this app.
// The burner is a dev-only key in localStorage, for local testing and automated tests.
import { Keypair, PublicKey, Transaction } from "@solana/web3.js";
import { ed25519 } from "@noble/curves/ed25519";
import type { WalletSigner } from "@nocturneprivacy/sealed-sdk";

export interface ConnectedWallet extends WalletSigner {
  label: string; kind: "injected" | "burner";
  signMessage(message: Uint8Array): Promise<Uint8Array>;
  disconnect(): Promise<void>;
}
interface Injected {
  publicKey?: { toString(): string } | null; isPhantom?: boolean;
  connect(): Promise<{ publicKey: { toString(): string } } | void>;
  disconnect?(): Promise<void>;
  signTransaction<T extends Transaction>(tx: T): Promise<T>;
  signMessage(m: Uint8Array, enc?: string): Promise<{ signature: Uint8Array } | Uint8Array>;
}

export function detectInjected(): { label: string; provider: Injected } | null {
  const w = window as any;
  if (w.phantom?.solana?.isPhantom) return { label: "Phantom", provider: w.phantom.solana };
  if (w.solflare?.isSolflare) return { label: "Solflare", provider: w.solflare };
  if (w.backpack?.solana) return { label: "Backpack", provider: w.backpack.solana };
  if (w.solana?.signTransaction) return { label: "Wallet", provider: w.solana };
  return null;
}

export async function connectInjected(): Promise<ConnectedWallet> {
  const found = detectInjected();
  if (!found) throw new Error("No Solana wallet found. Install Phantom (or Solflare/Backpack) and reload.");
  const { provider, label } = found;
  const r = await provider.connect();
  const pk = new PublicKey(((r as any)?.publicKey ?? provider.publicKey)!.toString());
  return {
    label, kind: "injected", publicKey: pk,
    signTransaction: (tx) => provider.signTransaction(tx),
    signMessage: async (m) => { const s = await provider.signMessage(m, "utf8"); return s instanceof Uint8Array ? s : s.signature; },
    disconnect: async () => { await provider.disconnect?.(); },
  };
}

const BURNER = "sealed.burner.v1";
export function burner(): ConnectedWallet {
  const saved = localStorage.getItem(BURNER);
  const kp = saved ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(saved))) : Keypair.generate();
  if (!saved) localStorage.setItem(BURNER, JSON.stringify(Array.from(kp.secretKey)));
  return {
    label: "Burner (dev)", kind: "burner", publicKey: kp.publicKey,
    signTransaction: async (tx) => { tx.partialSign(kp); return tx; },
    // Ed25519 signatures are deterministic, like an injected wallet's signMessage.
    signMessage: async (m) => ed25519.sign(m, kp.secretKey.subarray(0, 32)),
    disconnect: async () => {},
  };
}
