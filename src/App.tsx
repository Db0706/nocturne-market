import { useNocturne } from "./lib/nocturne";
import { SOURCE_URL } from "./lib/config";
import { useRoute } from "./lib/router";
import { NODE_URL } from "./lib/config";
import { Header, TabBar, Logo } from "./components/Header";
import { Notice, Spinner } from "./components/ui";
import { AutoClaim } from "./components/AutoClaim";
import { UpdateCheck } from "./components/UpdateCheck";
import { MarketPage } from "./pages/Market";
import { ListingPage } from "./pages/Listing";
import { SellPage } from "./pages/Sell";
import { VaultPage } from "./pages/Vault";
import { LivePage } from "./pages/Live";

export function App() {
  const r = useRoute(); const { nx, market, marketLoading, nodeError, walletNotice, wallet } = useNocturne();
  if (r[0] === "live" && r[1]) return <LivePage session={r[1]} />; // stream overlay: no chrome
  let body;
  if (nodeError) body = <Notice kind="error">Cannot reach the Nocturne node right now{nx ? "" : ", trying again"}. ({nodeError})</Notice>;
  else if (!nx) body = <div className="center"><Spinner label="Connecting to the node…" /></div>;
  else if (!market && marketLoading) body = <div className="center"><Spinner label="Loading the market…" /></div>;
  else if (!market) body = <Notice kind="error">The node at {NODE_URL} does not run a market (market mode is off).</Notice>;
  else if (r[0] === "l" && r[1]) body = <ListingPage session={r[1]} />;
  else if (r[0] === "sell") body = <SellPage />;
  else if (r[0] === "vault") body = <VaultPage />;
  else if (r[0] === "about") body = <AboutPage />;
  else body = <MarketPage />;
  return (
    <>
      <Header route={r[0] ?? ""} />
      <UpdateCheck />
      <main>{walletNotice && <Notice kind="error">{walletNotice}</Notice>}<AutoClaim />{/* a new wallet starts every form afresh */}<div key={wallet?.publicKey.toBase58() ?? "none"}>{body}</div></main>
      <footer>
        <span className="foot-brand"><Logo size={22} /> NOCTURNE SEALED ASSETS</span>
        <span>Devnet demo. Cards are test assets, not real collectibles. {market?.needsArcium ? "Bids are encrypted to Arcium's cluster. Unaudited, so do not use real value." : "Bids are sealed to a test executor that can read them, so do not use real value."} <a href="#/about">What is private?</a> · <a href={SOURCE_URL} target="_blank" rel="noreferrer">Source code (GPL-3.0)</a></span>
      </footer>
      <TabBar route={r[0] ?? ""} />
    </>
  );
}
function AboutPage() {
  const { market } = useNocturne();
  return (
    <section className="prose">
      <div className="kicker">Privacy</div>
      <h1>What is private here</h1>
      <p className="lead">Short version: everyone can see <b>what</b> is for sale. Nobody sees <b>how much</b> you bid, and nobody can tell <b>who</b> bid if you pay from your private balance.</p>
      <table className="privacy">
        <thead><tr><th>Public (anyone can see)</th><th>Private</th></tr></thead>
        <tbody>
          <tr><td>The card being sold (the listing proves which one)</td><td>Bid amounts, sealed until the reveal</td></tr>
          <tr><td>The seller's wallet (it sealed and listed the card)</td><td>Who bid, when you pay from your private balance</td></tr>
          <tr><td>Reserve, minimum deposit, deadlines, number of bids</td><td>Seller proceeds (they land in a private balance)</td></tr>
          <tr><td>Each bid's deposit, and the winning price</td><td>Who holds a sealed card, until they unseal it</td></tr>
        </tbody>
      </table>
      <h2>Who can read the bids</h2>
      {market?.needsArcium
        ? <p>Your browser encrypts each bid to <b>Arcium's cluster</b>, which compares the bids while they stay encrypted and publishes only the winner and the price. The node operator cannot read them, and neither can any single cluster node. This is an unaudited devnet demo, and auctions listed before this change used a test executor that could read bids. Treat everything here as test data.</p>
        : <p>Every bid is encrypted to the auction's rule provider, which decrypts them all to pick the winner. On this node the provider is a <b>test executor run by the node operator</b>: it is not confidential compute. Treat everything here as test data.</p>}
      <h2>Check it yourself</h2>
      <p>The complete source of this site, including the code that encrypts your bid, is <a href={SOURCE_URL} target="_blank" rel="noreferrer">public on GitHub</a> under GPL-3.0.</p>
      <h2>Sealing a card</h2>
      <p>Sealing moves the card into the program vault and gives you a private note for it. Selling transfers the note, not the card. The winner unseals to any wallet they choose. The card's issuer keeps any power its collection gives it (for example a permanent transfer delegate); if it uses that power, the note no longer delivers the card.</p>
      <h2>Adding funds privately</h2>
      <p>Moving SOL into your private balance is public (your wallet and the amount are visible). Bids, refunds and proceeds after that are not linked to your wallet.</p>
    </section>
  );
}
