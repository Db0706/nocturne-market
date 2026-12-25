import { useEffect, useRef, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import type { OwnerWallet } from "@nocturneprivacy/sealed-sdk";
import { useListings } from "../lib/data";
import { claimWin } from "../lib/claim";
import { useNocturne } from "../lib/nocturne";
import { Notice, Spinner } from "./ui";

// Auctions already known not to be this wallet's win (a decided winner never changes).
const notMine = new WeakMap<OwnerWallet, Set<string>>();
type Status = { session: string; name: string; state: "claiming" | "done" | "failed" };

/** On any page, with a wallet connected: claims cards this wallet won. The relayer pays; no wallet approval needed. */
export function AutoClaim() {
  const { market, owner, now, refresh } = useNocturne();
  const { rows } = useListings(10_000);
  const [status, setStatus] = useState<Status | null>(null);
  const busy = useRef(false);
  useEffect(() => { setStatus(null); }, [owner]);
  useEffect(() => {
    if (!market?.needsArcium || !owner || !rows || busy.current) return;
    const skip = notMine.get(owner) ?? new Set<string>(); notMine.set(owner, skip);
    const waiting = rows.filter((l) => l.state === "COMPUTE_PENDING" && l.sold && now() < l.computeDeadline && !skip.has(l.session));
    if (!waiting.length) return;
    busy.current = true;
    (async () => {
      for (const l of waiting) {
        try {
          const w = await market.arciumWin(owner, new PublicKey(l.session));
          if (!w.mine) { skip.add(l.session); continue; }
          if (!w.ready || w.claimed) continue;
          setStatus({ session: l.session, name: l.name, state: "claiming" });
          await claimWin(market, owner, l.session);
          skip.add(l.session); setStatus({ session: l.session, name: l.name, state: "done" });
          await refresh();
        } catch { setStatus((s) => (s?.session === l.session ? { ...s, state: "failed" } : s)); } // tried again on the next poll
      }
    })().finally(() => { busy.current = false; });
  }, [market, owner, rows, now, refresh]);
  if (!status) return null;
  const link = <a href={`#/l/${status.session}`}>{status.name}</a>;
  if (status.state === "claiming") return <Notice kind="ok"><Spinner /> You won {link}. Moving it into your vault…</Notice>;
  if (status.state === "done") return <Notice kind="ok">You won {link}. It is in your vault.</Notice>;
  return <Notice kind="error">You won {link}, but claiming it did not go through. Trying again; you can also open the listing and claim it there.</Notice>;
}
