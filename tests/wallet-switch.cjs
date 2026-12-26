// The site must always act as the account the wallet has active. A mock Phantom with two accounts, against a live node:
// switches with and without an event, a wallet that reports one account but signs with the other, a switch during the
// first sync, and an unseal checked on chain.
//   APP_URL=http://127.0.0.1:5180 KEY_A=<keypair.json> [CARD_IN_A=<core asset sealed in A's vault>] node tests/wallet-switch.cjs
const { chromium } = require("playwright"); const fs = require("fs");
const { Keypair, Transaction, Connection, PublicKey } = require("@solana/web3.js"); const { ed25519 } = require("@noble/curves/ed25519");
const APP = process.env.APP_URL ?? "http://127.0.0.1:5180"; const CARD = process.env.CARD_IN_A;
const A = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.env.KEY_A, "utf8")))), B = Keypair.generate();
const a58 = A.publicKey.toBase58(), b58 = B.publicKey.toBase58(); const short = (s) => `${s.slice(0, 4)}…${s.slice(-4)}`;
let bad = 0; const ok = (name, pass, extra = "") => { console.log(pass ? "PASS" : "FAIL", name, extra); if (!pass) bad++; };
(async () => {
  const br = await chromium.launch();
  const open = async (hash = "vault") => {
    const p = await (await br.newContext({ viewport: { width: 1360, height: 900 } })).newPage();
    await p.exposeFunction("__sign", (who, m) => Array.from(ed25519.sign(Uint8Array.from(m), (who === a58 ? A : B).secretKey.subarray(0, 32))));
    await p.addInitScript(({ a58 }) => {
      const ls = {}; const st = { active: a58, signer: null };
      const pk = () => ({ toString: () => st.active });
      window.__phantom = { st, switchTo(k, event) { st.active = k; if (event) (ls.accountChanged ?? []).forEach((f) => f(pk())); } };
      window.phantom = { solana: { isPhantom: true, get publicKey() { return st.active ? pk() : null; },
        async connect() { return { publicKey: pk() }; }, async disconnect() {},
        on(e, f) { (ls[e] ??= []).push(f); }, off(e, f) { ls[e] = (ls[e] ?? []).filter((x) => x !== f); },
        async signMessage(m) { return { signature: Uint8Array.from(await window.__sign(st.signer ?? st.active, Array.from(m))) }; },
        async signTransaction() { throw new Error("not used here"); } } };
    }, { a58 });
    await p.goto(`${APP}/#/${hash}`); await p.getByRole("button", { name: "Connect Phantom" }).first().waitFor({ timeout: 30000 });
    return p;
  };
  const connect = async (p) => { const b = p.getByRole("button", { name: "Connect Phantom" }).first(); await b.click(); await p.waitForTimeout(1500); };
  const shown = async (p) => (await p.locator(".chip.wallet").count()) ? (await p.locator(".chip.wallet").innerText()).replace(/^[\s\S]*·\s*/, "").replace("✕", "").trim() : null;
  const sw = (p, k, ev) => p.evaluate(([k, ev]) => window.__phantom.switchTo(k, ev), [k, ev]);
  const tests = [
    async () => { const p = await open(); await connect(p); const s1 = await shown(p); await sw(p, b58, true); await p.waitForTimeout(500);
      ok("switch with an event locks the vault", s1 === short(a58) && await shown(p) === null, `${s1} -> ${await shown(p)}`);
      if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
      if (await shown(p) === null) { await connect(p); ok("then connects as the new account", await shown(p) === short(b58), await shown(p)); } },
    async () => { const p = await open(); await connect(p); await sw(p, b58, false); await p.waitForTimeout(1800); ok("switch without an event locks too", await shown(p) === null, String(await shown(p))); },
    async () => { const p = await open(); await p.evaluate(([a, b]) => { window.__phantom.st.active = b; window.__phantom.st.signer = a; }, [a58, b58]); await connect(p);
      ok("reports one account, signs with another: refused", await shown(p) === null, `${await shown(p)} | ${(await p.locator(".notice-error").allInnerTexts())[0] ?? "no message"}`); },
  ];
  if (CARD) {
    tests.push(async () => { const p = await open(); await connect(p); await sw(p, b58, true); await p.waitForTimeout(200); if (await shown(p) !== null) return ok("no cards carried over", false, "not locked");
      await connect(p); await p.waitForTimeout(20000); ok("switch during the first sync carries no cards over", await shown(p) === short(b58) && await p.getByRole("button", { name: /Unseal/ }).count() === 0); });
  }
  await Promise.all(tests.map((t) => t().catch((e) => ok("error", false, e.message.split("\n")[0]))));
  if (CARD) { const p = await open(); await connect(p); const u = p.getByRole("button", { name: `Unseal to ${short(a58)}` }).first(); await u.waitFor({ timeout: 60000 }); await u.click();
    await u.waitFor({ state: "detached", timeout: 60000 }).catch(() => {}); 
    const c = new Connection("https://api.devnet.solana.com", "confirmed"); let o = ""; for (let i = 0; i < 15 && o !== a58; i++) { o = new PublicKey((await c.getAccountInfo(new PublicKey(CARD))).data.subarray(1, 33)).toBase58(); if (o !== a58) await p.waitForTimeout(1500); }
    ok("unseal goes to the account named on the button", o === a58, short(o)); }
  await br.close(); console.log(bad ? `${bad} FAILED` : "ALL PASS"); process.exit(bad ? 1 : 0);
})();
