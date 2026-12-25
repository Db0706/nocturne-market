import { useRef, useState, type ReactNode } from "react";
import type { MarketListing } from "@nocturneprivacy/sealed-sdk";
import { useMeta, useTick } from "../lib/data";
import { duration, errText } from "../lib/format";
import { useNocturne } from "../lib/nocturne";

export function CardArt({ uri, name, className = "" }: { uri: string | null | undefined; name?: string; className?: string }) {
  const meta = useMeta(uri); const [loaded, setLoaded] = useState(false);
  return (
    <div className={`card-art ${loaded ? "loaded" : ""} ${className}`}>
      {meta?.image && <img src={meta.image} alt={meta?.name ?? name ?? "card"} onLoad={() => setLoaded(true)} draggable={false} />}
    </div>
  );
}

export type Phase = "live" | "revealing" | "sold" | "nosale";
export function phaseOf(l: MarketListing, now: number): Phase {
  // Sold once a winner is decided. Arcium auctions settle only after the winner claims, so do not wait for SETTLED.
  if (l.sold && !["REFUNDABLE", "REFUNDED"].includes(l.state)) return "sold";
  if (["REFUNDABLE", "REFUNDED"].includes(l.state) || (l.state === "RESULT_VERIFIED" && !l.sold)) return "nosale";
  if (l.state === "OPEN" && now < l.bidDeadline) return "live";
  return "revealing";
}
const PHASE_LABEL: Record<Phase, string> = { live: "Live", revealing: "Revealing", sold: "Sold", nosale: "No sale" };
export const PhasePill = ({ phase }: { phase: Phase }) => <span className={`pill pill-${phase}`}>{phase === "live" && <i className="dot" />}{PHASE_LABEL[phase]}</span>;

export function Countdown({ to, big = false }: { to: number; big?: boolean }) {
  useTick(); const { now } = useNocturne(); const left = to - now();
  return <span className={`countdown ${big ? "big" : ""} ${left < 60 && left > 0 ? "soon" : ""}`}>{left > 0 ? duration(left) : "ended"}</span>;
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "ok"; children: ReactNode }) {
  return <div className={`notice notice-${kind}`}>{children}</div>;
}

export function Spinner({ label }: { label?: string }) { return <span className="spinner-wrap"><span className="spinner" />{label}</span>; }

/** A button that runs an async action, shows progress, and reports the error inline. */
export function ActionButton({ run, children, className = "btn primary", disabled, busyLabel }: { run: () => Promise<unknown>; children: ReactNode; className?: string; disabled?: boolean; busyLabel?: string }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <button className={className} disabled={disabled || busy} onClick={async () => { setBusy(true); setErr(null); try { await run(); } catch (e: any) { setErr(errText(e)); } finally { setBusy(false); } }}>
        {busy ? <Spinner label={busyLabel ?? "Working…"} /> : children}
      </button>
      {err && <Notice kind="error">{err}</Notice>}
    </>
  );
}

export function Fact({ k, children }: { k: string; children: ReactNode }) { return <div className="fact"><span>{k}</span><b>{children}</b></div>; }

/** Where an auction is: listed → bidding → reveal → settled. */
export function Timeline({ phase, unsettled = false }: { phase: Phase; unsettled?: boolean }) {
  const at = unsettled ? 3 : { live: 1, revealing: 2, sold: 4, nosale: 4 }[phase];
  const steps = ["Listed", "Bidding", "Reveal", phase === "nosale" ? "No sale" : unsettled ? "Collecting" : "Settled"];
  return <div className="timeline" aria-label="Auction progress">{steps.map((s, i) => <div key={s} className={i < at ? "done" : i === at ? "now" : ""}>{s}</div>)}</div>;
}

/** Card art that leans toward the pointer (desktop only; still on touch and reduced motion). */
export function TiltArt(props: { uri: string | null | undefined; name?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    ref.current.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg)`;
  };
  return <div ref={ref} className="tilt" onPointerMove={move} onPointerLeave={() => ref.current && (ref.current.style.transform = "")}><CardArt {...props} /></div>;
}

export function CopyButton({ text, label = "Copy link" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return <button onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>{done ? "Copied ✓" : label}</button>;
}

/** Numbered progress for multi-signature actions. */
export function Steps({ steps, at }: { steps: string[]; at: number }) {
  return <ol className="steps">{steps.map((s, i) => <li key={s} className={i < at ? "done" : i === at ? "now" : ""}><i>{i < at ? "✓" : i + 1}</i>{s}</li>)}</ol>;
}
