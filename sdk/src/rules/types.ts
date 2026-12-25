import { PublicKey } from "@solana/web3.js";
/** What a rule sees for one seat after the provider has decrypted and verified its inputs. */
export interface SeatView { seat: number; owner: bigint[]; hidden: bigint[]; move: Uint8Array; schema: number; version: number; collection: PublicKey }
export interface RuleOutput {
  /** Winning seat, 254 = draw. */
  outcome: number;
  /** New rule-only values per seat (null = state unchanged). */
  hiddenNext: (bigint[] | null)[];
  /** Sealed fields revealed to each seat's owner by this result (schema-permitted only). */
  revealed: { slot: number; value: bigint }[][];
  /** Public summary committed in result_hash. Output policy: only what the rule publishes. */
  publicSummary: string;
}
export interface RuleImpl {
  name: string; version: number; kind: number; maxPlayers: number; mutates: boolean;
  /** Hash of the rule definition; registered on-chain as computation_id. */
  computationId(): Uint8Array;
  run(seats: SeatView[], randomness: Uint8Array): RuleOutput;
}
