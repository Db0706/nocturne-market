// SEALED CACHE — single-player loot opening. Rule fields [item, rarity, charge, opened, 0, 0];
// item/rarity are SEALED until a verified LOOT result reveals them to the owner (schema reveal_rule_kind = LOOT).
import { sha256 } from "@noble/hashes/sha256";
import { RuleImpl, SeatView, RuleOutput } from "./types.ts";
import { RULE_KIND } from "../constants.ts";

export const sealedCache: RuleImpl = {
  name: "sealed-cache", version: 1, kind: RULE_KIND.LOOT, maxPlayers: 1, mutates: true,
  computationId: () => sha256(new TextEncoder().encode("nocturne/rules/sealed-cache/v1")),
  run(seats: SeatView[]): RuleOutput {
    const s = seats[0]; const h = [...s.hidden];
    if (h[3] === 1n) return { outcome: 0, hiddenNext: [null], revealed: [[]], publicSummary: "sealed-cache:v1:already-open" };
    h[3] = 1n;
    return { outcome: 0, hiddenNext: [h], revealed: [[{ slot: 6, value: h[0] }, { slot: 7, value: h[1] }]], publicSummary: "sealed-cache:v1:opened" };
  },
};
