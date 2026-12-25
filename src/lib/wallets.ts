// Wallet connection. Injected wallets (Phantom, Solflare, Backpack) sign; their keys never reach this app.
// The burner is a dev-only key in localStorage, for local testing and automated tests.
import { Keypair, PublicKey, Transaction } from "@solana/web3.js";
import { ed25519 } from "@noble/curves/ed25519";
import type { WalletSigner } from "@nocturneprivacy/sealed-sdk";

export interface ConnectedWallet extends WalletSigner {
  label: string; kind: "injected" | "burner";
  signMessage(message: Uint8Array): Promise<Uint8Array>;
  disconnect(): Promise<void>;
  /** The account the wallet has active right now (base58), or null when it no longer shares one with this site. */
  active(): string | null;
  /** Calls back when the wallet may have switched account or disconnected. Returns an unsubscribe function. */
  onChange(cb: () => void): () => void;
}
export class WalletChanged extends Error {}
interface Injected {
  publicKey?: { toString(): string } | null; isPhantom?: boolean;
  connect(): Promise<{ publicKey: { toString(): string } } | void>;
  disconnect?(): Promise<void>;
  signTransaction<T extends Transaction>(tx: T): Promise<T>;
  on?(event: string, cb: (...a: unknown[]) => void): void;
  off?(event: string, cb: (...a: unknown[]) => void): void;
  removeListener?(event: string, cb: (...a: unknown[]) => void): void;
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
  const pk = new PublicKey((provider.publicKey ?? (r as any)?.publicKey)!.toString());
  const address = pk.toBase58();
  const active = () => provider.publicKey?.toString() ?? null;
  const same = () => { if (active() !== address) throw new WalletChanged(`${label} switched to another account. Connect again to use it.`); };
  return {
    label, kind: "injected", publicKey: pk,
    signTransaction: async (tx) => { same(); return provider.signTransaction(tx); },
    // The vault keys come from this signature, so it must be by the account the site shows: a wallet that switched
    // account in between would otherwise open one account's vault under another account's name.
    signMessage: async (m) => {
      same();
      const s = await provider.signMessage(m, "utf8"); const sig = s instanceof Uint8Array ? s : s.signature;
      if (!ed25519.verify(sig, m, pk.toBytes())) throw new WalletChanged(`${label} signed with a different account than ${address.slice(0, 4)}…${address.slice(-4)}. Select the account you want in ${label}, then connect again.`);
      same();
      return sig;
    },
    active,
    onChange: (cb) => {
      const events = ["accountChanged", "disconnect"];
      for (const e of events) provider.on?.(e, cb);
      return () => { for (const e of events) (provider.off ?? provider.removeListener)?.call(provider, e, cb); };
    },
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
    active: () => kp.publicKey.toBase58(), onChange: () => () => {},
  };
}
