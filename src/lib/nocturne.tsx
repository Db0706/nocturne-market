// App-wide state: the node connection, the user's wallet, and their private side (sealed cards + shielded balance).
// The private keys for notes and the purse are derived on this device from a wallet signature: nothing to back up,
// and the signature never leaves the browser.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { sha256 } from "@noble/hashes/sha256";
import { connectNode, NocturneNode, MarketClient, OwnerWallet, ShieldedKeys, ShieldedPurse, type OwnedNote } from "@nocturneprivacy/sealed-sdk";
import { NODE_URL } from "./config";
import { arciumCipher } from "./arcium";
import { ConnectedWallet, burner, connectInjected } from "./wallets";

const UNLOCK = new TextEncoder().encode(
  "Sealed market: unlock your private balance and sealed cards on this device.\n\n" +
  "This signature stays in your browser. It does not approve any transaction or spend anything.\n\nv1");

export interface PrivateState { balance: bigint; pending: bigint; cards: OwnedNote[]; syncing: boolean; syncedAt: number }
interface Ctx {
  nx: NocturneNode | null; market: MarketClient | null; nodeError: string | null;
  wallet: ConnectedWallet | null; owner: OwnerWallet | null; purse: ShieldedPurse | null;
  priv: PrivateState; connecting: boolean;
  connect(kind: "injected" | "burner"): Promise<void>; disconnect(): Promise<void>; refresh(): Promise<void>;
  /** Chain time (seconds), from the cluster clock: deadlines are enforced against it, not the local clock. */
  now(): number;
}
const C = createContext<Ctx | null>(null);
export const useNocturne = () => { const c = useContext(C); if (!c) throw new Error("NocturneProvider missing"); return c; };

const EMPTY: PrivateState = { balance: 0n, pending: 0n, cards: [], syncing: false, syncedAt: 0 };

export function NocturneProvider({ children }: { children: ReactNode }) {
  const [nx, setNx] = useState<NocturneNode | null>(null);
  const [nodeError, setNodeError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [owner, setOwner] = useState<OwnerWallet | null>(null);
  const [purse, setPurse] = useState<ShieldedPurse | null>(null);
  const [priv, setPriv] = useState<PrivateState>(EMPTY);
  const [connecting, setConnecting] = useState(false);
  const offset = useRef(0);

  useEffect(() => {
    let live = true;
    connectNode(NODE_URL).then((n) => { if (live) setNx(n); }).catch((e) => live && setNodeError(String(e?.detail ?? e?.message ?? e)));
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (!nx) return;
    const tick = async () => { const s = await nx.d.connection.getSlot("confirmed"); const t = await nx.d.connection.getBlockTime(s); if (t) offset.current = t - Date.now() / 1000; };
    tick().catch(() => {}); const id = setInterval(() => tick().catch(() => {}), 60_000); return () => clearInterval(id);
  }, [nx]);
  const base = useMemo(() => { try { return nx?.market() ?? null; } catch { return null; } }, [nx]);
  // Arcium market: bids and the listing's vault key are encrypted to the cluster. Ready once the cipher has loaded.
  const [market, setMarket] = useState<MarketClient | null>(null);
  useEffect(() => {
    if (!base) { setMarket(null); return; }
    if (!base.needsArcium) { setMarket(base); return; }
    const key = base.arciumMxeKey; let live = true;
    if (!key) { setNodeError("this market's auctions are decided by Arcium, but the node publishes no cluster key"); return; }
    arciumCipher(key).then((c) => { if (live) setMarket(base.useArcium(c)); }).catch((e) => live && setNodeError(`could not load the Arcium cipher: ${e?.message ?? e}`));
    return () => { live = false; };
  }, [base]);

  const syncing = useRef(false);
  const refresh = useCallback(async () => {
    if (!owner || !purse || !market || syncing.current) return;
    syncing.current = true; setPriv((p) => ({ ...p, syncing: true }));
    try {
      await Promise.all([owner.sync(), purse.sync()]);
      setPriv({ balance: purse.balance(), pending: purse.pendingPayouts(), cards: owner.live().filter((n) => n.opening.collection.equals(market.wrap)), syncing: false, syncedAt: Date.now() });
    } finally { syncing.current = false; setPriv((p) => ({ ...p, syncing: false })); }
  }, [owner, purse, market]);
  useEffect(() => { if (owner) { refresh().catch(() => {}); const id = setInterval(() => refresh().catch(() => {}), 15_000); return () => clearInterval(id); } }, [owner, refresh]);

  const connect = useCallback(async (kind: "injected" | "burner") => {
    if (!nx) return;
    setConnecting(true);
    try {
      const w = kind === "burner" ? burner() : await connectInjected();
      const sig = await w.signMessage(UNLOCK);
      const keys = new ShieldedKeys(sha256(new Uint8Array([...new TextEncoder().encode("sealed-market/v1"), ...sig])));
      const o = new OwnerWallet(nx.d, keys);
      setWallet(w); setOwner(o); setPurse(new ShieldedPurse(nx.d, keys)); setPriv(EMPTY);
      sessionStorage.setItem("sealed.wallet", kind);
    } finally { setConnecting(false); }
  }, [nx]);
  const disconnect = useCallback(async () => { await wallet?.disconnect(); setWallet(null); setOwner(null); setPurse(null); setPriv(EMPTY); sessionStorage.removeItem("sealed.wallet"); }, [wallet]);
  // Same tab, same wallet: reconnect after a reload (the burner silently; injected wallets ask again).
  useEffect(() => { if (nx && sessionStorage.getItem("sealed.wallet") === "burner") connect("burner").catch(() => {}); }, [nx, connect]);

  const now = useCallback(() => Math.floor(Date.now() / 1000 + offset.current), []);
  const value = { nx, market, nodeError, wallet, owner, purse, priv, connecting, connect, disconnect, refresh, now };
  return <C.Provider value={value}>{children}</C.Provider>;
}
