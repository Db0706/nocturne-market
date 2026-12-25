// Protocol constants. MUST match circuits/src/lib.circom and programs/sealed_assets/src/constants.rs.
export const DOM = {
  PK: 1n, NK: 2n, PART: 3n, STATE: 4n, NOTE: 5n, NF: 6n, OWNF: 7n, RULEF: 8n, POLICY: 9n, PROV: 10n,
  DISC: 12n, CNULL: 13n, MARK: 14n, ENT: 15n, CS: 16n, CNF: 17n, DEPLOY: 18n, VNOTE: 19n, VNF: 20n, VBLIND: 21n,
} as const;
export const TREE_DEPTH = 20;
export const ROOT_HISTORY = 64;
export const VERIFIER_VERSION = 1;
export const FIELD_R = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;
export const BASE_Q = 0x30644e72e131a029b85045b68181585d97816a916871ca8d3c208c16d87cfd47n;
export const CTX_PREFIX = new TextEncoder().encode("NSA/ctx/v1");
export const ACTION = { TRANSFER: 1, CLAIM: 2, ATTEST: 3, DISCLOSE: 4, JOIN: 5, OFFER: 6, AUCTION_LIST: 7, EXPORT: 8, VDEPOSIT: 9, VTRANSFER: 10, VWITHDRAW: 11, VTICKET: 12, CORE_UNSEAL: 13 } as const;
export const RECORD_KIND = { NOTE: 0, SESSION_INPUT: 1, BID: 2, ENTITLEMENT: 3 } as const;
export const RECORD_STATUS = { PENDING: 0, BOUND: 1, COMMITTED: 2, VOID: 3 } as const;
export const SESSION_STATE = { OPEN: 0, LOCKED: 1, COMPUTE_PENDING: 2, RESULT_VERIFIED: 3, SETTLED: 4, REFUNDABLE: 5, REFUNDED: 6 } as const;
export const SESSION_STATE_NAME = ["OPEN", "LOCKED", "COMPUTE_PENDING", "RESULT_VERIFIED", "SETTLED", "REFUNDABLE", "REFUNDED"];
export const OUTCOME_DRAW = 254;
export const OUTCOME_NONE = 255;
export const FIELD_CLASS = { PUBLIC: 0, OWNER: 1, RULE: 2, SEALED: 3 } as const;
export const WRITER = { NONE: 0, OWNER: 1, RULE: 2 } as const;
export const RULE_KIND = { BATTLE: 0, AUCTION: 1, HAND: 2, LOOT: 3 } as const;
export const PROVIDER_KIND = { LOCAL_TEST_EXECUTOR: 0, ARCIUM: 1, PROVEN_TEST_EXECUTOR: 2 } as const;
/** Plaintext note payloads are padded to this size so record sizes do not leak schema/kind. */
export const NOTE_PLAINTEXT_SIZE = 480;
export const SEED = {
  CONFIG: "config", TREE: "tree", COLLECTION: "collection", SCHEMA: "schema", RULE: "rule", RECOGNITION: "recognize",
  MARK: "mark", NF: "nf", CNF: "cnf", CNULL: "cnull", SESSION: "session", BID: "bid", OFFER: "offer", AUTH: "auth",
  DISCLOSE: "disclose", EXPORT: "export", POOL: "pool", INBOX: "inbox", TICKET: "ticket",
  WRAP: "wrap", SEAL: "seal", CORE_VAULT: "core_vault", LISTING: "listing",
} as const;
