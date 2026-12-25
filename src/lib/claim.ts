import { PublicKey } from "@solana/web3.js";
import type { MarketClient, OwnerWallet } from "@nocturneprivacy/sealed-sdk";

const running = new Map<string, Promise<unknown>>();
/** Take a won card into the vault. The automatic claim and the button share one run per auction. */
export function claimWin(market: MarketClient, owner: OwnerWallet, session: string): Promise<unknown> {
  let p = running.get(session);
  if (!p) { p = market.claimArciumWin(owner, new PublicKey(session)).finally(() => running.delete(session)); running.set(session, p); }
  return p;
}
