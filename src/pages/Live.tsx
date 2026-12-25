// Stream overlay: add as a Browser Source in OBS / TikTok Live Studio (1920×1080 landscape or 1080×1920 portrait).
// No wallet, no chrome. ?bg=transparent for a transparent background over your camera.
import { useEffect, useMemo, useRef, useState } from "react";
import qrcode from "qrcode-generator";
import { useListings, useMeta, attr } from "../lib/data";
import { useNocturne } from "../lib/nocturne";
import { sol } from "../lib/format";
import { CardArt, Countdown, phaseOf } from "../components/ui";

export function LivePage({ session }: { session: string }) {
  const { rows } = useListings(3000); const { now } = useNocturne();
  const l = rows?.find((x) => x.session === session);
  const meta = useMeta(l?.uri);
  const transparent = new URLSearchParams(location.hash.split("?")[1] ?? location.search).get("bg") === "transparent";
  const prev = useRef<number | null>(null); const [flash, setFlash] = useState(0);
  useEffect(() => { if (!l) return; if (prev.current !== null && l.bids > prev.current) setFlash((f) => f + 1); prev.current = l.bids; }, [l?.bids]);
  useEffect(() => { document.body.classList.add("live-body"); if (transparent) document.body.classList.add("transparent"); return () => document.body.classList.remove("live-body", "transparent"); }, [transparent]);
  if (!l) return <div className="live"><div className="live-wait">Waiting for the auction…</div></div>;
  const phase = phaseOf(l, now());
  const bidUrl = `${location.origin}${location.pathname}#/l/${session}`;
  return (
    <div className={`live phase-${phase}`}>
      <div className="live-card"><CardArt uri={l.uri} name={l.name} className="xl glow" /></div>
      <div className="live-info">
        <div className="live-kicker"><img src="/nocturne-mark-64.png" alt="" /> NOCTURNE · SEALED-BID AUCTION <span className="rec" /></div>
        <h1>{meta?.name ?? l.name}</h1>
        <div className="live-traits">{["Grade", "Rarity", "Element"].map((k) => attr(meta, k) !== undefined && <span key={k}>{k} <b>{String(attr(meta, k))}</b></span>)}</div>
        {phase === "live" && <>
          <div className="live-clock"><small>CLOSES IN</small><Countdown to={l.bidDeadline} big /></div>
          <div className="live-bids"><b key={flash} className={flash ? "bump" : ""}>{l.bids}</b> sealed {l.bids === 1 ? "bid" : "bids"}{flash > 0 && <span key={`f${flash}`} className="plus">+1</span>}</div>
          <div className="live-note">Amounts are hidden until the reveal · reserve {sol(l.reserve)}</div>
        </>}
        {phase === "revealing" && <div className="live-reveal pending"><small>BIDDING CLOSED</small><strong>Revealing…</strong></div>}
        {phase === "sold" && <div className="live-reveal sold"><small>SOLD FOR</small><strong>{sol(l.price)}</strong><span>{l.bids} sealed {l.bids === 1 ? "bid" : "bids"} · losing bids stay secret</span></div>}
        {phase === "nosale" && <div className="live-reveal nosale"><small>NO SALE</small><strong>Reserve not met</strong></div>}
        {phase === "live" && <div className="live-qr"><Qr text={bidUrl} /><span>Scan to bid<br /><b>privately</b></span></div>}
      </div>
    </div>
  );
}

function Qr({ text }: { text: string }) {
  const svg = useMemo(() => { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }, [text]);
  return <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} />;
}
