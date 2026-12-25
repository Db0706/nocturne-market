import type { JSX } from "react";
import { useNocturne } from "../lib/nocturne";
import { ALLOW_BURNER } from "../lib/config";
import { detectInjected } from "../lib/wallets";
import { short, sol } from "../lib/format";
import { Spinner } from "./ui";

export function Header({ route }: { route: string }) {
  const { nx, wallet, connect, disconnect, connecting, priv } = useNocturne();
  const injected = detectInjected();
  const link = (to: string, label: string) => <a href={`#/${to}`} className={route === to ? "active" : ""}>{label}</a>;
  return (
    <header className="top">
      <a className="brand" href="#/" aria-label="Nocturne Sealed, home"><Logo /><span className="brand-word"><b>NOCTURNE</b><span>SEALED</span></span></a>
      <nav>{link("", "Market")}{link("sell", "Sell")}{link("vault", "Vault")}</nav>
      <div className="grow" />
      {nx && <span className="net" title={nx.manifest.warning}>{nx.manifest.network.toUpperCase()}</span>}
      {wallet ? (
        <div className="who">
          <a href="#/vault" className="chip" title="Private balance (shielded pool)">{priv.syncing && !priv.syncedAt ? <Spinner /> : <><LockIcon /> {sol(priv.balance)}</>}</a>
          <button className="chip wallet" onClick={disconnect} title="Disconnect">{wallet.label} · {short(wallet.publicKey.toBase58())}</button>
        </div>
      ) : (
        <div className="who">
          {(injected || !ALLOW_BURNER) && <button className="btn primary" disabled={!nx || connecting} onClick={() => connect("injected")}>{connecting ? <Spinner label="Connecting…" /> : injected ? `Connect ${injected.label}` : "Connect wallet"}</button>}
          {ALLOW_BURNER && <button className="btn ghost" disabled={!nx || connecting} onClick={() => connect("burner")}>Burner (dev)</button>}
        </div>
      )}
    </header>
  );
}

/** Bottom tab bar on phones (the header nav is hidden there). */
export function TabBar({ route }: { route: string }) {
  const t = (to: string, label: string, icon: JSX.Element) => <a href={`#/${to}`} className={route === to ? "active" : ""}>{icon}{label}</a>;
  return (
    <nav className="tabbar" aria-label="Sections">
      {t("", "Market", <GridIcon />)}{t("sell", "Sell", <PlusIcon />)}{t("vault", "Vault", <LockIcon size={18} />)}{t("about", "Privacy", <EyeOffIcon />)}
    </nav>
  );
}
export const Logo = ({ size = 34 }: { size?: number }) => <img src="/nocturne-mark-64.png" width={size} height={size} alt="" />;
export const LockIcon = ({ size = 14 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d="M6 10h12v11H6z" fill="currentColor" /><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
);
const ico = (d: JSX.Element) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>{d}</svg>;
const GridIcon = () => ico(<><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>);
const PlusIcon = () => ico(<><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8.5v7M8.5 12h7" /></>);
const EyeOffIcon = () => ico(<><path d="M3 12s3.5-6 9-6c1.6 0 3 .5 4.2 1.2M21 12s-3.5 6-9 6c-1.6 0-3-.5-4.2-1.2" /><path d="M4 20 20 4" /></>);
