<p align="center"><img src="docs/images/bento.png" alt="Prism at a glance: the home page, the split into RISE and SAFER, the dashboard and the proof page" width="100%"></p>

<h1 align="center"><img src="web/public/icon.svg" alt="" width="34" align="center">&nbsp;Prism</h1>

<p align="center">
  <b>Split a basket by risk.</b><br>
  Lock one Montra composite and get two tokens back. One is safer. The other gets the upside.
</p>

<p align="center">
  <a href="https://useprism-app.vercel.app"><img alt="Live app" src="https://img.shields.io/badge/live%20app-useprism--app.vercel.app-0c0f14?style=flat-square"></a>
  <img alt="Elysium, chain 99901" src="https://img.shields.io/badge/Elysium-chain%2099901-2c5fe0?style=flat-square">
  <img alt="Solidity 0.8.28" src="https://img.shields.io/badge/Solidity-0.8.28-363636?style=flat-square&logo=solidity">
  <img alt="15 tests" src="https://img.shields.io/badge/tests-15%20passing-0c6b45?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5a5a5a?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://useprism-app.vercel.app">Live app</a> ·
  <a href="https://useprism-app.vercel.app/proof">Proof of reserves</a> ·
  <a href="https://useprism-app.vercel.app/docs">User docs</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="docs/demo-script.md">Demo script</a>
</p>

---

## Contents

- [Why I built this](#why-i-built-this)
- [How a split works](#how-a-split-works)
- [Look around in two minutes](#look-around-in-two-minutes)
- [What you can do with a slice](#what-you-can-do-with-a-slice)
- [The life of a series](#the-life-of-a-series)
- [How the closing price is found](#how-the-closing-price-is-found)
- [Borrowing in one transaction](#borrowing-in-one-transaction)
- [Architecture](#architecture)
- [Live contracts](#live-contracts)
- [Run it yourself](#run-it-yourself)
- [What has been tested](#what-has-been-tested)
- [What can go wrong](#what-can-go-wrong)
- [Where things are](#where-things-are)

---

## Why I built this

BEDROCK is a composite on Montra: one token with a basket of other tokens inside it. If you hold it, you hold all of its risk. Someone who wants a calmer position and someone who wants a bolder one are stuck buying the same thing.

The usual way to get dollars out of a basket is to borrow against it. That brings a price feed that can be wrong and a liquidation that can hit you at the worst moment of a bad day.

Prism cuts the basket in two and lets each half go to the person who wants it. Since the halves always add up to the basket, there is no loan to fall behind on and nothing to liquidate.

## How a split works

Pick a fixed price and an end date. Say $8, with BEDROCK trading at $10.25. You lock one BEDROCK and receive one of each:

| Token | On the site | What it is owed |
| --- | --- | --- |
| **SAFER** | Safer slice | The first $8. If nobody pays $8 for the basket, it gets the basket. |
| **RISE** | Upside slice | Anything above $8. It can also buy the basket for $8 at any point before the date. |

<p align="center"><img src="docs/diagrams/payout.png" alt="With a fixed price of $8: a basket ending at $14 pays SAFER $8 and RISE $6, one ending at $9 pays $8 and $1, one ending at $5 goes to SAFER and RISE gets nothing" width="820"></p>

Both are ordinary ERC-20 tokens. You can send them, sell them, or put them inside another composite. While you hold a matching pair you can also rejoin them and take your basket back.

## Look around in two minutes

You don't need a wallet for any of this.

1. Open the [home page](https://useprism-app.vercel.app). The block at the top is one BEDROCK at today's price, cut at $8.
2. Scroll to "One basket, four endings". It plays four prices and shows what each slice is paid.
3. Open the [proof page](https://useprism-app.vercel.app/proof). Your browser asks Elysium what the contract owes and what it holds, and puts the two side by side.
4. Look at the [first real split](https://elysium.kinetiq.xyz/tx/0x680885e4ebe34ed6998eed73b6e7f9394e49ab03b8e0c2c320203f981dc54f49) on the explorer.

The dashboard needs a wallet on Elysium. To click through it with test money, see [Run it yourself](#run-it-yourself).

<p align="center"><img src="docs/images/dashboard.png" alt="The dashboard on Elysium with 0.1 of each slice, the BEDROCK price chart and the split panel" width="100%"></p>
<p align="center"><sub>The dashboard on Elysium, holding the two halves of the first split.</sub></p>

## What you can do with a slice

| You want to | You do this |
| --- | --- |
| Get dollars and keep a way back to your basket | Borrow: split the basket and sell SAFER to a lender in one transaction |
| Earn a set return | Buy SAFER for less than its fixed price |
| Take more upside with a known worst case | Buy RISE. The most you can lose is what you paid. |
| Protect a basket against a crash | Buy cover, which is a series turned around: USDC is locked and BEDROCK is the payment |
| Hold several prices and dates as one token | Put slices in a new Montra composite from the Combine page |
| Pay three holders in order | Split a SAFER slice again, with a lower price and a later date |

Composites sit at both ends. A basket goes in at the start, and the slices that come out can become a new basket.

## The life of a series

Everyone who splits at the same price and date shares a series. Anyone can open one, up to two years out.

<p align="center"><img src="docs/diagrams/life.png" alt="A series is opened, stays open until the end date, goes through a 24-hour closing auction and settles" width="100%"></p>

1. **Open.** People split and rejoin. A RISE holder can pay the fixed price and take a basket, and that money is set aside for SAFER.
2. **Closing auction.** At the end date, whatever is still locked goes on sale for 24 hours.
3. **Settled.** SAFER collects the fixed price and any unsold baskets. RISE collects what buyers paid above the fixed price. There is no deadline to collect.

One detail took some care. If RISE buys a basket early, SAFER is part cash from then on. A person splitting after that has to bring the same mix of cash and basket, otherwise they would be buying a share of money that earlier holders were already paid.

## How the closing price is found

Bidders set it. The auction starts far above any sensible price and falls until someone buys. In series opened from the site it starts at 8 times the fixed price and halves every 8 hours.

<p align="center"><img src="docs/diagrams/auction.png" alt="For a fixed price of $8 the auction falls from $64 to $32 at 8 hours, $16 at 16 hours and $8 at 24 hours" width="760"></p>

Waiting gets you a lower price and the chance that somebody buys first. If the basket is worth less than the fixed price, nobody has a reason to bid, and SAFER receives it.

This only works well with more than one bidder. A RISE holder who doesn't want to depend on that should pay the fixed price before the date and take the basket.

## Borrowing in one transaction

A lender posts an offer such as "31 USDC for 4 SAFER at $8". A borrower with 4 BEDROCK takes it:

```mermaid
sequenceDiagram
    autonumber
    actor L as Lender
    actor B as Borrower
    participant D as PrismDesk
    participant P as Prism engine

    L->>D: post 31 USDC for 4 SAFER
    B->>D: borrow with 4 BEDROCK
    D->>P: split 4 BEDROCK
    P-->>L: 4 SAFER
    P-->>B: 4 RISE
    D-->>B: 31 USDC
    Note over B,P: Before the end date
    B->>P: pay 32 USDC and burn 4 RISE
    P-->>B: 4 BEDROCK
    Note over L,P: After the end date
    L->>P: redeem 4 SAFER
    P-->>L: 32 USDC
```

The borrower pays 1 USDC for the loan. If they never come back, they keep the 31 USDC and owe nothing. The baskets go to auction, and they still collect anything above $8 each. If the lender's offer changes before the transaction lands, the whole thing reverts and the baskets stay where they were.

## Architecture

<p align="center"><img src="docs/diagrams/architecture.png" alt="The site asks a wallet to sign. The wallet calls PrismDesk and the Prism engine on Elysium. The engine locks BEDROCK and mints SAFER and RISE, which can go into Montra's composite factory." width="100%"></p>

| Piece | What it does |
| --- | --- |
| [`Prism.sol`](contracts/Prism.sol) | The engine. It holds the locked tokens, mints and burns slices, runs the auction and pays out. Each series has its own books. |
| [`PrismDesk.sol`](contracts/PrismDesk.sol) | A board of offers held in escrow, plus the one-transaction borrow. It has no special rights over the engine. |
| [`SliceToken.sol`](contracts/SliceToken.sol) | The ERC-20 used for both slices, with permit. Only the engine can mint or burn it. |
| [`web`](web) | The site: React, built with Vite into static files. It reads Elysium straight from the browser. |

The contracts have no owner, no fee and no pause, and they can't be upgraded. The site shows BEDROCK's price from Montra's API so you can see where you stand. The contracts never read it.

[docs/architecture.md](docs/architecture.md) covers the accounting, the rounding and the reasons behind the main decisions.

## Live contracts

Everything is on Elysium, chain `99901`.

| Contract | Address |
| --- | --- |
| Prism engine | [`0x98a99501aba8394d46a0c0d45819660880f49217`](https://elysium.kinetiq.xyz/address/0x98a99501aba8394d46a0c0d45819660880f49217) |
| PrismDesk | [`0x3980fc8e3be4352186a1b5d39404ff6c2b9053c9`](https://elysium.kinetiq.xyz/address/0x3980fc8e3be4352186a1b5d39404ff6c2b9053c9) |
| BEDROCK (Montra's) | [`0x78688be7f30a2c57614ea3ac62ad48bcc8c69806`](https://elysium.kinetiq.xyz/address/0x78688be7f30a2c57614ea3ac62ad48bcc8c69806) |

`npm run verify` compiles this repo and compares the result with the code on chain. On 24 December 2026 both matched.

## Run it yourself

You need Node.js 22.10 or newer. I build it on 24.

```bash
npm install
npm run dev
```

That runs the site against the real Elysium at `http://localhost:5178`.

To try the dashboard with test money, start a copy of Elysium on your machine. It comes with three series, a few offers and a funded test wallet.

```bash
npm run chain
```

Wait for `ready`, then open a second terminal:

```bash
npm run dev:local
```

| Command | What it does |
| --- | --- |
| `npm test` | Contract tests on a local chain |
| `npm run test:fork` | The full loop on a copy of Elysium, with Montra's real contracts |
| `npm run verify` | Compares the live contracts with this repo |
| `npm run build` | Builds the site into `web/dist` |

To deploy your own copy, run `node scripts/cost.mjs` for a gas estimate, open `/deploy` on the site and confirm two transactions from your wallet. Then put the two addresses in `web/src/deployment.json`.

## What has been tested

There are 14 contract tests and one long test against a copy of Elysium.

- The contract tests go through every step of a series, borrowing, cover, three layers, part-filled offers and wrong-stage calls. They also try a token that takes a fee on transfer and one that calls back in mid-transfer.
- One test makes 140 random moves. It checks the backing after each and pays everybody out at the end.
- The [fork test](test/fork.test.mjs) buys BEDROCK through Montra's own zap, borrows against it, builds a composite out of two SAFER slices with Montra's factory, runs the auction, and opens everything back up into dollars.

## What can go wrong

Please read this before using real money.

- Nobody outside the project has audited the contracts. A bug could lose everything in a series, so keep amounts small.
- SAFER can lose money. If the basket falls below the fixed price, SAFER holders own a basket that is worth less.
- RISE can end at zero, and often will.
- It needs other people. Offers may be missing, and an auction with one bidder can end close to the fixed price, which hurts RISE.
- Rebasing tokens aren't supported. One could break the series it is in. Other series are kept apart from it.
- If a token inside a basket freezes, Prism can't unfreeze it.
- The slices behave like options, and some countries restrict who can trade those.

## Where things are

```
contracts/      the engine, the desk and the slice token
test/           contract tests and the fork test
scripts/        compile, verify, gas estimate, local copy of Elysium
web/            the site
brand/          logo studies
docs/           architecture notes, drawings, demo script
```

## Credit

Splitting a position instead of lending against it follows [Vitalik Buterin's post on index assets built from options](https://ethresear.ch/t/building-index-tracking-assets-on-top-of-options-instead-of-debt/25036). split.markets does physically settled splits for ETH. Prism takes the idea to baskets, settles by auction, and makes slices that work as composite legs.

Prism is an independent project and isn't affiliated with Montra. The code is under the [MIT License](LICENSE).
