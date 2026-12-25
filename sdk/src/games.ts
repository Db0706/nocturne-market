// Reference game definitions shared by the CLI, devnode, web apps and tests. A game = schema + rule + policy.
import { Keypair, PublicKey } from "@solana/web3.js";
import { FIELD_CLASS as FC, WRITER as W, RULE_KIND, PROVIDER_KIND } from "./constants.ts";
import { StudioClient, CollectionInfo, FieldSpecInput } from "./studio.ts";
import { RuleImpl } from "./rules/types.ts";
import { nightRaid } from "./rules/night-raid.ts";
import { emberDuel } from "./rules/ember-duel.ts";
import { sealedCache } from "./rules/sealed-cache.ts";

const f = (name: string, cls: number, writer: number, disclosable: boolean, size = 8, revealRuleKind = 0): FieldSpecInput => ({ name, class: cls, size, writer, disclosable, revealRuleKind });
const pad = () => f("-", FC.PUBLIC, W.NONE, false, 1);

export interface GameDef {
  key: string; title: string; impl: RuleImpl; fields: FieldSpecInput[]; ownerWriteMask: number; discloseMask: number; exportEnabled: boolean; nonce: bigint;
  /** Labels for the six owner-readable slots (UI). */ ownerLabels: string[];
}
/** Night Raid: hidden-tactics battle. Owner [level, crew, heat]; rule-only [attack, defense, speed, stealth, perk, xp]. */
export const NIGHT_RAID: GameDef = {
  key: "night-raid", title: "Night Raid", impl: nightRaid, ownerWriteMask: 0b000110, discloseMask: 0b000011, exportEnabled: true, nonce: 1n,
  ownerLabels: ["level", "crew", "heat", "", "", ""],
  fields: [f("level", FC.OWNER, W.NONE, true), f("crew", FC.OWNER, W.OWNER, true), f("heat", FC.OWNER, W.OWNER, false), pad(), pad(), pad(),
    f("attack", FC.RULE, W.RULE, false), f("defense", FC.RULE, W.RULE, false), f("speed", FC.RULE, W.RULE, false),
    f("stealth", FC.RULE, W.RULE, false), f("perk", FC.RULE, W.RULE, false), f("xp", FC.RULE, W.RULE, false)],
};
/** Ember Duel: hidden-hand card strategy. Owner [deckLevel, cardsOwned]; rule-only six card powers. */
export const EMBER_DUEL: GameDef = {
  key: "ember-duel", title: "Ember Duel", impl: emberDuel, ownerWriteMask: 0, discloseMask: 0b000011, exportEnabled: true, nonce: 2n,
  ownerLabels: ["deck level", "cards owned", "", "", "", ""],
  fields: [f("deckLevel", FC.OWNER, W.NONE, true), f("cardsOwned", FC.OWNER, W.NONE, true), pad(), pad(), pad(), pad(),
    ...[0, 1, 2, 3, 4, 5].map((i) => f(`card${i}`, FC.RULE, W.NONE, false))],
};
/** Sealed cache: contents SEALED until a verified LOOT result. */
export const SEALED_CACHE: GameDef = {
  key: "sealed-cache", title: "Sealed Cache", impl: sealedCache, ownerWriteMask: 0, discloseMask: 0b000001, exportEnabled: false, nonce: 3n,
  ownerLabels: ["tier", "", "", "", "", ""],
  fields: [f("tier", FC.OWNER, W.NONE, true), pad(), pad(), pad(), pad(), pad(),
    f("item", FC.SEALED, W.RULE, false, 8, RULE_KIND.LOOT), f("rarity", FC.SEALED, W.RULE, false, 8, RULE_KIND.LOOT), f("charge", FC.RULE, W.RULE, false), f("opened", FC.RULE, W.RULE, false),
    f("-", FC.RULE, W.NONE, false, 1), f("-", FC.RULE, W.NONE, false, 1)],
};
export const GAMES = [NIGHT_RAID, EMBER_DUEL, SEALED_CACHE];

export interface GameDeployment { def: GameDef; studio: PublicKey; col: CollectionInfo; schema: number; rule: PublicKey }
/** Create collection + schema + rule for a game, bound to a provider. Test providers only where allowed by config. */
export async function deployGame(studioClient: StudioClient, studio: Keypair, def: GameDef, provider: PublicKey, providerKind = PROVIDER_KIND.LOCAL_TEST_EXECUTOR): Promise<GameDeployment> {
  const col = await studioClient.createCollection(studio, def.nonce, { name: def.key, uri: `https://example.invalid/${def.key}/collection.json`, maxSupply: 10_000n, ownerWriteMask: def.ownerWriteMask, discloseMask: def.discloseMask, exportEnabled: def.exportEnabled });
  const { index } = await studioClient.registerSchema(studio, col.address, def.fields);
  const rule = await studioClient.registerRule(studio, def.impl.name, def.impl.version, {
    kind: def.impl.kind, providerKind, provider, computationId: def.impl.computationId(), maxPlayers: def.impl.maxPlayers, mutates: def.impl.mutates, randomness: 1, eligible: [col.address],
  });
  return { def, studio: studio.publicKey, col, schema: index, rule };
}
