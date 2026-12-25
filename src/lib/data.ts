import { useEffect, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { coreAssetsOf, sealedCoreAssets, type CardMetadata, type MarketListing } from "@nocturneprivacy/sealed-sdk";
import { useNocturne } from "./nocturne";

/** Polls the node's listing index. */
export function useListings(everyMs = 5000) {
  const { market } = useNocturne();
  const [rows, setRows] = useState<MarketListing[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!market) return; let live = true;
    const load = () => market.listings().then((r) => { if (live) { setRows(r); setError(null); } }).catch((e) => live && setError(String(e?.detail ?? e?.message ?? e)));
    load(); const id = setInterval(load, everyMs); return () => { live = false; clearInterval(id); };
  }, [market, everyMs]);
  return { rows, error };
}

const metaCache = new Map<string, Promise<CardMetadata | null>>();
/** A card's off-chain metadata (name, image, attributes), cached per uri. */
export function useMeta(uri: string | null | undefined) {
  const { market } = useNocturne();
  const [meta, setMeta] = useState<CardMetadata | null>(null);
  useEffect(() => {
    if (!uri || !market) return; let live = true;
    if (!metaCache.has(uri)) metaCache.set(uri, market.metadata(uri));
    metaCache.get(uri)!.then((m) => live && setMeta(m)); return () => { live = false; };
  }, [uri, market]);
  return meta;
}
export const attr = (m: CardMetadata | null, k: string) => m?.attributes?.find((a) => a.trait_type === k)?.value;

export interface WalletCard { address: PublicKey; name: string; uri: string }
/** Cards of this market's Core collection in the connected public wallet. */
export function useWalletCards(bump = 0) {
  const { nx, market, wallet } = useNocturne();
  const [cards, setCards] = useState<WalletCard[] | null>(null);
  useEffect(() => {
    if (!nx || !market || !wallet) { setCards(null); return; } let live = true;
    coreAssetsOf(nx.d, wallet.publicKey, market.coreCollection).then((r) => live && setCards(r.map((x) => ({ address: x.address, name: x.name, uri: x.uri })))).catch(() => live && setCards([]));
    return () => { live = false; };
  }, [nx, market, wallet, bump]);
  return cards;
}

/** Map from Nocturne asset id to Core address for cards sealed into this market (to show a note's card). */
export function useSealedIndex(bump = 0) {
  const { nx, market } = useNocturne();
  const [index, setIndex] = useState<Map<bigint, PublicKey>>(new Map());
  useEffect(() => {
    if (!nx || !market) return; let live = true;
    sealedCoreAssets(nx.d, market.wrap).then((m) => live && setIndex(m)).catch(() => {});
    return () => { live = false; };
  }, [nx, market, bump]);
  return index;
}

/** Re-render every second (countdowns). */
export function useTick(ms = 1000) {
  const [, set] = useState(0);
  useEffect(() => { const id = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(id); }, [ms]);
}

/** The amount of the user's own sealed bid on a session: only this browser knows it. */
export const myBid = {
  get: (session: string): { amount: string; deposit: string; at: number } | null => { try { return JSON.parse(localStorage.getItem(`sealed.bid.${session}`) ?? "null"); } catch { return null; } },
  set: (session: string, amount: bigint, deposit: bigint) => localStorage.setItem(`sealed.bid.${session}`, JSON.stringify({ amount: amount.toString(), deposit: deposit.toString(), at: Date.now() })),
};

/** A Core card's name and metadata uri, from the node (cached per address). */
const cardCache = new Map<string, Promise<{ uri: string; name: string } | null>>();
export function useCardInfo(asset: PublicKey | null) {
  const { market } = useNocturne(); const [info, setInfo] = useState<{ uri: string; name: string } | null>(null);
  const key = asset?.toBase58();
  useEffect(() => {
    if (!market || !key) return; let live = true;
    if (!cardCache.has(key)) cardCache.set(key, market.card(key).then((c) => ({ uri: c.uri, name: c.name })).catch(() => null));
    cardCache.get(key)!.then((i) => live && setInfo(i)); return () => { live = false; };
  }, [market, key]);
  return info;
}
