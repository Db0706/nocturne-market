// Phones, against the live node: layout on every page, connecting without a wallet extension, a whole auction won on a phone
// (CPU slowed 4x), and withdrawing (ONLY=withdraw for just that). Uses devnet SOL from KEY (about 0.03, most of it comes back).
//   DIST=<build with VITE_ALLOW_BURNER=1> PROD=<build without> KEY=<keypair.json> LIST_CMD="<prints a new session address>" SHOTS=<dir> node tests/phone.cjs
const { chromium, devices } = require("playwright"); const fs = require("fs"), path = require("path");
const { Connection, Keypair } = require("@solana/web3.js"); const { execSync } = require("child_process");
const { DIST, PROD, KEY, LIST_CMD, SHOTS } = process.env; const SITE = "https://market.nocturneprivacy.xyz"; fs.mkdirSync(SHOTS, { recursive: true });
const secret = fs.readFileSync(KEY, "utf8").trim(); const pk = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret))).publicKey, me = pk.toBase58(); const conn = new Connection("https://api.devnet.solana.com", "confirmed");
const t0 = Date.now(); let bad = 0; const ok = (p, m) => { if (!p) bad++; console.log(`${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s ${p ? "PASS" : "FAIL"} ${m}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const phone = async (name, dist, key) => {
    const { defaultBrowserType, ...o } = devices[name]; const c = await browser.newContext(o);
    await c.route(`${SITE}/**`, (r) => { const u = new URL(r.request().url()).pathname; const f = path.join(dist, u === "/" ? "index.html" : u); return fs.existsSync(f) ? r.fulfill({ path: f }) : r.continue(); });
    if (key) await c.addInitScript((k) => localStorage.setItem("sealed.burner.v1", k), secret);
    const p = await c.newPage(); p.on("pageerror", (e) => ok(false, `${name}: page error ${e.message}`)); return p;
  };
  const connect = async (p) => { await p.goto(`${SITE}/#/`); await p.getByRole("button", { name: "Burner (dev)" }).click(); await p.locator(".chip.wallet").waitFor({ timeout: 45_000 }); };
  const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

  // ONLY=withdraw skips to the withdrawals.
  const only = process.env.ONLY;
  // A. No wallet extension: the way into the wallet app, on the page being looked at.
  const noWallet = async (name) => {
    const p = await phone(name, PROD); await p.goto(`${SITE}/#/vault`); const a = p.locator(".empty").getByRole("link", { name: "Open in Phantom" }); await a.waitFor({ timeout: 30_000 });
    const href = await a.getAttribute("href"); const to = decodeURIComponent(href.split("/browse/")[1].split("?ref=")[0]);
    ok(href.startsWith("https://phantom.app/ul/browse/") && to === `${SITE}/#/vault`, `${name}: "Open in Phantom" opens ${to}`); ok(await wide(p) === 0, `${name}: nothing sticks out, not connected`); await p.screenshot({ path: `${SHOTS}/nowallet-${name.replace(/\W/g, "")}.png` });
  };
  // B. Every page, on three sizes.
  const layout = async (name) => {
    const p = await phone(name, DIST, true); await connect(p); ok(await p.locator(".chip.wallet").isVisible(), `${name}: the connected wallet is shown`);
    for (const h of ["", "about", "sell", "vault"]) { await p.goto(`${SITE}/#/${h}`); await wait(h === "vault" ? 5000 : 3000); const w = await wide(p); ok(w === 0, `${name}: /${h || "home"} fits${w ? ` (${w}px too wide)` : ""}`); await p.screenshot({ path: `${SHOTS}/${name.replace(/\W/g, "")}-${h || "home"}.png`, fullPage: true }); }
    await p.context().close();
  };
  if (!only) await Promise.all([noWallet("iPhone 15 Pro"), noWallet("Pixel 7"), layout("iPhone SE"), layout("iPhone 15 Pro"), layout("Pixel 7")]);

  // C. A phone wins an auction: scan the link, bid with a decimal comma, collect, unseal.
  const p = await phone("Pixel 7", DIST, true); await (await p.context().newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: 4 }); await connect(p);
  if (!only) {
  const session = execSync(LIST_CMD, { encoding: "utf8" }).trim().split("\n").at(-1); console.log("     auction", session);
  await p.goto(`${SITE}/#/l/${session}`); await p.locator(".bid input").first().waitFor({ timeout: 45_000 }); await p.getByText("Verified on chain").waitFor({ timeout: 45_000 }); await p.screenshot({ path: `${SHOTS}/listing-live.png` }); ok(await wide(p) === 0, "live listing fits");
  await p.locator(".bid input").first().fill("0,01"); await p.locator(".bid summary").click(); await p.locator(".bid details input").fill("0.01");
  const t = Date.now(); await p.getByRole("button", { name: "Place sealed bid" }).click(); await p.getByText("Encrypted bid of 0.01 SOL placed").waitFor({ timeout: 100_000 }); ok(true, `bid "0,01" placed on a slowed phone in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  await p.getByRole("button", { name: "Unseal to this wallet" }).waitFor({ timeout: 240_000 }); await p.screenshot({ path: `${SHOTS}/listing-won.png`, fullPage: true }); ok(await wide(p) === 0, "won, card collected by itself");
  await p.getByRole("button", { name: "Unseal to this wallet" }).click(); await p.getByText(/Delivered. The chain shows the card in/).waitFor({ timeout: 120_000 }); ok(await wide(p) === 0, "card unsealed to the wallet");
  }

  // Three small top-ups, so taking everything out has to combine them.
  if (only) { await p.goto(`${SITE}/#/vault`); for (let i = 1; i <= 3; i++) { await p.locator(".balance-card .input input").first().fill("0.004"); const b = await p.locator(".big-num").innerText(); await p.getByRole("button", { name: "Add privately" }).click(); await p.waitForFunction((b) => { const n = document.querySelector(".big-num")?.innerText; return n && /SOL/.test(n) && n !== b && !/Adding/.test(document.body.innerText); }, b, { timeout: 60_000 }); } ok(true, "three top-ups added"); }

  // D. Withdraw: the mistakes, then a part whose reply is lost, then everything.
  await p.goto(`${SITE}/#/vault`); const claim = p.getByRole("button", { name: "Claim", exact: true }); if (await claim.waitFor({ timeout: 15_000 }).then(() => true, () => false)) { await claim.click(); await claim.waitFor({ state: "detached", timeout: 60_000 }); ok(true, "waiting refund claimed"); }
  const to = p.getByPlaceholder("any wallet address"), amt = p.getByLabel("Amount to withdraw"), go = p.getByRole("button", { name: "Withdraw", exact: true });
  await to.fill("not-a-wallet"); await amt.fill("0.001"); ok(await p.getByText("That is not a Solana wallet address.").isVisible() && await go.isDisabled(), "bad address: explained, button off");
  await to.fill(me); await amt.fill("999"); ok(await p.getByText(/You have .* in your private balance/).isVisible() && await go.isDisabled(), "too much: explained, button off");
  await amt.fill("0.001"); ok(await p.getByText(/links your wallet to this money/).isVisible(), "own wallet: privacy warning shown"); await p.screenshot({ path: `${SHOTS}/withdraw.png`, fullPage: true });
  await to.fill(Keypair.generate().publicKey.toBase58()); await amt.fill("0.0001"); await go.click(); await p.getByText(/That wallet is new/).waitFor({ timeout: 20_000 }); ok(true, "too small for a new wallet: explained");
  // The reply to the withdrawal itself is dropped once; the withdrawal still lands.
  let lost = 0;
  const sent = (re) => p.getByText(re).waitFor({ timeout: 75_000 }).catch(async () => { throw new Error(`not sent. page says: ${JSON.stringify(await p.locator(".notice, .warn").allInnerTexts())} balance ${await p.locator(".big-num").innerText()}`); });
  const W = Buffer.from(JSON.parse(fs.readFileSync(`${__dirname}/../sdk/src/idl/sealed_assets.json`)).instructions.find((x) => x.name === "shield_withdraw").discriminator);
  await p.route("**/relay", async (r) => { if (!Buffer.from(JSON.parse(r.request().postData() ?? "{}").tx ?? "", "base64").includes(W) || lost++) return r.continue(); await r.fetch(); return r.fulfill({ status: 502, contentType: "text/html", body: "<html>bad gateway</html>" }); });
  const b0 = await conn.getBalance(pk);
  await to.fill(me); await amt.fill("0.002"); await go.click(); await sent(/^Sent 0.002 SOL to/);
  ok(lost === 1 && await conn.getBalance(pk) === b0 + 2_000_000, "reply lost: money arrived once, and the site says Sent");
  await to.fill(me); await p.getByRole("button", { name: "MAX" }).click(); const all = Math.round(Number(await amt.inputValue()) * 1e9); await go.click(); await sent(/^Sent /);
  ok(await conn.getBalance(pk) === b0 + 2_000_000 + all, `MAX: all ${all / 1e9} SOL arrived`); await p.waitForFunction(() => /^0 SOL/.test(document.querySelector(".big-num")?.innerText ?? ""), null, { timeout: 30_000 }).then(() => ok(true, "private balance shows 0"), () => ok(false, "private balance is not 0")); await p.screenshot({ path: `${SHOTS}/withdrawn.png`, fullPage: true });
  await browser.close(); console.log(bad ? `${bad} FAILED` : "PHONE OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message); process.exit(1); });
