// EMBER DUEL — reference hidden-hand card strategy game (second reference game, separate collection).
// Owner-readable: [deckLevel, cardsOwned, 0,0,0,0]; Rule-only: six hidden card powers [c0..c5].
// Move: three distinct card slots (0..5) played in order. Best of three rounds; ties broken by randomness.
import { sha256 } from "@noble/hashes/sha256";
import { RuleImpl, SeatView, RuleOutput } from "./types.ts";
import { RULE_KIND } from "../constants.ts";

export function hand(s: SeatView): number[] {
  const picks = Array.from(s.move.subarray(0, 3)).map((x) => x % 6);
  return new Set(picks).size === 3 ? picks : [0, 1, 2]; // invalid hand => default hand (no information leak via rejection)
}
export const emberDuel: RuleImpl = {
  name: "ember-duel", version: 1, kind: RULE_KIND.HAND, maxPlayers: 2, mutates: false,
  computationId: () => sha256(new TextEncoder().encode("nocturne/rules/ember-duel/v1:" + hand.toString())),
  run(seats: SeatView[], randomness: Uint8Array): RuleOutput {
    const [ha, hb] = seats.map(hand);
    let wa = 0, wb = 0;
    for (let r = 0; r < 3; r++) {
      const pa = Number(seats[0].hidden[ha[r]]) + Number(seats[0].owner[0]);
      const pb = Number(seats[1].hidden[hb[r]]) + Number(seats[1].owner[0]);
      if (pa > pb) wa++; else if (pb > pa) wb++; else (randomness[r] & 1 ? wa++ : wb++);
    }
    const outcome = wa > wb ? 0 : 1;
    return { outcome, hiddenNext: [null, null], revealed: [[], []], publicSummary: `ember-duel:v1:winner=${outcome}` };
  },
};
