// SEAL / UNSEAL of external Metaplex Core assets (programs/sealed_assets/src/instructions/seal.rs).
// A sealed asset sits in the program's vault; ownership moves privately as a normal note of a wrapper collection.
import { PublicKey } from "@solana/web3.js";
import type { Deployment } from "./deployment.ts";
import { Fe, h2f, fromBe } from "./field.ts";

/** Metaplex Core program (devnet and mainnet). */
export const MPL_CORE_ID = new PublicKey("CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d");

/** Asset id of a Core asset inside Nocturne. Mirrors seal.rs::core_asset_id. */
export const coreAssetId = (asset: PublicKey): Fe => h2f(new TextEncoder().encode("NSA/core/v1"), asset.toBytes());

export type SealState = "never" | "sealed" | "unsealed" | "seized";
const STATE: Record<number, SealState> = { 0: "never", 1: "sealed", 2: "unsealed", 3: "seized" };

/** Owner, collection, name and uri of a Core AssetV1 account (null if it is not a live Core asset). */
export function decodeCoreAsset(info: { owner: PublicKey; data: Uint8Array } | null): CoreAssetInfo | null {
  if (!info || !info.owner.equals(MPL_CORE_ID) || info.data.length < 34 || info.data[0] !== 1) return null;
  const data = info.data; const owner = new PublicKey(data.subarray(1, 33));
  const tag = data[33]; const collection = tag === 2 && data.length >= 66 ? new PublicKey(data.subarray(34, 66)) : null;
  let o = tag === 1 || tag === 2 ? 66 : 34; let name = "", uri = "";
  try {
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const rd = () => { const n = dv.getUint32(o, true); if (n > 4096) throw new Error("bad string"); o += 4; const v = new TextDecoder().decode(data.subarray(o, o + n)); o += n; return v; };
    name = rd(); uri = rd();
  } catch { /* name/uri unreadable: keep owner and collection */ }
  return { owner, collection, name, uri };
}
export interface CoreAssetInfo { owner: PublicKey; collection: PublicKey | null; name: string; uri: string }

/** Core assets of `collection` held by `owner` (one filtered RPC scan; use an indexer at scale). */
export async function coreAssetsOf(d: Deployment, owner: PublicKey, collection: PublicKey): Promise<(CoreAssetInfo & { address: PublicKey })[]> {
  const rows = await d.connection.getProgramAccounts(MPL_CORE_ID, { commitment: "confirmed", filters: [
    { memcmp: { offset: 0, bytes: "2" } /* key = AssetV1 (base58 of 0x01) */ }, { memcmp: { offset: 1, bytes: owner.toBase58() } }, { memcmp: { offset: 34, bytes: collection.toBase58() } }] });
  return rows.map((r) => ({ address: r.pubkey, ...decodeCoreAsset(r.account)! })).filter((x) => x.owner);
}

/** Core asset address of every card ever sealed into `wrapCollection`, by Nocturne asset id (see coreAssetId). */
export async function sealedCoreAssets(d: Deployment, wrapCollection: PublicKey): Promise<Map<Fe, PublicKey>> {
  const recs = await d.program.account.sealRecord.all([{ memcmp: { offset: 8 + 32, bytes: wrapCollection.toBase58() } }]);
  return new Map(recs.map((r: any) => [coreAssetId(r.account.coreAsset), r.account.coreAsset as PublicKey]));
}

export interface SealStatus {
  coreAsset: PublicKey;
  state: SealState;
  /** Nocturne wrapper collection the note belongs to (null if never sealed). */
  collection: PublicKey | null;
  /** True when the vault holds the asset right now. A "sealed" asset that is not in the vault was seized. */
  inVault: boolean;
  /** Current public owner of the Core asset (the vault while sealed), null if burned. */
  publicOwner: PublicKey | null;
  seals: number;
}

/** Public custody check. Run it before buying or bidding on a sealed asset. */
export async function sealStatus(d: Deployment, coreAsset: PublicKey): Promise<SealStatus> {
  const [rec, asset] = await d.connection.getMultipleAccountsInfo([d.pda.seal(coreAsset), coreAsset], "confirmed");
  const core = decodeCoreAsset(asset);
  const vault = d.pda.coreVault();
  let state: SealState = "never", collection: PublicKey | null = null, seals = 0;
  if (rec) {
    const r = d.program.coder.accounts.decode("sealRecord", rec.data) as any;
    state = STATE[r.state] ?? "never"; collection = r.collection; seals = r.seals;
  }
  const inVault = !!core && core.owner.equals(vault);
  if (state === "sealed" && !inVault) state = "seized";
  return { coreAsset, state, collection, inVault, publicOwner: core?.owner ?? null, seals };
}

/** A revealed auction listing: which asset id sits in seat 0 (wallet.joinSession(..., { revealAsset: true })). */
export interface RevealedListing { session: PublicKey; collection: PublicKey; assetId: Fe; createdAt: number }
export async function revealedListing(d: Deployment, session: PublicKey): Promise<RevealedListing | null> {
  const a = await d.connection.getAccountInfo(d.pda.listing(session), "confirmed");
  if (!a) return null;
  const l = d.program.coder.accounts.decode("listing", a.data) as any;
  return { session: l.session, collection: l.collection, assetId: fromBe(Uint8Array.from(l.assetId)), createdAt: Number(l.createdAt) };
}
/** True when `session` is a revealed listing of exactly this Core asset. Check sealStatus() too. */
export async function listingHoldsCore(d: Deployment, session: PublicKey, coreAsset: PublicKey): Promise<boolean> {
  const l = await revealedListing(d, session);
  return !!l && l.assetId === coreAssetId(coreAsset);
}
