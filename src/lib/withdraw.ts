import { PublicKey, type Connection } from "@solana/web3.js";
import type { ShieldedPurse } from "@nocturneprivacy/sealed-sdk";
import { sol } from "./format";

/** The least SOL a wallet that does not exist yet can receive (Solana's rent-exempt minimum for an empty account). */
export const NEW_WALLET_MIN = 890_880n;

export function parseAddress(s: string): PublicKey | null {
  try { const k = new PublicKey(s.trim()); return k.equals(PublicKey.default) ? null : k; } catch { return null; }
}
/** Pool → `to`, after the checks that deserve a plain answer. The SDK settles a lost reply by looking at the chain. */
export async function withdrawTo(connection: Connection, purse: ShieldedPurse, to: PublicKey, amount: bigint) {
  if (amount < NEW_WALLET_MIN && !(await connection.getAccountInfo(to, "confirmed"))) throw new Error(`That wallet is new, so its first transfer must be at least ${sol(NEW_WALLET_MIN, 6)}.`);
  await purse.sync();
  if (amount > purse.balance()) throw new Error(`You have ${sol(purse.balance(), 6)} in your private balance.`);
  await purse.withdraw(to, amount);
}
