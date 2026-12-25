import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useNocturne } from "../lib/nocturne";
import { useCardInfo, useSealedIndex } from "../lib/data";
import type { OwnedNote } from "@nocturneprivacy/sealed-sdk";
import { short, sol, toLamports } from "../lib/format";
import { ActionButton, CardArt, Spinner } from "../components/ui";
import { LockIcon } from "../components/Header";

export function VaultPage() {
  const { nx, wallet, owner, purse, priv, refresh } = useNocturne();
  const index = useSealedIndex(priv.cards.length);
  const [dep, setDep] = useState("0.5"); const [wd, setWd] = useState(""); const [to, setTo] = useState("");
  if (!wallet || !purse || !owner || !nx) return <div className="empty"><h3>Connect a wallet to open your vault</h3><p>Your private balance and sealed cards live here.</p></div>;
  const localnet = nx.manifest.network === "localnet";
  return (
    <section className="vault">
      <h1><LockIcon size={26} /> Your vault</h1>
      <p className="lead">Only this device can see what is in here: it is unlocked by your wallet signature, and nothing about it is linked to your wallet on chain.</p>
      <div className="vault-grid">
        <div className="box balance-card">
          <small>Private balance</small>
          <div className="big-num">{priv.syncedAt ? sol(priv.balance, 4) : <Spinner />}</div>
          {priv.pending > 0n && <><p>{sol(priv.pending)} waiting (refunds or proceeds).</p><ActionButton run={async () => { await purse.claimPayouts(); await refresh(); }} busyLabel="Claiming…">Claim</ActionButton></>}
          <hr />
          <label>Add from your wallet<div className="input"><input inputMode="decimal" value={dep} onChange={(e) => setDep(e.target.value)} /><span>SOL</span></div></label>
          <small className="hint">This top-up is public (wallet and amount). What you do with it afterwards is not.</small>
          <ActionButton disabled={!toLamports(dep)} busyLabel="Adding…" run={async () => { await purse.deposit(wallet, toLamports(dep)!); await refresh(); }}>Add privately</ActionButton>
          <hr />
          <label>Withdraw to<div className="input"><input placeholder="any wallet address" value={to} onChange={(e) => setTo(e.target.value)} spellCheck={false} /></div></label>
          <div className="input"><input inputMode="decimal" placeholder="amount" value={wd} onChange={(e) => setWd(e.target.value)} /><span>SOL</span></div>
          <small className="hint">The destination and amount are public. Use a fresh wallet to keep it unlinked.</small>
          <ActionButton className="btn ghost" disabled={!toLamports(wd) || !to} busyLabel="Withdrawing…" run={async () => { await purse.withdraw(new PublicKey(to.trim()), toLamports(wd)!); await refresh(); }}>Withdraw</ActionButton>
          {localnet && <><hr /><ActionButton className="btn ghost" busyLabel="Airdropping…" run={async () => { const r = await fetch(`${nx.url}/faucet`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ publicKey: wallet.publicKey.toBase58(), sol: 2 }) }); if (!r.ok) throw new Error("faucet refused"); }}>Get 2 test SOL (localnet)</ActionButton></>}
          {nx.manifest.network === "devnet" && <small className="hint">Need devnet SOL? Use faucet.solana.com with your wallet address.</small>}
        </div>
        <div>
          <h2>Sealed cards</h2>
          {priv.cards.length === 0 ? <div className="empty">No sealed cards. Win an auction, or <a href="#/sell">seal one to sell it</a>.</div> :
            <div className="grid small">{priv.cards.map((n) => { const a = index.get(n.opening.asset); return a ? <SealedCard key={n.cm.toString()} note={n} asset={a} /> : null; })}</div>}
        </div>
      </div>
    </section>
  );
}
function SealedCard({ note, asset }: { note: OwnedNote; asset: PublicKey }) {
  const { owner, wallet, refresh } = useNocturne(); const info = useCardInfo(asset);
  return (
    <div className="tile"><CardArt uri={info?.uri} name={info?.name} />
      <div className="tile-body"><h3>{info?.name ?? "Sealed card"}</h3>
        <div className="row"><a className="btn primary sm" href="#/sell">List</a>
          <ActionButton className="btn ghost sm" busyLabel="Unsealing…" run={async () => { await owner!.unsealCore(note, asset, wallet!.publicKey); await refresh(); }}>Unseal to {short(wallet!.publicKey.toBase58())}</ActionButton></div>
      </div>
    </div>
  );
}
