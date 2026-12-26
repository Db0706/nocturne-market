import { useEffect, useState } from "react";
import { useNocturne } from "../lib/nocturne";

// This page's own script, e.g. "index-AbC123.js" (nothing to compare in development).
const MINE = /index-[\w-]+\.js/.exec(import.meta.url)?.[0];
async function outdated(): Promise<boolean> {
  if (!MINE) return false;
  const html = await (await fetch("/", { cache: "no-store" })).text();
  const now = /index-[\w-]+\.js/.exec(html)?.[0];
  return !!now && now !== MINE;
}
/** A tab left open keeps running old code. Reload it when a new version is out, or say so if a wallet is connected. */
export function UpdateCheck() {
  const { wallet, connecting } = useNocturne(); const [old, setOld] = useState(false);
  useEffect(() => {
    if (old) return;
    const check = () => { outdated().then((x) => x && setOld(true)).catch(() => {}); };
    check(); const id = setInterval(check, 60_000); window.addEventListener("focus", check);
    return () => { clearInterval(id); window.removeEventListener("focus", check); };
  }, [old]);
  // At most one automatic reload per version seen, so a cached page can never loop.
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    if (!old || wallet || connecting) return;
    if (sessionStorage.getItem("sealed.reloaded") === MINE) { setStuck(true); return; }
    sessionStorage.setItem("sealed.reloaded", MINE!); location.reload();
  }, [old, wallet, connecting]);
  if (!old || (!wallet && !stuck)) return null;
  return <div className="update-bar" role="alert"><span><b>The site was updated.</b> Refresh before you list or bid.</span><button className="btn primary sm" onClick={() => location.reload()}>Refresh now</button></div>;
}
