# Sealed — card auctions with private bids

Sealed-bid auctions for Metaplex Core cards, built on the Nocturne Sealed Assets SDK.
A seller seals a card (it moves into the program vault and becomes a private note) and lists it. Bidders place
**sealed** bids from a private balance. At the deadline the winner is revealed and the card moves privately to
them. They can unseal it to any wallet.

> **Status: devnet / localnet demo.** Bids are encrypted to Arcium's MPC cluster, which picks the winner; the
> node operator cannot read them. (Against a node without Arcium, a **test executor** run by the operator decrypts
> them.) Unaudited. The cards are original test assets ("Nocturne Test Cards"), not real collectibles. Do not use real value.

## What is private
| Public | Private |
|---|---|
| which card is listed (proven on chain) | bid amounts until the reveal (losing amounts stay hidden) |
| the seller's wallet, reserve, min deposit, deadlines | bidders, when paying from the private balance |
| each bid's deposit, the number of bids, the winning price | seller proceeds (to a private balance) |
| top-ups into / withdrawals from the private balance | who holds a sealed card until it is unsealed |

## Run locally
The node and program are not part of this repo. To run only the app, point it at the hosted devnet node:
`VITE_NODE_URL=https://node.nocturneprivacy.xyz pnpm dev`. With access to `nocturne-sealed`, run your own:

```bash
# 1. Node with market mode (local validator + Metaplex Core fixture), from nocturne-sealed:
cd apps/devnode && PORT=8787 NSA_PUBLIC_URL=http://127.0.0.1:8787 node --import tsx src/main.ts
# 2. App:
cp .env.example .env && pnpm install && pnpm dev      # http://127.0.0.1:5180
```
Use **Burner (dev)** to try it without a wallet extension, or Phantom.

## Pages
- `#/` live and ended auctions
- `#/l/<session>` a listing: countdown, sealed bid, reveal, unseal for the winner, on-chain listing check
- `#/sell` your cards, plus a demo-card mint, then seal & list
- `#/vault` your private balance (add/withdraw/claim) and sealed cards
- `#/live/<session>` **stream overlay** for OBS / TikTok Live Studio (browser source; landscape or portrait;
  `?bg=transparent`). Shows the countdown, a bid counter, the reveal, and a QR code to bid.

## How it fits together
- `@nocturneprivacy/sealed-sdk` (source in `sdk/`) → `connectNode(url).market()`:
  `sealAndList`, `bid`, `verifyListing`, `listings`. Groth16 proofs run in the browser.
- Wallet keys never reach the app. The private (shielded) keys are derived on the device from a wallet signature
  (`src/lib/nocturne.tsx`), so there is nothing to back up. The signature never leaves the browser.
- The node indexes listings, relays transactions (it pays fees) and passes the encrypted bids to Arcium.

## Test
`pnpm test:e2e` (needs Playwright, a node on :8799 and the app on :5180; see `tests/e2e.cjs`). It covers: seller gets a demo card →
seal & list → bidder adds a private balance and bids → reveal → winner unseals. Screenshots go to `tests/screens/`.

## Next layers (not built yet)
Wallet Standard / wallet-adapter, an indexer instead of RPC scans, notifications, a seller dashboard and creator
royalties display, a security audit, mainnet.

## Licence

GPL-3.0 (see LICENSE). The site encrypts bids to Arcium's MPC cluster with `@arcium-hq/client` (GPL-3.0-only), which is
bundled into the built site, so the site as served (including the parts of `@nocturneprivacy/sealed-sdk` bundled with
it) is conveyed under GPL-3.0. This repo is its complete source: the app here, the SDK in `sdk/`.
That code loads only when the node's market is an Arcium one (`src/lib/arcium.ts`, `src/lib/shims/`).
