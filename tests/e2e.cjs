// Browser end-to-end test of the market against a running Nocturne node with market mode (localnet).
//   1. node:  (in nocturne-sealed) cd apps/devnode && PORT=8799 NSA_PUBLIC_URL=http://127.0.0.1:8799 node --import tsx src/main.ts
//   2. app:   VITE_NODE_URL=http://127.0.0.1:8799 VITE_ALLOW_BURNER=1 npx vite --port 5180
//   3. test:  node tests/e2e.cjs            (screenshots in tests/screens/)
// Seller (burner wallet) gets a demo card, seals and lists it; a bidder (another burner, another browser profile)
// funds a private balance, places a sealed bid; after the reveal the winner unseals the card to their wallet.
// Arcium market (node with NSA_ARCIUM_AUCTIONS=1): the bid is encrypted to the cluster, and the site claims the card for the
// winner before they unseal it. AUTO_CLAIM_AWAY=1 checks that from another page.
const { chromium } = require("playwright");
const fs = require("fs");
const APP = process.env.APP_URL ?? "http://127.0.0.1:5180";
const SHOTS = process.env.SHOTS ?? `${__dirname}/screens`; fs.mkdirSync(SHOTS, { recursive: true });
const t0 = Date.now(); const log = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s  ${s}`);

(async () => {
  const browser = await chromium.launch();
  const ctx = async () => { const c = await browser.newContext({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 2 }); const p = await c.newPage(); p.on("pageerror", (e) => console.log("pageerror:", e.message)); return p; };
  const seller = await ctx(), bidder = await ctx();
  // CLAIM_FAULT=lost: the claim lands but its answer never arrives. CLAIM_FAULT=refused: the first claim never reaches the chain.
  let faults = 0; const CLAIM = Buffer.from("1607352a0af3abe2", "hex"); // claim_arcium_win
  if (process.env.CLAIM_FAULT) await bidder.route("**/relay", async (r) => {
    const isClaim = Buffer.from(JSON.parse(r.request().postData() ?? "{}").tx ?? "", "base64").includes(CLAIM);
    if (!isClaim || faults++) return r.continue();
    if (process.env.CLAIM_FAULT === "lost") await r.fetch();
    log(`claim answer replaced by an error (${process.env.CLAIM_FAULT})`); return r.fulfill({ status: 502, contentType: "text/html", body: "<html>bad gateway</html>" });
  });

  // Seller: connect, get a demo card, seal and list it.
  await seller.goto(`${APP}/#/`); await seller.getByRole("button", { name: "Burner (dev)" }).click();
  await seller.getByText("Burner (dev) ·").waitFor({ timeout: 30_000 }); log("seller connected");
  await seller.screenshot({ path: `${SHOTS}/1-market-empty.png` });
  await seller.goto(`${APP}/#/sell`); await seller.getByRole("button", { name: "+ Get a demo card" }).click();
  await seller.getByRole("button", { name: /List this card/ }).first().waitFor({ timeout: 60_000 }); log("demo card minted");
  await seller.waitForTimeout(800); await seller.screenshot({ path: `${SHOTS}/2-sell.png` });
  await seller.getByRole("button", { name: /List this card/ }).first().click();
  await seller.getByRole("button", { name: "2 min" }).click();
  await seller.getByRole("button", { name: /Seal & list/ }).click();
  await seller.waitForURL(/#\/l\//, { timeout: 120_000 });
  const session = seller.url().split("#/l/")[1]; log(`listed ${session.slice(0, 8)}`);
  await seller.getByText("Verified on chain").waitFor({ timeout: 30_000 });
  await seller.waitForTimeout(800); await seller.screenshot({ path: `${SHOTS}/3-listing-live.png` });

  // Bidder: connect, get test SOL, place a private sealed bid (tops up the private balance first).
  await bidder.goto(`${APP}/#/`); await bidder.getByRole("button", { name: "Burner (dev)" }).click();
  await bidder.getByText("Burner (dev) ·").waitFor({ timeout: 30_000 });
  await bidder.goto(`${APP}/#/vault`); await bidder.getByRole("button", { name: /Get 2 test SOL/ }).click(); await bidder.waitForTimeout(2500);
  await bidder.goto(`${APP}/#/l/${session}`);
  await bidder.getByRole("button", { name: "Place sealed bid" }).waitFor({ timeout: 30_000 });
  await bidder.locator(".bid input").first().fill("0.3");
  await bidder.getByRole("button", { name: "Place sealed bid" }).click();
  await bidder.getByText(/(Sealed|Encrypted) bid of 0.3 SOL placed/).waitFor({ timeout: 180_000 }); log("private sealed bid placed");
  await bidder.waitForTimeout(800); await bidder.screenshot({ path: `${SHOTS}/4-bid-placed.png` });

  // Market grid + stream overlays while live.
  await seller.goto(`${APP}/#/`); await seller.locator(".tile").first().waitFor(); await seller.waitForTimeout(1500); await seller.screenshot({ path: `${SHOTS}/5-market-live.png` });
  const overlay = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await overlay.goto(`${APP}/#/live/${session}`); await overlay.locator(".live-info h1").waitFor(); await overlay.waitForTimeout(1500);
  await overlay.screenshot({ path: `${SHOTS}/6-overlay-landscape.png` });
  const portrait = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await portrait.goto(`${APP}/#/live/${session}`); await portrait.locator(".live-info h1").waitFor(); await portrait.waitForTimeout(1500);
  await portrait.screenshot({ path: `${SHOTS}/7-overlay-portrait.png` });

  // Reveal: wait for the executor to close and settle, then the winner unseals.
  if (process.env.AUTO_CLAIM_AWAY) {
    // Arcium: the winner is on another page of the site; the card must arrive in their vault with no click.
    await bidder.goto(`${APP}/#/vault`);
    await bidder.getByText(/It is in your vault/).waitFor({ timeout: 300_000 }); log("card claimed automatically, away from the listing");
    if (await bidder.locator(".notice-error").count()) throw new Error("an error is shown although the card arrived: " + await bidder.locator(".notice-error").first().innerText());
    await bidder.screenshot({ path: `${SHOTS}/8a-auto-claimed.png` });
  }
  await bidder.goto(`${APP}/#/l/${session}`);
  await bidder.getByText("Sold for").waitFor({ timeout: 300_000 }); log("revealed: sold");
  // Arcium market: the site claims the card for the winner by itself; no click here.
  await bidder.getByRole("button", { name: "Unseal to this wallet" }).waitFor({ timeout: 180_000 });
  await bidder.waitForTimeout(800); await bidder.screenshot({ path: `${SHOTS}/8-won.png` });
  await overlay.waitForTimeout(3500); await overlay.screenshot({ path: `${SHOTS}/9-overlay-sold.png` });
  await bidder.getByRole("button", { name: "Unseal to this wallet" }).click();
  try { await bidder.getByText(/Delivered. The chain shows the card in/).waitFor({ timeout: 120_000 }); }
  catch (e) { await bidder.screenshot({ path: `${SHOTS}/fail.png`, fullPage: true }); console.log("notices:", await bidder.locator(".notice").allInnerTexts()); throw e; }
  log("winner unsealed the card");
  if (process.env.CLAIM_FAULT && !faults) throw new Error("the claim fault was never injected");
  await browser.close(); log("MARKET UI E2E OK");
})().catch((e) => { console.error(e); process.exit(1); });
