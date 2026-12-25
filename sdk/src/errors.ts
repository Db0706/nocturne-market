import idl from "./idl/sealed_assets.json" with { type: "json" };

/** Codes raised by the on-chain program (stable; from the IDL). */
export type ProgramErrorCode =
  | "Paused" | "Unauthorised" | "InvalidProof" | "VerifierVersion" | "FieldRange" | "UnknownRoot" | "TreeFull" | "Poseidon"
  | "SupplyExhausted" | "SchemaMismatch" | "PolicyMismatch" | "RecordState" | "PayloadTooLarge" | "PayloadMismatch"
  | "InvalidActionInput" | "NotEligible" | "NotRecognised" | "SessionState" | "DeadlinePassed" | "DeadlineNotPassed"
  | "SessionFull" | "InvalidSeat" | "InvalidTerms" | "ResultMismatch" | "AlreadyDone" | "OfferState" | "WrongBuyer"
  | "Overflow" | "ExportDisabled" | "InvalidSchema" | "InvalidRule" | "AuthState" | "InvalidBid" | "ProviderUnsupported"
  | "PoolLimit" | "ScreenerRequired" | "TicketMismatch" | "NoFunding" | "NothingToClaim"
  | "AlreadySealed" | "NotSealed" | "NotCoreAsset" | "WrongCoreCollection" | "ProofRequired" | "TooManyBids" | "WrongExecutorKey";
/** Codes raised by the SDK itself (client-side checks, relayer and transport). */
export type ClientErrorCode =
  | "AlreadyExists" | "NullifierSpent" | "DuplicateAsset" | "ContextAlreadyUsed" | "LockedAsset" | "InsufficientFunds"
  | "BackupDecrypt" | "BackupFormat" | "DomainMismatch" | "NotLoaded" | "TreeSync" | "Timeout" | "InvalidAsset"
  | "InvalidOfferNote" | "InvalidReentry" | "NoChange" | "PolicyViolation" | "ProviderInput" | "RateLimited"
  | "RelayerUnavailable" | "ArtifactUnavailable" | "ArtifactMismatch" | "UnknownRule" | "UnknownGame" | "Internal" | "Unknown"
  | "ConstraintMut" | "ConstraintHasOne" | "ConstraintRaw" | "ConstraintSeeds" | "ConstraintAddress"
  | "AccountOwnedByWrongProgram" | "AccountNotInitialized" | "AccountDiscriminatorMismatch";
export type SealedErrorCode = ProgramErrorCode | ClientErrorCode;
/** Codes where retrying the same call after `wallet.sync()` can succeed (state moved on under you). */
export const RETRYABLE_CODES: ReadonlySet<string> = new Set(["UnknownRoot", "TreeSync", "Timeout", "RelayerUnavailable", "RateLimited", "ArtifactUnavailable"]);

/** Meaningful, secret-free SDK errors. Never includes keys, plaintext or witness values. */
export class SealedError extends Error {
  /** For AlreadyExists: the account address that already existed (from the runtime log). */
  address?: string;
  constructor(readonly code: SealedErrorCode | (string & {}), readonly detail: string, readonly logs?: string[]) { super(`${code}: ${detail}`); this.name = "SealedError"; }
  /** Whether re-syncing and retrying the same call can succeed. */
  get retryable() { return RETRYABLE_CODES.has(this.code); }
}
/** Narrow an unknown catch value: `if (isSealedError(e, "NullifierSpent", "LockedAsset")) ...` */
export function isSealedError(e: unknown, ...codes: SealedErrorCode[]): e is SealedError {
  return e instanceof SealedError && (codes.length === 0 || codes.includes(e.code as SealedErrorCode));
}
const byCode = new Map<number, { name: string; msg: string }>((idl as any).errors.map((e: any) => [e.code, { name: e.name, msg: e.msg }]));
const FRIENDLY: Record<string, string> = {
  UnknownRoot: "The proof was built against an expired tree root. Re-sync and retry.",
  NullifierSpent: "This asset note has already been spent (transferred, locked in a session/offer, or exported).",
  SessionState: "The session is not in the required state for this action.",
  DeadlinePassed: "The deadline for this action has passed.",
  DeadlineNotPassed: "The deadline has not passed yet.",
  InvalidProof: "The proof did not verify for this action (stale state, wrong recipient binding or tampered input).",
  InsufficientFunds: "Insufficient funds for the payment.",
  AlreadyDone: "Already settled or refunded; nothing to do.",
  WrongBuyer: "This offer is restricted to another buyer.",
  DuplicateAsset: "This asset id has already been issued in this collection.",
  ContextAlreadyUsed: "This asset has already been used for this scope.",
};
const ANCHOR: Record<number, string> = { 2000: "ConstraintMut", 2001: "ConstraintHasOne", 2003: "ConstraintRaw", 2006: "ConstraintSeeds", 2012: "ConstraintAddress", 3007: "AccountOwnedByWrongProgram", 3012: "AccountNotInitialized", 3002: "AccountDiscriminatorMismatch" };
/** Translate AlreadyExists for a known address into its protocol meaning. */
export function withHint(e: SealedError, hints: Map<string, { code: string; detail?: string }>): SealedError {
  const h = e.code === "AlreadyExists" && e.address ? hints.get(e.address) : undefined;
  if (!h) return e;
  const out = new SealedError(h.code, h.detail ?? FRIENDLY[h.code] ?? e.detail, e.logs); out.address = e.address; return out;
}
export function decodeError(e: any): SealedError {
  if (e instanceof SealedError) return e;
  const logs: string[] = e?.logs ?? e?.transactionLogs ?? e?.transactionMessage?.logs ?? [];
  const text = [e?.message ?? String(e), ...logs].join("\n");
  const m = text.match(/custom program error: 0x([0-9a-f]+)/i) ?? text.match(/Error Number: (\d+)/);
  if (m) {
    const code = m[0].startsWith("custom") ? parseInt(m[1], 16) : parseInt(m[1], 10);
    const known = byCode.get(code);
    if (known) return new SealedError(known.name, FRIENDLY[known.name] ?? known.msg, logs);
    if (ANCHOR[code]) return new SealedError(ANCHOR[code], `account validation failed (${ANCHOR[code]})`, logs);
    if (code === 1 && /Transfer: insufficient lamports/.test(text)) return new SealedError("InsufficientFunds", FRIENDLY.InsufficientFunds, logs);
  }
  if (/insufficient lamports|insufficient funds/i.test(text)) return new SealedError("InsufficientFunds", FRIENDLY.InsufficientFunds, logs);
  if (/already in use/i.test(text)) {
    // The runtime only says *which address* already exists. Callers that know what that address is
    // (nullifier, mint marker, context nullifier) translate it via Deployment's address hints.
    const m = text.match(/Address \{ address: ([1-9A-HJ-NP-Za-km-z]{32,44}),/);
    const se = new SealedError("AlreadyExists", "An account this action creates already exists (duplicate issuance, double spend or replay).", logs);
    if (m) se.address = m[1];
    return se;
  }
  return new SealedError("Unknown", (e?.message ?? String(e)).replace(/\s+/g, " ").slice(0, 300), logs);
}
