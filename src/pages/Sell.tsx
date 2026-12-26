import { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useNocturne } from "../lib/nocturne";
import { useCardInfo, useSealedIndex, useWalletCards } from "../lib/data";
import { go } from "../lib/router";
import { sol, toLamports } from "../lib/format";
import { ActionButton, CardArt, Spinner, Steps, TiltArt } from "../components/ui";
import { ConnectButton } from "../components/ConnectButton";
import { LockIcon } from "../components/Header";

const DURATIONS = [{ s: 120, label: "2 min" }, { s: 900, label: "15 min" }, { s: 3600, label: "1 hour" }, { s: 86400, label: "24 hours" }];
interface Pick { address: PublicKey; uri: string | null; name: string; sealed: boolean }

export function SellPage() {
  const { nx, market, wallet, priv } = useNocturne();
  const [bump, setBump] = useState(0);
  const cards = useWalletCards(bump); const index = useSealedIndex(bump + priv.cards.length);
  const [pick, setPick] = useState<Pick | null>(null);
  if (!wallet) return <div className="empty"><h3>Connect a wallet to sell</h3><p>Your cards appear here once you connect.</p><ConnectButton full /></div>;
  if (!market || !nx) return null;
  const sealed: Pick[] = priv.cards.map((n) => index.get(n.opening.asset)).filter((x): x is PublicKey => !!x).map((a) => ({ address: a, uri: null, name: "Sealed card", sealed: true }));
  if (pick) return <ListForm pick={pick} onBack={() => setPick(null)} />;
  return (
    <section>
      <div className="section-head">
        <h1>Sell a card</h1>
        {market.info.demoCards && <ActionButton className="btn ghost" busyLabel="Minting…" run={async () => { await market.mintDemo(wallet.publicKey); setBump((x) => x + 1); }}>+ Get a demo card</ActionButton>}
      </div>
      <p className="lead">Pick a card from <b>{market.info.title}</b>. Listing takes two wallet approvals: one seals the card into the vault, the next opens a sealed-bid auction.</p>
      <h2>In your wallet</h2>
      {!cards ? <Spinner label="Reading your wallet…" /> : cards.length === 0 ? <div className="empty"><h3>No cards in this wallet yet</h3><p>{market.info.demoCards ? "Get a free demo card (top right) to try listing one." : "Only cards from this collection can be listed."}</p></div> :
        <div className="grid small">{cards.map((c) => <CardPick key={c.address.toBase58()} p={{ address: c.address, uri: c.uri, name: c.name, sealed: false }} onPick={setPick} />)}</div>}
      {sealed.length > 0 && <>
        <h2><LockIcon /> Sealed in your vault</h2>
        <div className="grid small">{sealed.map((p) => <SealedPick key={p.address.toBase58()} p={p} onPick={setPick} />)}</div>
      </>}
    </section>
  );
}

function CardPick({ p, onPick }: { p: Pick; onPick: (p: Pick) => void }) {
  return <button className="tile pick" onClick={() => onPick(p)}><CardArt uri={p.uri} name={p.name} /><div className="tile-body"><h3>{p.name}</h3><span className="btn primary sm">List this card</span></div></button>;
}
function SealedPick({ p, onPick }: { p: Pick; onPick: (p: Pick) => void }) {
  const info = useCardInfo(p.address);
  return <CardPick p={{ ...p, uri: info?.uri ?? null, name: info?.name ?? p.name }} onPick={onPick} />;
}

function ListForm({ pick, onBack }: { pick: Pick; onBack: () => void }) {
  const { market, wallet, owner, purse, refresh } = useNocturne();
  const [reserve, setReserve] = useState("0.1"); const [minDep, setMinDep] = useState("0.05"); const [dur, setDur] = useState(900);
  const [privateProceeds, setPrivateProceeds] = useState(true);
  const [step, setStep] = useState<string | null>(null);
  const r = toLamports(reserve), m = toLamports(minDep);
  const problem = r === null ? "Reserve must be a SOL amount." : m === null ? "Minimum deposit must be a SOL amount." : null;
  const ORDER = ["seal", "auction", "list"];
  const LABELS = [pick.sealed ? "Card already sealed" : "Seal the card into the vault (approve in your wallet)", "Open the auction (approve in your wallet)", "Prove which card is listed (in your browser)"];
  return (
    <div className="listing">
      <div className="listing-art"><TiltArt uri={pick.uri} name={pick.name} className="xl" /></div>
      <div className="listing-side">
        <button className="back" onClick={onBack}>← Pick another card</button>
        <h1>{pick.name}</h1>
        <div className="box">
          <label>Reserve price<div className="input"><input inputMode="decimal" value={reserve} onChange={(e) => setReserve(e.target.value)} /><span>SOL</span></div></label>
          <small className="hint">The lowest price you accept. Public.</small>
          <label>Minimum deposit per bid<div className="input"><input inputMode="decimal" value={minDep} onChange={(e) => setMinDep(e.target.value)} /><span>SOL</span></div></label>
          <small className="hint">Bidders lock at least this much. Higher deposits filter out spam bids.</small>
          <label>Auction length</label>
          <div className="seg">{DURATIONS.map((d) => <button key={d.s} className={dur === d.s ? "on" : ""} onClick={() => setDur(d.s)}>{d.label}</button>)}</div>
          <label className="toggle"><input type="checkbox" checked={privateProceeds} onChange={(e) => setPrivateProceeds(e.target.checked)} /><span><b>Private proceeds</b> — the sale price lands in your private balance, not your wallet.</span></label>
          {problem && <small className="warn">{problem}</small>}
          {step && <Steps steps={LABELS} at={ORDER.indexOf(step)} />}
          <ActionButton disabled={!!problem} busyLabel="Listing…" run={async () => {
            let res; try { res = await market!.sealAndList(owner!, purse!, wallet!, pick.address,
              { reserve: r!, minDeposit: m!, bidSeconds: dur, proceedsTo: privateProceeds ? undefined : wallet!.publicKey }, (s) => setStep(s)); }
            catch (e) {
              // The listing may be live although its answer got lost. Only this wallet could have listed the card, so open it.
              await new Promise((ok) => setTimeout(ok, 5000)); // the node's index refreshes every 4 s
              const live = (await market!.listings().catch(() => [])).find((l) => l.state === "OPEN" && l.coreAsset === pick.address.toBase58());
              if (!live) throw e;
              setStep(null); void refresh(); return go(`l/${live.session}`);
            }
            setStep(null); await refresh(); go(`l/${res.session.toBase58()}`);
          }}>{pick.sealed ? "List sealed card" : "Seal & list"} · reserve {r !== null ? sol(r) : "—"}</ActionButton>
        </div>
        <p className="hint">After the auction: the winner gets the sealed card; if nobody meets the reserve, it comes back to your vault, still sealed.{market?.needsArcium && " The winner has 24 hours to collect it, and you are paid when they do. If they don't, the sale is cancelled and the card comes back to you."}</p>
      </div>
    </div>
  );
}
