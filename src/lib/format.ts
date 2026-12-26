export const LAMPORTS = 1_000_000_000n;
export const sol = (lamports: bigint | string | number | null | undefined, digits = 3) => {
  if (lamports === null || lamports === undefined) return "—";
  const v = Number(BigInt(lamports)) / 1e9;
  return `${v.toLocaleString(undefined, { maximumFractionDigits: digits })} SOL`;
};
/** "0.25" -> 250_000_000n. Rejects negatives, NaN and more than 9 decimals. */
export function toLamports(input: string): bigint | null {
  let s = input.trim();
  // Many phone keypads type a decimal comma. "1,000" stays invalid: it could mean one or a thousand.
  if (/^\d+,\d{1,9}$/.test(s) && !/^[1-9]\d{0,2},\d{3}$/.test(s)) s = s.replace(",", ".");
  if (!/^\d+(\.\d{1,9})?$/.test(s)) return null;
  const [w, f = ""] = s.split("."); return BigInt(w) * LAMPORTS + BigInt(f.padEnd(9, "0"));
}
export const short = (a: string, n = 4) => (a.length > 2 * n + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a);
export function duration(s: number) {
  if (s <= 0) return "0s";
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), x = Math.floor(s % 60);
  if (d) return `${d}d ${h}h`; if (h) return `${h}h ${String(m).padStart(2, "0")}m`; return `${m}:${String(x).padStart(2, "0")}`;
}
export function explorer(kind: "address" | "tx", id: string, network: string, rpc: string) {
  const cluster = network === "devnet" ? "?cluster=devnet" : `?cluster=custom&customUrl=${encodeURIComponent(rpc)}`;
  return `https://explorer.solana.com/${kind}/${id}${cluster}`;
}
export const errText = (e: unknown) => {
  const x = e as any; const msg = x?.detail ?? x?.message ?? String(e);
  if (/User rejected|rejected the request/i.test(msg)) return "You cancelled the request in your wallet.";
  return `${x?.code && x.code !== "Unknown" ? `${x.code}: ` : ""}${msg}`.slice(0, 300);
};
