// Amount bucketing: public amounts (a bid's deposit, a private-balance top-up) are rounded UP to a fixed tier, so an
// observer learns only "below this tier", never the bid itself. The difference is refunded after the auction (deposit)
// or stays in the private balance for later (top-up).
import { LAMPORTS } from "./format";

/** Public tiers in lamports: 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25, 50, 100 SOL, then multiples of 100 SOL. */
export const TIERS: bigint[] = ["0.1", "0.25", "0.5", "1", "2.5", "5", "10", "25", "50", "100"].map((s) => BigInt(Math.round(Number(s) * 1e9)));

/** Smallest tier ≥ x (x in lamports). Above the top tier, rounds up to the next 100 SOL. */
export function tierAtLeast(x: bigint): bigint {
  for (const t of TIERS) if (t >= x) return t;
  const step = 100n * LAMPORTS; return ((x + step - 1n) / step) * step;
}

/** Default public deposit for a bid: a tier covering both the bid and the auction's minimum deposit. */
export function depositFor(bid: bigint, minDeposit: bigint): bigint {
  return tierAtLeast(bid > minDeposit ? bid : minDeposit);
}

/**
 * Private-balance top-up needed before a private bid. `deposit` is already a public tier; `margin` is a small fixed
 * amount for account rent (the same for everyone, so it reveals nothing). The top-up is the tier covering the
 * shortfall on the deposit, plus the margin: 0.5 deposit + 0.01 margin tops up 0.51, not 1 SOL.
 * Falls back to the exact shortfall when the rounded amount would exceed the pool's per-deposit limit (`cap`) or
 * what the wallet can pay (`walletAvail`): a less private top-up beats a bid that cannot be placed.
 */
export function topUpFor(deposit: bigint, margin: bigint, balance: bigint, cap: bigint | null, walletAvail: bigint | null = null): bigint {
  const short = deposit + margin - balance;
  if (short <= 0n) return 0n;
  const depShort = deposit - balance;
  const t = (depShort > 0n ? tierAtLeast(depShort) : 0n) + margin;
  const tooBig = (cap !== null && t > cap) || (walletAvail !== null && t > walletAvail);
  return tooBig ? short : t;
}
