// NIGHT RAID — reference hidden-tactics battle (original design for the Nocturne reference game).
// Owner-readable fields: [level, crew, heat, 0, 0, 0]
// Rule-only fields:      [attack, defense, speed, stealth, perk, xp]
// Move (hidden, sealed to provider, locked before randomness): byte0 tactic (0 ambush, 1 assault, 2 infiltrate), byte1 risk 0..3
import { sha256 } from "@noble/hashes/sha256";
import { RuleImpl, SeatView, RuleOutput } from "./types.ts";
import { RULE_KIND } from "../constants.ts";

const BEATS: Record<number, number> = { 0: 1, 1: 2, 2: 0 }; // ambush beats assault, assault beats infiltrate, infiltrate beats ambush
export function score(s: SeatView, opp: SeatView, roll: number): number {
  const [atk, def, spd, stl, perk] = s.hidden.map(Number);
  const tactic = (s.move[0] ?? 1) % 3, risk = Math.min(3, s.move[1] ?? 0);
  const oppTactic = (opp.move[0] ?? 1) % 3;
  let v = atk * 3 + def * 2 + spd + Number(s.owner[0]) * 2 + Number(s.owner[1]);
  if (tactic === 2) v += stl * 2;
  if (BEATS[tactic] === oppTactic) v += 25;
  if (perk === tactic + 1) v += 10;
  v += (roll % (10 + risk * 10)) - risk * 5;
  return v;
}
export const nightRaid: RuleImpl = {
  name: "night-raid", version: 1, kind: RULE_KIND.BATTLE, maxPlayers: 2, mutates: true,
  computationId: () => sha256(new TextEncoder().encode("nocturne/rules/night-raid/v1:" + score.toString())),
  run(seats: SeatView[], randomness: Uint8Array): RuleOutput {
    const [a, b] = seats;
    const sa = score(a, b, randomness[0] * 256 + randomness[1]), sb = score(b, a, randomness[2] * 256 + randomness[3]);
    const outcome = sa === sb ? 254 : sa > sb ? 0 : 1;
    const hiddenNext = seats.map((s, i) => {
      const h = [...s.hidden];
      h[5] += outcome === i ? 3n : 1n; // xp
      return h;
    });
    // Output policy: publish only the winner, never scores (scores leak hidden stats).
    return { outcome, hiddenNext, revealed: [[], []], publicSummary: `night-raid:v1:winner=${outcome}` };
  },
};
