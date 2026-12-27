import { explorer } from "./chain.js";

const DATE = "24 December 2026";
export const LEGAL = {
  security: ["Security", "What has been checked, what hasn't, and how to check for yourself.", ({ d }) => <>
    <h2>Current status</h2><p>Prism has not been audited. Treat it as experimental and keep amounts small.</p>
    <h2>How the contracts limit damage</h2><ul><li>No owner, no upgrade and no pause. Nobody can change the rules or move funds out of a series.</li><li>Each series keeps its own books, so a loss in one doesn't draw on another.</li><li>Tokens are counted on arrival. If less arrives than expected, the transaction is cancelled.</li><li>Functions that move tokens can't be re-entered part way through.</li><li>Prism never reads a price feed, so there is no feed to manipulate.</li></ul>
    <h2>What the tests cover</h2><p>Fourteen tests run on a local chain. They cover every stage, transfer-fee tokens, tokens that try to call back in, calls at the wrong time, and 140 random moves with the backing checked after each one. A fifteenth test runs the whole cycle on a copy of Elysium with Montra's live contracts.</p>
    <h2>Checking the live contracts</h2><p>The deployed code was compared with the tested code and matches it. You can read both contracts on the explorer{d ? <>: <a href={explorer("address", d.prism)} target="_blank" rel="noreferrer">engine</a> and <a href={explorer("address", d.desk)} target="_blank" rel="noreferrer">desk</a></> : null}. The <a href="/proof">proof page</a> compares what is owed with what is held.</p>
    <h2>Staying safe</h2><ul><li>Prism never asks for a seed phrase or private key.</li><li>Check that your wallet shows the engine or desk address listed in the <a href="/docs/contracts">docs</a> before you approve.</li><li>The app asks to approve only the amount a transaction needs.</li></ul></>],
  terms: ["Terms of use", `Last updated ${DATE}.`, () => <>
    <h2>What this site is</h2><p>This site is an interface to public smart contracts on the Elysium network. The contracts run on their own. We don't hold your tokens, can't reverse a transaction and can't recover a lost wallet.</p>
    <h2>Your responsibility</h2><p>You decide what to sign. You are responsible for your wallet, for taxes, and for checking that using Prism is lawful where you live. Don't use it if it isn't, or if you are subject to sanctions.</p>
    <h2>No advice</h2><p>Nothing on this site is financial, legal or tax advice. Examples show how the contracts work and don't predict results.</p>
    <h2>No guarantee</h2><p>The site and contracts are provided as they are, without warranties. The code is unaudited and may contain errors. To the extent the law allows, the people behind Prism are not liable for losses from using it.</p>
    <h2>Other services</h2><p>Prism relies on Elysium, Montra and wallet software, each run by others under their own terms. Prism is not affiliated with Montra.</p>
    <h2>Changes</h2><p>These terms may be updated, and the date above will change when they are. The contracts can't be changed.</p></>],
  privacy: ["Privacy", "Last updated 27 December 2026.", () => <>
    <h2>What we collect</h2><p>Nothing. There are no accounts, no cookies and no analytics on this site.</p>
    <h2>What others can see</h2><ul><li><b>Hosting.</b> The site is served by Vercel, which processes your IP address to deliver pages.</li><li><b>Network data.</b> Your browser reads the chain through nodes run by Kinetiq and Montra, and prices through Montra's API. They receive your IP address and, once you connect, the wallet address being looked up.</li><li><b>Alerts.</b> When a Prism transaction finishes, your browser sends its public transaction number to this site, and Prism's Telegram channel may post what happened, with a link to the transaction.</li><li><b>Telegram bot.</b> If you use the bot, Telegram handles your messages under its own policy. The bot looks up what you ask and doesn't save it.</li><li><b>Your wallet.</b> Your wallet software has its own privacy policy.</li><li><b>The chain.</b> Transactions on Elysium are public and permanent.</li></ul>
    <h2>What stays in your browser</h2><p>Prism saves one thing: the name of the wallet you last connected, so it can reconnect when you come back. Disconnecting in Prism removes it. Your wallet keeps its own list of connected sites.</p></>],
};
export default function Legal({ page, deployment }) {
  const [title, lead, Body] = LEGAL[page];
  return <div className="wrap legal"><article className="prose"><h1>{title}</h1><p className="lead">{lead}</p><Body d={deployment} /></article></div>;
}
