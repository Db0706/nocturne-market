import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useNocturne } from "../lib/nocturne";
import { useCardInfo, useSealedIndex } from "../lib/data";
import type { OwnedNote } from "@nocturneprivacy/sealed-sdk";
import { short, sol, toLamports } from "../lib/format";
import { ActionButton, CardArt, Notice, Spinner } from "../components/ui";
import { ConnectButton } from "../components/ConnectButton";
import { LockIcon } from "../components/Header";
import { parseAddress, withdrawTo } from "../lib/withdraw";

export function VaultPage() {
  const { nx, wallet, owner, purse, priv, refresh } = useNocturne();
  const index = useSealedIndex(priv.cards.length);
  const [dep, setDep] = useState("0.5"); 
  if (!wallet || !purse || !owner || !nx) return <div className="empty"><h3>Connect a wallet to open your vault</h3><p>Your private balance and sealed cards live here.</p><ConnectButton full /></div>;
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
          <Withdraw />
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
function Withdraw() {
  const { nx, wallet, purse, priv, refresh } = useNocturne();
  const [amount, setAmount] = useState(""); const [to, setTo] = useState(""); const [done, setDone] = useState<string | null>(null);
  const dest = parseAddress(to), lam = toLamports(amount);
  const problem = to.trim() && !dest ? "That is not a Solana wallet address." : amount && (lam === null || lam <= 0n) ? "Enter an amount in SOL." : lam !== null && lam > priv.balance ? `You have ${sol(priv.balance, 6)} in your private balance.` : null;
  // Exact, unlike the rounded balance shown above: every last lamport.
  const max = () => { const s = priv.balance.toString().padStart(10, "0"); setAmount(`${s.slice(0, -9)}.${s.slice(-9)}`.replace(/\.?0+$/, "")); setDone(null); };
  return (
    <>
      <label>Withdraw to<div className="input"><input placeholder="any wallet address" value={to} onChange={(e) => { setTo(e.target.value); setDone(null); }} spellCheck={false} autoCapitalize="none" autoCorrect="off" /></div></label>
      <div className="input"><input inputMode="decimal" placeholder="amount" aria-label="Amount to withdraw" value={amount} onChange={(e) => { setAmount(e.target.value); setDone(null); }} /><button type="button" className="max" disabled={priv.balance === 0n} onClick={max}>MAX</button><span>SOL</span></div>
      {problem ? <small className="warn">{problem}</small>
        : dest && wallet && dest.equals(wallet.publicKey) ? <small className="warn">This is the wallet you are connected with. Withdrawing here is public, so it links your wallet to this money. A fresh wallet keeps it separate.</small>
        : <small className="hint">The destination and amount are public. Use a fresh wallet to keep it unlinked.</small>}
      <ActionButton className="btn ghost wide" disabled={!lam || !dest || !!problem} busyLabel="Withdrawing…" run={async () => {
        setDone(null); await withdrawTo(nx!.d.connection, purse!, dest!, lam!);
        // The new balance first: MAX pressed right after "Sent" must not fill in the old one.
        setAmount(""); await refresh().catch(() => {}); setDone(`Sent ${sol(lam!, 9)} to ${short(dest!.toBase58())}.`);
      }}>Withdraw</ActionButton>
      {done && <Notice kind="ok">{done}</Notice>}
    </>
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
