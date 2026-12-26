import { PublicKey } from "@solana/web3.js";
import { isSealedError, SESSION_STATE_NAME, type MarketClient, type OwnerWallet } from "@nocturneprivacy/sealed-sdk";

const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** Session states that only the winner's own claim leads to. */
const CLAIMED = new Set(["RESULT_VERIFIED", "SETTLED"]);
/** Did the claim land? Reads the auction itself, not the bid: settling closes the bid's account seconds after the claim.
 *  Asks a few times, because a read can fail or lag behind. Only meaningful once this wallet is known to be the winner. */
async function claimedOnChain(market: MarketClient, session: PublicKey) {
  for (let i = 0; i < 4; i++) {
    const s: any = await market.d.program.account.session.fetch(session).catch(() => null);
    if (s && CLAIMED.has(SESSION_STATE_NAME[s.state]!)) return true;
    await sleep(1500);
  }
  return false;
}
async function claim(market: MarketClient, owner: OwnerWallet, session: string) {
  const key = new PublicKey(session);
  for (let attempt = 1; ; attempt++) {
    try { return await market.claimArciumWin(owner, key); }
    catch (e) {
      if (isSealedError(e, "Unauthorised", "DeadlinePassed")) throw e;
      // The claim may have landed although its answer was lost, or another tab made it: the chain decides, not the error.
      if (await claimedOnChain(market, key)) return;
      if (attempt >= 3) throw e;
      console.warn(`claim attempt ${attempt} failed, trying again`, e);
    }
  }
}
const running = new Map<string, Promise<unknown>>();
/** Take a won card into the vault. The automatic claim and the button share one run per auction. */
export function claimWin(market: MarketClient, owner: OwnerWallet, session: string): Promise<unknown> {
  let p = running.get(session);
  if (!p) { p = claim(market, owner, session).finally(() => running.delete(session)); running.set(session, p); }
  return p;
}
