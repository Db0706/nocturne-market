import { useEffect, useMemo, useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { coreAssetId, type OwnedNote } from "@nocturneprivacy/sealed-sdk";
import { useListings, useMeta, attr, myBid } from "../lib/data";
import { depositFor, topUpFor } from "../lib/privacy";
import { useNocturne } from "../lib/nocturne";
import { explorer, short, sol, toLamports, LAMPORTS } from "../lib/format";
import { ActionButton, CopyButton, Countdown, Fact, Notice, PhasePill, Spinner, TiltArt, Timeline, phaseOf } from "../components/ui";
import { ConnectButton } from "../components/ConnectButton";
import { LockIcon } from "../components/Header";
import { lotNo } from "./Market";
import { claimWin } from "../lib/claim";

// Rent for the bid account, paid from the ticket and returned after settlement: keep a margin in the purse.
const BID_RENT_MARGIN = 10_000_000n;
// Per-deposit limit of the demo pool (see the hint under the form).
const MAX_PRIVATE_DEPOSIT = 10n * LAMPORTS;

export function ListingPage({ session }: { session: string }) {
  const { rows } = useListings(4000); const { nx, market, now, wallet, owner, purse, priv, refresh } = useNocturne();
  const l = rows?.find((x) => x.session === session);
  const meta = useMeta(l?.uri);
  // Kept here, not in UnsealBox: unsealing spends the note, which unmounts the box on the next refresh.
  const [unsealed, setUnsealed] = useState<{ delivered: boolean; to: string } | null>(null);
  const [verified, setVerified] = useState<{ ok: boolean; reason?: string } | null>(null);
  useEffect(() => {
    if (!market || !l) return;
    market.verifyListing(new PublicKey(session), new PublicKey(l.coreAsset)).then(setVerified).catch(() => setVerified({ ok: false, reason: "could not read the chain" }));
  }, [market, session, l?.coreAsset, l?.state]);
  // A new auction is on chain some seconds before the node lists it. Only say "not found" when the chain agrees, or after 90 s.
  const [missing, setMissing] = useState(false); const waiting = !!rows && !l;
  useEffect(() => {
    setMissing(false); if (!waiting || !market) return; let live = true;
    let key: PublicKey; try { key = new PublicKey(session); } catch { setMissing(true); return; }
    market.d.connection.getAccountInfo(key, "confirmed").then((a) => { if (live && !a) setMissing(true); }).catch(() => {});
    const id = setTimeout(() => setMissing(true), 90_000); return () => { live = false; clearTimeout(id); };
  }, [waiting, market, session]);
  if (!rows) return <div className="center"><Spinner label="Loading…" /></div>;
  if (!l && !missing) return <div className="center"><Spinner label="Confirming the auction…" /></div>;
  if (!l || !nx) return <Notice kind="error">Listing not found. <a href="#/">Back to the market</a></Notice>;
  const phase = phaseOf(l, now());
  // Arcium: decided, and waiting for the winner to take the card (settles right after).
  const collecting = phase === "sold" && l.state === "COMPUTE_PENDING";
  const mine = myBid.get(session);
  // Listed under a provider that cannot read bids encrypted to the cluster (a node fault on 25 December 2026).
  const undecidable = market?.needsArcium && l.state === "COMPUTE_PENDING" && !l.sold && verified?.ok === false && /not decided by Arcium/.test(verified.reason ?? "");
  const held = owner && priv.cards.find((n) => n.opening.asset === coreAssetId(new PublicKey(l.coreAsset)));
  const net = nx.manifest;

  return (
    <div className="listing">
      <div className="listing-art"><TiltArt uri={l.uri} name={l.name} className="xl" /></div>
      <div className="listing-side">
        <div className="row"><span className="lot-row"><span className="lot">LOT {lotNo(session)}</span><PhasePill phase={phase} /></span><div className="listing-tools"><CopyButton text={location.href} /><a className="stream-link" href={`#/live/${session}`} target="_blank" rel="noreferrer">Stream overlay ↗</a></div></div>
        <h1>{meta?.name ?? l.name}</h1>
        {meta && <div className="traits">{["Grade", "Rarity", "Element", "Cert"].map((k) => attr(meta, k) !== undefined && <span key={k}><small>{k}</small>{String(attr(meta, k))}</span>)}</div>}

        <Timeline phase={phase} unsettled={collecting} />
        {phase === "live" && <div className="clock is-live"><small>Bidding closes in</small><Countdown to={l.bidDeadline} big /></div>}
        {phase === "revealing" && undecidable && <Notice kind="error">This auction cannot be decided: {verified?.reason}. Nobody can open the bids. Every deposit is refunded and the card goes back to the seller automatically in <Countdown to={l.computeDeadline} />.</Notice>}
        {phase === "revealing" && !undecidable && <div className="clock"><small>Bidding closed</small><span className="countdown big"><Spinner /> Revealing…</span><span className="hint">{market?.needsArcium ? "Arcium's cluster is comparing the encrypted bids. Nobody sees them, not even the node. Usually under a minute." : "Opening the sealed bids to find the winner. Usually under a minute."}</span></div>}
        {phase === "sold" && <div className="reveal"><small>Sold for</small><strong>{sol(l.price)}</strong><span>{l.bids} sealed {l.bids === 1 ? "bid" : "bids"}. Losing amounts stay secret.</span>{collecting && <span className="hint">Waiting for the winner to collect the card: <Countdown to={l.computeDeadline} /> left. After that the sale is cancelled and the card goes back to the seller.</span>}</div>}
        {phase === "nosale" && <div className="reveal muted"><small>No sale</small><strong>{l.sold ? "Not collected" : l.bids === 0 ? "No bids" : "Reserve not met"}</strong><span>{l.sold ? "The winner did not collect the card in time. Their deposit is refunded and the card goes back to the seller, sealed." : "The card goes back to the seller, sealed."}</span></div>}

        <div className="facts">
          <Fact k="Reserve">{sol(l.reserve)}</Fact>
          <Fact k="Min. deposit">{sol(l.minDeposit)}</Fact>
          <Fact k="Sealed bids">{l.bids}</Fact>
          <Fact k="Seller"><a href={explorer("address", l.seller, net.network, net.rpc)} target="_blank" rel="noreferrer">{short(l.seller)}</a></Fact>
          <Fact k="Card"><a href={explorer("address", l.coreAsset, net.network, net.rpc)} target="_blank" rel="noreferrer">{short(l.coreAsset)}</a></Fact>
        </div>
        {verified && (verified.ok
          ? <div className="verified"><LockIcon /> Verified on chain: this listing holds this card, and the card is in the vault.</div>
          : phase === "live" && <Notice kind="error">Not verified: {verified.reason}. Do not bid.</Notice>)}

        {mine && <div className="mybid"><LockIcon /><span>Your sealed bid: <b>{sol(mine.amount)}</b> (deposit {sol(mine.deposit)}). Only this browser knows the amount.</span></div>}
        {phase === "live" && (wallet ? <BidForm session={session} reserve={BigInt(l.reserve)} minDeposit={BigInt(l.minDeposit)} canBid={verified?.ok !== false} /> : <div className="box"><h3>Want this card?</h3><p>Connect a wallet to place a sealed bid. Nobody will see the amount.</p><ConnectButton full /></div>)}
        {market?.needsArcium && phase === "sold" && owner && !held && <ArciumClaimBox session={session} deadline={l.computeDeadline} />}
        {held && unsealed === null && (phase === "sold" || phase === "nosale") && <UnsealBox note={held} coreAsset={l.coreAsset} won={phase === "sold"} onDone={setUnsealed} />}
        {unsealed?.delivered && <Notice kind="ok">Delivered. The chain shows the card in <b className="addr">{unsealed.to}</b>.</Notice>}
        {unsealed?.delivered === false && <Notice kind="error">The issuer moved or burned this card while it was sealed: the note was consumed but no card could be delivered.</Notice>}
        {purse && priv.pending > 0n && (
          <div className="box"><p>{sol(priv.pending)} is waiting for you (refund or proceeds).</p>
            <ActionButton run={async () => { await purse.claimPayouts(); await refresh(); }} busyLabel="Claiming…">Claim to private balance</ActionButton></div>
        )}
      </div>
    </div>
  );
}

function BidForm({ session, reserve, minDeposit, canBid }: { session: string; reserve: bigint; minDeposit: bigint; canBid: boolean }) {
  const { market, wallet, owner, purse, priv, refresh } = useNocturne();
  const [amount, setAmount] = useState(""); const [deposit, setDeposit] = useState(""); const [priv8, setPriv8] = useState(true);
  const [done, setDone] = useState<string | null>(null);
  const a = toLamports(amount); const dep = deposit ? toLamports(deposit) : a !== null && a > 0n ? depositFor(a, minDeposit) : a;
  const problem = useMemo(() => {
    if (!amount) return null; if (a === null || a <= 0n) return "Enter an amount in SOL.";
    if (dep === null) return "Enter a deposit in SOL."; if (dep < a) return "The deposit must cover your bid.";
    if (dep < minDeposit) return `The deposit must be at least ${sol(minDeposit)}.`;
    return null;
  }, [amount, deposit, a, dep, minDeposit]);
  // What the wallet can spend on a top-up (keeps a little for fees); null until known.
  const [walletAvail, setWalletAvail] = useState<bigint | null>(null);
  useEffect(() => {
    if (!market || !wallet) return; let live = true;
    market.d.connection.getBalance(wallet.publicKey, "confirmed").then((l) => { if (live) setWalletAvail(BigInt(l) - 10_000_000n); }).catch(() => {});
    return () => { live = false; };
  }, [market, wallet, priv.balance]);
  const topUp = priv8 && dep !== null && a !== null ? topUpFor(dep, BID_RENT_MARGIN, priv.balance, MAX_PRIVATE_DEPOSIT, walletAvail) : 0n;
  const run = async () => {
    if (!market || !owner || !purse || !wallet || a === null || dep === null) return;
    if (priv8 && topUp > 0n) { await purse.deposit(wallet, topUp); await purse.sync(); }
    await market.bid(owner, priv8 ? purse : wallet, new PublicKey(session), a, dep);
    myBid.set(session, a, dep); setDone(sol(a)); setAmount(""); setDeposit(""); await refresh();
  };
  return (
    <div className="box bid">
      <label>Your bid<div className="input"><input inputMode="decimal" placeholder={(Number(reserve) / 1e9).toString()} value={amount} onChange={(e) => setAmount(e.target.value)} /><span>SOL</span></div></label>
      {a !== null && a > 0n && a < reserve && <small className="warn">Below the reserve ({sol(reserve)}): this bid cannot win.</small>}
      <details><summary>Deposit (public): {dep !== null && dep > 0n ? sol(dep) : "rounded up from your bid"}</summary>
        <p className="hint">Everyone sees your deposit, never your bid. It is rounded up to a standard size (0.1, 0.25, 0.5, 1, 2.5, 5, 10 SOL…) so it only shows that your bid is below that. The difference comes back after the auction. Set your own if you want to hide it further.</p>
        <div className="input"><input inputMode="decimal" placeholder={amount || "0"} value={deposit} onChange={(e) => setDeposit(e.target.value)} /><span>SOL</span></div>
      </details>
      <label className="toggle"><input type="checkbox" checked={priv8} onChange={(e) => setPriv8(e.target.checked)} /><span><b>Private bid</b> — pay from your private balance so your wallet is not linked to this bid.</span></label>
      {priv8 && topUp > 0n && a !== null && !problem && <small className="hint">Adds {sol(topUp)} to your private balance first (one wallet signature). The top-up is public, so it is rounded to a standard size; what is left stays in your private balance for next time.</small>}
      {!priv8 && <small className="warn">Your wallet will be visible as a bidder on this auction.</small>}
      {problem && <small className="warn">{problem}</small>}
      <ActionButton run={run} disabled={!canBid || !amount || !!problem} busyLabel={priv8 && topUp > 0n ? "Adding funds, then sealing…" : "Sealing your bid…"}>
        Place sealed bid
      </ActionButton>
      {market?.needsArcium && <small className="hint">If you win, come back with this wallet connected within 24 hours of the close to collect the card. Otherwise the sale is cancelled and your deposit is refunded.</small>}
      {done && <Notice kind="ok">{market?.needsArcium ? `Encrypted bid of ${done} placed. Only Arcium's cluster works with it; losing amounts are never revealed.` : `Sealed bid of ${done} placed. Nobody can see the amount until the reveal.`}</Notice>}
      <small className="hint">{market?.needsArcium ? "Your bid is encrypted to Arcium's MPC cluster in your browser: not the node, nor any single cluster node, can read it." : "Proving runs in your browser and takes a few seconds."} Max {sol(LAMPORTS * 10n, 0)} per private deposit on this demo.</small>
    </div>
  );
}

/** Arcium auction, after the decision: if this wallet won, take the card (the cluster delivered its key to the winner only). */
function ArciumClaimBox({ session, deadline }: { session: string; deadline: number }) {
  const { market, owner, refresh } = useNocturne();
  const [st, setSt] = useState<{ mine: boolean; ready: boolean; claimed: boolean } | null>(null);
  const [bump, setBump] = useState(0);
  useEffect(() => {
    if (!market || !owner) return; let live = true;
    const load = () => market.arciumWin(owner, new PublicKey(session)).then((x) => live && setSt(x)).catch(() => {});
    load(); const id = setInterval(load, 4000); return () => { live = false; clearInterval(id); };
  }, [market, owner, session, bump]);
  if (!st?.mine) return null;
  if (st.claimed) return <div className="box won"><h3>You won this card</h3><p><Spinner /> Claimed. Settling the sale, then the card shows up here, sealed in your vault.</p></div>;
  return (
    <div className="box won">
      <h3>You won this card</h3>
      <p>Arcium's cluster picked your bid and sent the card's key to you alone. It moves into your vault automatically, with no wallet approval. If it has not arrived in a minute, claim it here.</p>
      <p>Claim within <b><Countdown to={deadline} /></b>. After that the sale is cancelled and your deposit is refunded.</p>
      {st.ready
        ? <ActionButton className="btn chrome" busyLabel="Claiming…" run={async () => { await claimWin(market!, owner!, session); setBump((x) => x + 1); await refresh(); }}>Claim the card</ActionButton>
        : <p className="hint"><Spinner /> Waiting for the cluster to deliver the key…</p>}
    </div>
  );
}

function UnsealBox({ note, coreAsset, won, onDone }: { note: OwnedNote; coreAsset: string; won: boolean; onDone: (r: { delivered: boolean; to: string }) => void }) {
  const { owner, wallet, refresh } = useNocturne();
  const [to, setTo] = useState(wallet?.publicKey.toBase58() ?? "");
  const mine = wallet?.publicKey.toBase58(); const dest = to.trim();
  return (
    <div className="box won">
      <h3>{won ? "You won this card" : "This card is back in your vault"}</h3>
      <p>It is sealed in your vault. Unseal it to any wallet to hold it publicly again, or keep it sealed and relist it.</p>
      <label>Send the card to<div className="input"><input value={to} onChange={(e) => setTo(e.target.value)} spellCheck={false} /></div></label>
      {dest && <small className={dest === mine ? "hint" : "warn"}>{dest === mine ? "This is the wallet you are connected with." : "This is not the wallet you are connected with. Check the address: it cannot be undone."}</small>}
      <ActionButton className="btn chrome" disabled={!dest} run={async () => { const r = await owner!.unsealCore(note, new PublicKey(coreAsset), new PublicKey(dest)); onDone({ delivered: r.delivered, to: dest }); await refresh(); }} busyLabel="Unsealing…">Unseal to this wallet</ActionButton>
    </div>
  );
}
