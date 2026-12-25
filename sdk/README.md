# @nocturneprivacy/sealed-sdk

Private game assets on Solana. Players own items whose stats stay encrypted. Matches run on rules nobody can
see into, and results settle on-chain with zero-knowledge proofs (Groth16, checked by the program).

> **Devnet only.** The program is not audited, the circuits come from a single-contributor dev setup, and the
> reference rule provider is a test executor that can see rule inputs. Do not use real funds.

```sh
npm install @nocturneprivacy/sealed-sdk
```

## Quick start

```ts
import { PublicKey } from "@solana/web3.js";
import { connectNode, isSealedError } from "@nocturneprivacy/sealed-sdk";

const nx = await connectNode("https://your-nocturne-node.example"); // manifest, relayer, circuits, deployment check
const wallet = nx.newWallet();                                       // persist only wallet.backup(password)
await wallet.sync();                                                 // incremental after the first call

const note = wallet.live()[0];
wallet.readOwnerFields(note);                                        // what the holder may see

const purse = nx.purse(wallet);                                      // shielded SOL: no wallet named in play
await nx.join(wallet, note, new PublicKey(sessionAddress), { funding: purse, move: Uint8Array.from([1]) });
const end = await nx.waitForSession(new PublicKey(sessionAddress));  // SETTLED | REFUNDABLE | REFUNDED
```

Define your game with `defineGame` (named fields, who can read and write each one; the SDK derives the
on-chain policy). Every error is a `SealedError` with a typed `code` and a `retryable` flag.

## Good to know

* **Circuits** (about 40 MB in total) are not in this package. `connectNode` downloads them from your node the
  first time they are needed and checks each file against SHA-256 hashes pinned in this package. Call
  `preloadArtifacts()` behind a loading screen to avoid the first-move wait.
* **Sync** scans every record once, then reads only the program's new transactions. Save
  `nx.d.exportIndex()` (public data only) and pass it to `importIndex()` on the next load to skip even that
  first scan.
* **What stays public:** stake, price and deposit amounts, the deposit and withdraw edges, and timing.
  Tell your players.

## Licence

This copy is GPL-3.0-or-later: see `LICENSE`. Copyright (c) 2026 Nocturne.
