import { useMemo, useState } from "react";
import type { MarketListing } from "@nocturneprivacy/sealed-sdk";
import { useListings } from "../lib/data";
import { useNocturne } from "../lib/nocturne";
import { sol } from "../lib/format";
import { CardArt, Countdown, Notice, PhasePill, Spinner, phaseOf } from "../components/ui";
import { LockIcon } from "../components/Header";

export function MarketPage() {
  const { rows, error } = useListings(); const { now } = useNocturne();
  const [tab, setTab] = useState<"live" | "ended">("live");
  const t = now();
  const [live, ended] = useMemo(() => {
    const ok = (rows ?? []).filter((l) => l.inVault || l.sold);
    return [ok.filter((l) => phaseOf(l, t) === "live").sort((a, b) => a.bidDeadline - b.bidDeadline), ok.filter((l) => phaseOf(l, t) !== "live")];
  }, [rows, Math.floor(t / 5)]);
  const show = tab === "live" ? live : ended;
  const soldLots = ended.filter((l) => phaseOf(l, t) === "sold"); // not sales the winner never collected
  const bids = live.reduce((n, l) => n + l.bids, 0); const sold = soldLots.length;
  return (
    <>
      <section className="hero">
        <div className="kicker">The back room · sealed-bid card auctions</div>
        <h1>No names.<br />No numbers.<br /><em className="chrome-text">Just the card.</em></h1>
        <p>Bids go in sealed. Nobody sees what you bid, or that you bid at all. When the clock runs out the highest bid takes it, and every losing bid stays <span className="redact">buried forever</span>.</p>
        <div className="hero-cta"><a className="btn primary" href="#/sell">Consign a card</a><a className="btn ghost" href="#/about">What stays hidden</a></div>
        <div className="stats">
            <div><b>{live.length}</b><span>lots open</span></div>
            <div><b>{bids}</b><span>sealed bids</span></div>
            <div><b>{sold}</b><span>gone</span></div>
        </div>
      </section>
      {soldLots.length > 0 && <Ticker rows={soldLots.slice(0, 12)} />}
      <section className="rules">
        <h2>House rules</h2>
        <ol>
          <li><b>The card goes in the vault.</b> Sealed on chain before the lot opens. The listing proves which card is inside.</li>
          <li><b>Bids go in blind.</b> Encrypted in your browser. Pay from your private balance and your wallet never shows.</li>
          <li><b>Only the price comes out.</b> Highest bid wins. Losers stay anonymous, and so do their numbers.</li>
        </ol>
      </section>
      <div className="tabs">
        <button className={tab === "live" ? "on" : ""} onClick={() => setTab("live")}>Live <span>{live.length}</span></button>
        <button className={tab === "ended" ? "on" : ""} onClick={() => setTab("ended")}>Ended <span>{ended.length}</span></button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {!rows ? <div className="center"><Spinner label="Loading listings…" /></div> :
        show.length === 0 ? <div className="empty">{tab === "live" ? <><h3>The room is quiet</h3><p>No lots open. Bring one in: get a demo card and consign it in under a minute.</p><a className="btn primary" href="#/sell">Consign a card</a></> : <p>Nothing has ended yet.</p>}</div> :
        <div className="grid">{show.map((l) => <ListingTile key={l.session} l={l} now={t} />)}</div>}
    </>
  );
}

/** Lot number for display, derived from the auction address (same address, same number). */
export function lotNo(session: string) { let h = 0; for (const c of session) h = (h * 31 + c.charCodeAt(0)) % 9973; return String(h % 1000).padStart(3, "0"); }

function Ticker({ rows }: { rows: MarketListing[] }) {
  const items = rows.map((l) => <span key={l.session}>LOT {lotNo(l.session)} · {l.name} · <b>{sol(l.price)}</b> · buyer <i className="redact">████████</i></span>);
  return <div className="ticker" aria-label="Recent sales"><div>{items}{items}</div></div>;
}

function ListingTile({ l, now }: { l: MarketListing; now: number }) {
  const phase = phaseOf(l, now);
  return (
    <a className="tile" href={`#/l/${l.session}`}>
      <CardArt uri={l.uri} name={l.name} />
      <div className="tile-body">
        <div className="tile-top"><span className="lot">LOT {lotNo(l.session)}</span>{phase === "live" ? <Countdown to={l.bidDeadline} /> : <PhasePill phase={phase} />}</div>
        <h3>{l.name}</h3>
        <div className="tile-facts">
          {phase === "sold" ? <span>Went for <b>{sol(l.price)}</b></span> : <span>Top bid <i className="redact">█████</i></span>}
          <span className="sealed-tag"><LockIcon size={12} /><b>{l.bids}</b> {l.bids === 1 ? "bid" : "bids"}</span>
        </div>
      </div>
    </a>
  );
}
