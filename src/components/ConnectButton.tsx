import { useNocturne } from "../lib/nocturne";
import { ALLOW_BURNER } from "../lib/config";
import { detectInjected } from "../lib/wallets";
import { Spinner } from "./ui";

const onPhone = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
/** Phone browsers have no wallet extensions. These links open this same page inside the wallet's own browser. */
const inPhantom = () => `https://phantom.app/ul/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`;
const inSolflare = () => `https://solflare.com/ul/v1/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`;

/** `full`: inside a page, with the second wallet and an explanation. Otherwise just the button (header). */
export function ConnectButton({ full = false }: { full?: boolean }) {
  const { nx, connect, connecting } = useNocturne(); const injected = detectInjected();
  // The link is built when pressed, so it always opens the page being looked at.
  const link = (href: () => string, label: string, cls: string) => <a className={cls} href={href()} onClick={(e) => { e.currentTarget.href = href(); }}>{label}</a>;
  return (
    <>
      {!injected && onPhone() && (full || !ALLOW_BURNER)
        ? <>{link(inPhantom, "Open in Phantom", "btn primary")}{full && <>{link(inSolflare, "Open in Solflare", "btn ghost")}<small className="hint">On a phone, this site connects inside your wallet app. This opens the same page there.</small></>}</>
        : (injected || !ALLOW_BURNER) && <button className="btn primary" disabled={!nx || connecting} onClick={() => connect("injected")}>{connecting ? <Spinner label="Connecting…" /> : injected ? `Connect ${injected.label}` : "Connect wallet"}</button>}
      {ALLOW_BURNER && !full && <button className="btn ghost" disabled={!nx || connecting} onClick={() => connect("burner")}>Burner (dev)</button>}
    </>
  );
}
