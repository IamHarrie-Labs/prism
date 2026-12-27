import { useState } from "react";
import { BEDROCK, USDC, explorer } from "./chain.js";
import { FAQ } from "./Home.jsx";
import { Icon } from "./Glyph.jsx";

const Out = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer">{children}</a>;
const Addr = ({ a }) => (a ? <Out href={explorer("address", a)}><code>{a}</code></Out> : "Loading");
const Table = ({ head, rows }) => <div className="scroll" tabIndex={0} role="group" aria-label={head.join(", ")}><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>;

const PAGES = [
  ["overview", "Overview", "Start here", "What Prism is and who it suits.", () => <>
    <p>Prism splits a token into two parts by risk. You lock one BEDROCK, or any other standard token, and receive a <b>safer slice</b> and an <b>upside slice</b>.</p>
    <p>Every split belongs to a <b>series</b>. A series fixes three things for good: the token, a fixed price and an end date.</p>
    <Table head={["Slice", "What it receives at the end"]} rows={[["Safer", "The fixed price in USDC. If nobody paid that price, the basket itself."], ["Upside", "Whatever the closing auction makes above the fixed price. Before the date it can also buy the basket at the fixed price."]]} />
    <h2>A worked example</h2>
    <p>You split 1 BEDROCK in a series with a fixed price of $8. On the end date the closing auction sells it for $10.40. The safer slice collects $8.00 and the upside slice collects $2.40.</p>
    <p>Had BEDROCK fallen to $6, nobody would pay $8 for it. The safer slice would receive the BEDROCK, worth $6, and the upside slice would receive nothing.</p>
    <h2>Who it suits</h2>
    <ul><li>Holders who want dollars without selling their basket for good</li><li>Lenders who want a known payout and accept the basket as the fallback</li><li>Traders who want more exposure with a capped loss</li><li>Holders who want cover against a fall</li></ul></>],
  ["get-started", "Getting started", "Start here", "Set up a wallet and make a small first split.", () => <>
    <h2>Practise first</h2><p><a href="/try">Try Prism</a> gives you a practice wallet. You can split, borrow and see what each slice pays at any final price. Nothing is sent, and you don't need a wallet.</p>
    <h2>What you need</h2>
    <ul><li>An Ethereum-style browser wallet such as MetaMask or Rabby</li><li>HYPE on Elysium for gas. Montra runs a <Out href="https://montramarkets.xyz/bridge">bridge page</Out></li><li>Some BEDROCK, from <Out href={`https://composites.montramarkets.xyz/c/${BEDROCK}`}>Montra</Out></li></ul>
    <h2>Make a first split</h2>
    <ol><li>Open the <a href="/app">dashboard</a>, connect your wallet and choose a series.</li><li>Go to the Split tab and enter a small amount.</li><li>Approve the basket, then confirm the split. Your wallet shows two requests.</li><li>Both slices appear under Positions.</li></ol>
    <p>While you hold both slices you can press Rejoin at any time before the end date and get your basket back. You only pay gas.</p>
    <h2>Adding Elysium to a wallet</h2>
    <p>The app asks your wallet to add the network when it needs to. To add it by hand, use these details.</p>
    <Table head={["Setting", "Value"]} rows={[["Network name", "Elysium"], ["Chain ID", <code>99901</code>], ["RPC URL", <code>https://rpc.elysium.kinetiq.xyz</code>], ["Currency", "HYPE"], ["Explorer", <code>https://elysium.kinetiq.xyz</code>]]} /></>],
  ["how-it-works", "How a series works", "Start here", "The life of a series from first split to last payout.", () => <>
    <h2>Opening a series</h2><p>Anyone can open one by choosing a token, a fixed price and an end date up to two years away. The terms can't be edited afterwards, including by the person who opened it.</p>
    <h2>Splitting</h2><p>In a new series, one basket makes one safer slice and one upside slice. The number of baskets locked always equals the number of upside slices that exist.</p>
    <h2>Buying early</h2><p>Before the date, an upside slice can pay the fixed price and take a basket out. The slice is used up. The cash goes into a pool owned by the safer slices.</p>
    <h2>Joining after someone has bought early</h2><p>The safer slice is now part USDC and part basket. A new split has to bring the same mix, so you may be asked for some USDC as well as BEDROCK, and you receive fewer upside slices to match. This stops newcomers from claiming cash that earlier holders were already paid.</p>
    <h2>Rejoining</h2><p>Matching amounts of both slices can be handed back before the date for whatever sits behind them.</p>
    <h2>After the date</h2><p>Splitting, rejoining and early buying all stop. Remaining baskets go to a <a href="/docs/settlement">24-hour auction</a>, and then holders collect.</p></>],
  ["borrow", "Borrowing", "Using slices", "Get dollars now and keep the right to take your basket back.", () => <>
    <p>To borrow, you split a basket and sell the safer slice straight away. You keep the upside slice, which lets you buy the basket back at the fixed price.</p>
    <h2>Example</h2>
    <Table head={["Step", "Amount"]} rows={[["You lock", "4 BEDROCK"], ["A lender pays you", "31 USDC"], ["You pay to take the baskets back", "32 USDC"], ["Cost of borrowing", "1 USDC"]]} />
    <p>The app does the split and the sale in one transaction. If the lender's offer has changed, the whole thing is cancelled and your basket stays with you.</p>
    <h2>How to borrow</h2><ol><li>Open the <a href="/app">dashboard</a>, choose a series and press Borrow.</li><li>Enter how much BEDROCK to deposit. You'll see what you receive and the buy-back price.</li><li>Press Borrow. Your wallet asks twice: once to approve the BEDROCK and once to borrow.</li></ol>
    <h2>How to pay it back</h2><p>Have the USDC in your wallet. Under Positions on the dashboard, press Buy back before the end date. It covers all the upside slices you hold in that series, and your BEDROCK returns in the same transaction.</p>
    <h2>If you don't pay it back</h2><p>You keep the cash and owe nothing. The baskets go to auction, and you still collect anything they make above the fixed price.</p>
    <h2>What to watch</h2><ul><li>You need a lender's offer on the board. Without one you can list the safer slice at your own price.</li><li>If the basket is worth more than the fixed price near the date, take it back yourself. Relying on the auction may pay you less.</li><li>Put the end date in your calendar. Send your wallet address to the <a href="/docs/telegram">Telegram bot</a> and it gives you a link that does this.</li></ul></>],
  ["earn", "Earning", "Using slices", "Buy the safer slice below its fixed price.", () => <>
    <p>A safer slice with a fixed price of $8 might sell for $7.75 today. If the basket is worth more than $8 at the end and buyers turn up, you collect $8.</p>
    <h2>Where the return comes from</h2><p>It is payment for two things: waiting until the date, and accepting the basket if its price falls below the fixed price.</p>
    <h2>When you lose money</h2><p>You lose if the basket is worth less at the end than you paid for the slice. A lower fixed price gives more room before that happens and usually a smaller return.</p>
    <h2>Making an offer</h2><p>You can buy a slice that is listed, or post an offer in USDC. Your USDC sits in the desk contract until someone fills the offer or you cancel it. Cancelling is always open to you and returns whatever is left.</p>
    <p>To cancel, open Orders on the dashboard and press Cancel.</p></>],
  ["upside", "Holding the upside", "Using slices", "Gain above the fixed price, with a loss capped at what you paid.", () => <>
    <p>An upside slice costs a fraction of the basket. It gains a dollar for every dollar the basket ends above the fixed price.</p>
    <h2>Two ways to get paid</h2><ul><li><b>Buy the basket.</b> Pay the fixed price before the date and take the BEDROCK. This is the dependable route.</li><li><b>Wait for the auction.</b> You collect the amount above the fixed price without paying anything, but the result depends on bidders.</li></ul>
    <h2>When it ends at zero</h2><p>If the basket finishes at or below the fixed price, the slice pays nothing. You can lose everything you paid for it.</p></>],
  ["crash-cover", "Crash cover", "Using slices", "Swap a fallen basket for dollars at an agreed price.", () => <>
    <p>Cover is an ordinary series turned around. The locked token is USDC, and the payment is BEDROCK.</p>
    <h2>Buying cover</h2><p>With cover at $8, each unit lets you hand in 0.125 BEDROCK and take 1 USDC before the date. To cover 10 BEDROCK you buy 80 units. If BEDROCK stays above $8 you let it lapse, and the price of the cover is your cost.</p>
    <h2>Writing cover</h2><p>You lock USDC, sell the cover and keep the safer slice. If the cover isn't used you get your USDC back and keep what you were paid. If it is used, you receive BEDROCK at $8 each.</p>
    <p>The USDC is in the contract from the start, so a payout never depends on the writer being able to pay.</p></>],
  ["pooling", "Slices in composites", "Using slices", "Put slices inside a new Montra composite, or split one again.", () => <>
    <p>Slices are plain ERC-20 tokens, so Montra's composite factory accepts them.</p>
    <h2>Pooling</h2><p><a href="/pool">Combine</a> puts several slices into one new composite. Holding safer slices from different dates and prices spreads the risk of any single end date.</p>
    <p>You receive one share, less the 0.001 that Montra locks for good.</p>
    <p>To collect, open the composite first and take the slices out. A pool holding upside slices needs opening before their date if you want to buy the baskets.</p>
    <p>Montra may list a pool without a price, because it has no market price for the slices inside.</p>
    <h2>Three layers</h2><p>Split a basket at $12, then split its safer slice at $6 with a later end date. You now hold a senior layer paid up to $6, a middle layer from $6 to $12, and a top layer above that. The second series needs the later date so the first one has settled before it ends.</p></>],
  ["telegram", "Telegram bot", "Using slices", "Check a loan or your slices from Telegram.", () => <>
    <p>Open <Out href="https://t.me/Prismslices_bot">@Prismslices_bot</Out> and press Start.</p>
    <Table head={["Send", "You get"]} rows={[[<code>/borrow</code>, "What a lender pays for each BEDROCK today, and the price to buy it back"], [<code>/borrow 0.1</code>, "The same for an exact amount"], [<code>/series</code>, "Every open series and its end date"], ["A wallet address", "The slices it holds, how long is left and a calendar link for the end date"]]} />
    <h2>What it can't do</h2><p>The bot only reads what is public on Elysium. It can't move your tokens, it doesn't store your address, and it never asks for a seed phrase or private key. To borrow, you confirm in your own wallet on the site.</p></>],
  ["settlement", "Settlement and auction", "Reference", "How the final price is found without a price feed.", () => <>
    <p>When a series reaches its date, the baskets still locked go on sale for 24 hours.</p>
    <h2>The price</h2><p>The auction opens at the fixed price multiplied by 2 to the power of <i>n</i>. Series opened in the app use <i>n</i> = 3, so they open at 8 times the fixed price. The price halves at even steps and moves in a straight line between them.</p>
    <Table head={["Hours in", "Price with a fixed price of $8"]} rows={[["0", "$64"], ["8", "$32"], ["12", "$24"], ["16", "$16"], ["24", "$8"]]} />
    <p>Buyers can take any amount at the current price. A patient buyer waits for a price they like and risks someone else buying first. That competition is what sets the final price.</p>
    <h2>Who gets what</h2><p>For each basket sold, the fixed price goes to the safer slices and the rest goes to the upside slices. Baskets left at the end go to the safer slices.</p>
    <h2>When holders can collect</h2><p>As soon as everything is sold, or when the 24 hours are up. Slices can be collected at any later time.</p><p>Under Positions on the dashboard, press Collect next to your slices. An upside slice shows the button only if the auction earned something above the fixed price.</p>
    <h2>With few bidders</h2><p>The price can drift close to the fixed price before anyone buys. The safer slice is still paid in full on every basket sold. The upside slice bears the shortfall.</p></>],
  ["contracts", "Contracts", "Reference", "Addresses and the functions you need to integrate.", ({ d }) => <>
    <Table head={["Contract", "Address"]} rows={[["Prism engine", <Addr a={d?.prism} />], ["Prism desk", <Addr a={d?.desk} />], ["BEDROCK", <Addr a={BEDROCK} />], ["USDC on Elysium", <Addr a={USDC} />]]} />
    <p>Elysium's chain ID is <code>99901</code>. Neither Prism contract has an owner, an upgrade path or a pause.</p>
    <h2>Engine</h2>
    <Table head={["Function", "What it does"]} rows={[
      [<code>create(asset, cash, strike, expiry, halvings)</code>, "Opens a series and deploys its two slice tokens. Strike is in cash base units for one whole asset."],
      [<code>split(id, saferOut, maxAsset, maxCash, saferTo, riseTo)</code>, "Locks the asset and mints both slices, to one address or two."],
      [<code>merge(id, saferIn, to)</code>, "Hands back matching slices before the date."],
      [<code>exercise(id, amount, to)</code>, "Pays the strike with upside slices and takes the asset."],
      [<code>buy(id, amount, maxCash, to)</code>, "Buys in the closing auction."],
      [<code>redeemSafer(id, amount, to)</code>, "Collects for safer slices after settlement."],
      [<code>redeemRise(id, amount, to)</code>, "Collects for upside slices after settlement."],
      [<code>series(id)</code>, "Reads a series, including both slice addresses."]]} />
    <p>In the contracts the slices are called SAFER and RISE. <code>previewSplit</code>, <code>previewMerge</code>, <code>strikeCost</code> and <code>auctionCost</code> return amounts before you send anything.</p>
    <h2>Desk</h2>
    <Table head={["Function", "What it does"]} rows={[
      [<code>post(sell, buy, sellAmount, buyAmount)</code>, "Posts an offer and moves the tokens for sale into the desk."],
      [<code>fill(offerId, sold, maxPay, to)</code>, "Takes all or part of an offer."],
      [<code>cancel(offerId)</code>, "Returns what is left to the person who posted it."],
      [<code>borrow(seriesId, offerId, safer, maxAsset, maxCash, minReceived)</code>, "Splits a basket and sells the safer slices into a lender's offer in one transaction."]]} />
    <h2>Tokens that work</h2><p>Any ERC-20 that moves exactly the amount sent. Tokens that charge a fee on transfer are refused. Tokens whose balances change by themselves are not supported and can damage a series that uses them.</p></>],
  ["fees", "Fees", "Reference", "What you pay, and to whom.", () => <Table head={["Cost", "Amount", "Paid to"]} rows={[["Splitting, rejoining, buying, collecting", "No Prism fee", "Nobody"], ["Posting, filling or cancelling an offer", "No Prism fee", "Nobody"], ["Network gas", "Usually a fraction of a cent, in HYPE", "Elysium"], ["Buying or selling BEDROCK", "Montra's trading costs", "Montra and its pools"]]} />],
  ["risks", "Risks", "Reference", "Read this before you use real money.", () => <>
    <h2>Not audited</h2><p>Tests pass, but no outside firm has checked the code. A bug could lose everything in a series, so use amounts you can afford to lose.</p>
    <h2>Either slice can lose money</h2><p>If the basket ends below the fixed price, the safer slice gets a basket worth less, and the upside slice gets nothing.</p>
    <h2>There may be nobody to trade with</h2><p>Prism is new. Offers can run out, and the closing auction may have few bidders or none.</p>
    <h2>Anyone can open a series</h2><p>Check the token address under More details before you split. Tokens whose balances change by themselves can damage a series.</p>
    <h2>Prism depends on others</h2><p>If Elysium or a token inside the basket fails, Prism can't repair it.</p></>],
  ["faq", "FAQ", "Reference", "Short answers to common questions.", () => <>{[...FAQ, ["Can I sell a slice before the date?", "Yes, to anyone. Earn and Upside on the dashboard have a board where you can fill an offer or post your own."], ["What if I forget to collect?", "Nothing expires after settlement. Your share waits in the contract."], ["Can someone change a series after I join?", "No. No one has that ability, including the people who built Prism."]].map(([q, a]) => <section key={q}><h2>{q}</h2><p>{a}</p></section>)}</>],
];
export const docTitle = (slug) => (PAGES.find(([s]) => s === (slug ?? "overview")) ?? [0, "Docs"])[1];

export default function Docs({ slug = "overview", deployment }) {
  const [q, setQ] = useState(""), i = PAGES.findIndex(([s]) => s === slug), page = PAGES[i];
  const shown = PAGES.filter(([, t, , sum]) => `${t} ${sum}`.toLowerCase().includes(q.trim().toLowerCase())), groups = [...new Set(shown.map((p) => p[2]))];
  const Body = page?.[4], link = (s) => (s === "overview" ? "/docs" : `/docs/${s}`);
  const list = <>
    <label className="skip" htmlFor="find">Find a page</label><input id="find" type="text" placeholder="Find a page" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} />
    {groups.map((g) => <div key={g}><p className="side-head">{g}</p><ul>{shown.filter((p) => p[2] === g).map(([s, t]) => <li key={s}><a href={link(s)} aria-current={s === slug ? "page" : undefined}>{t}</a></li>)}</ul></div>)}
    {!shown.length && <p className="hint">No page matches. Try a shorter word.</p>}</>;
  return (
    <div className="wrap docs">
      <nav className="side" aria-label="Docs">{list}</nav>
      <details className="side-small" key={slug}><summary>{page?.[1] ?? "Docs"}<span className="add"><Icon name="plus" size={14} /></span></summary><ul>{PAGES.map(([s, t]) => <li key={s}><a href={link(s)} aria-current={s === slug ? "page" : undefined}>{t}</a></li>)}</ul></details>
      <article className="prose">
        {page ? <><h1>{page[1]}</h1><p className="lead">{page[3]}</p><Body d={deployment} />
          <nav className="next" aria-label="Previous and next page">{PAGES[i - 1] ? <a href={link(PAGES[i - 1][0])}><small>Previous</small>{PAGES[i - 1][1]}</a> : <span />}{PAGES[i + 1] && <a href={link(PAGES[i + 1][0])}><small>Next</small>{PAGES[i + 1][1]}</a>}</nav></>
          : <><h1>No such page</h1><p className="lead">The docs don't have that page. Pick one from the list, or go to the <a href="/docs">overview</a>.</p></>}
      </article>
    </div>
  );
}
