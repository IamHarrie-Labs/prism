<p align="center"><img src="docs/images/home.png" alt="The Prism home page: one BEDROCK separated into a safer slice and an upside slice" width="100%"></p>

<h1 align="center"><img src="web/public/icon.svg" alt="" width="34" align="center">&nbsp;Prism</h1>

<p align="center">
  <b>Split a basket by risk.</b><br>
  Prism separates a Montra composite into two tokens, one with less risk and one with more of the upside.
</p>

<p align="center">
  <a href="https://prismslices.xyz"><img alt="Live app" src="https://img.shields.io/badge/live%20app-prismslices.xyz-0c0f14?style=flat-square"></a>
  <img alt="Elysium, chain 99901" src="https://img.shields.io/badge/Elysium-chain%2099901-2c5fe0?style=flat-square">
  <img alt="Solidity 0.8.28" src="https://img.shields.io/badge/Solidity-0.8.28-363636?style=flat-square&logo=solidity">
  <img alt="22 tests" src="https://img.shields.io/badge/tests-22%20passing-0c6b45?style=flat-square">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-5a5a5a?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://prismslices.xyz">Live app</a> ·
  <a href="https://prismslices.xyz/try">Try it without a wallet</a> ·
  <a href="https://youtu.be/Nr9x37JuoZQ">Demo video</a> ·
  <a href="https://x.com/prismslices">X</a> ·
  <a href="https://t.me/Prismslices_bot">Telegram bot</a> ·
  <a href="https://prismslices.xyz/proof">Proof of reserves</a> ·
  <a href="https://prismslices.xyz/docs">User docs</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="docs/demo-script.md">Demo script</a>
</p>

---

## Contents

- [The question](#the-question)
- [A simple example](#a-simple-example)
- [Look around in two minutes](#look-around-in-two-minutes)
- [What a slice makes possible](#what-a-slice-makes-possible)
- [The life of a series](#the-life-of-a-series)
- [How the closing price is found](#how-the-closing-price-is-found)
- [Borrowing in one transaction](#borrowing-in-one-transaction)
- [Architecture](#architecture)
- [Live contracts](#live-contracts)
- [Run it yourself](#run-it-yourself)
- [What the tests tell us](#what-the-tests-tell-us)
- [What we do not know](#what-we-do-not-know)
- [Where things are](#where-things-are)

---

## The question

A composite is one token that holds several others. BEDROCK, for example, holds WHYPE, KNTQ and MONTRA. Anyone who owns it accepts the risk of the whole basket, and I think it is worth asking whether that has to be the case. Two people can believe in the same basket and still want very different amounts of risk from it.

The usual answer is to borrow against the basket. Borrowing requires somebody to say what the basket is worth at every moment, so it depends on a price feed. It also requires a rule for what happens when that price falls, and that rule is liquidation. Both can fail, and they tend to fail on the days when people need them most.

Prism explores another possibility. Suppose we separate the basket into two parts and let each part be owned by the person who prefers it. The two parts together are still the whole basket. Nothing has been lent, so there is no debt that could be liquidated.

## A simple example

Consider one BEDROCK, trading at about $10. We choose a fixed price of $8 and an end date, and we lock the basket. In return we receive two tokens:

| Token | On the site | What it is owed |
| --- | --- | --- |
| **SAFER** | Safer slice | The first $8 of value. If nobody pays $8 for the basket, it receives the basket itself. |
| **RISE** | Upside slice | Whatever remains above $8. Before the end date, it may also buy the basket for $8. |

What each one is worth in the end depends on a single number, the final price. Here are three possible outcomes:

<p align="center"><img src="docs/diagrams/payout.png" alt="With a fixed price of $8: a basket ending at $14 pays SAFER $8 and RISE $6, one ending at $9 pays $8 and $1, one ending at $5 goes to SAFER and RISE gets nothing" width="820"></p>

The third outcome deserves attention. SAFER carries less risk than the basket, but it can still lose money.

Both slices are ordinary ERC-20 tokens, so they can be sent, sold, or placed inside another composite. Because a matching pair is equivalent to the basket, anyone who holds both can recombine them at any time before the end date.

## Look around in two minutes

I would encourage you to check these claims yourself. None of the steps below needs a wallet.

1. [Try it](https://prismslices.xyz/try). A practice wallet lets you split a basket or borrow against it, then choose a final price and see what each slice pays. Elysium runs the real contracts for each step and sends nothing.
2. Open the [home page](https://prismslices.xyz). The block at the top represents one BEDROCK at today's price, separated at $8.
3. Scroll to "One basket, four endings". It shows how the final price decides what each slice receives.
4. Open the [proof page](https://prismslices.xyz/proof). Your browser reads what the contract owes and what it holds directly from Elysium, so you do not have to rely on our word.
5. Look at the [first split](https://elysium.kinetiq.xyz/tx/0x680885e4ebe34ed6998eed73b6e7f9394e49ab03b8e0c2c320203f981dc54f49) and the [first loan](https://elysium.kinetiq.xyz/tx/0x5ba7f0e7d96f47e2f1bd897d379ac18fe50141be56e1194f5b05e3f87c9ff65c) on the explorer. I made the split. The loan was taken by a friend I invited, from their own wallet.
6. Ask the [Telegram bot](https://t.me/Prismslices_bot) what a lender would pay today.

The dashboard does need a wallet on Elysium. If you would like to explore all of it with test money, see [Run it yourself](#run-it-yourself).

<p align="center"><img src="docs/images/dashboard.png" alt="The dashboard on Elysium with 0.1 of each slice, the BEDROCK price chart and the split panel" width="100%"></p>
<p align="center"><sub>The dashboard on Elysium, holding the two halves of the first split.</sub></p>

## What a slice makes possible

Once the two parts are separate, several familiar things can be built from them.

| If you would like to | You can |
| --- | --- |
| Have dollars today and keep a way back to your basket | Split it and sell SAFER to a lender, in one transaction |
| Earn a return that is known if the basket holds its value | Buy SAFER for less than its fixed price |
| Have more upside, with a limit on the loss | Buy RISE. The most you can lose is what you paid. |
| Protect a basket against a fall | Buy cover, which is the same contract with the roles exchanged: USDC is locked and BEDROCK is the payment |
| Hold several prices and dates as one token | Place slices in a new Montra composite, from the Combine page |
| Pay three holders in order | Split a SAFER slice again, with a lower price and a later date |

What I find most interesting is that the process can repeat. A composite is separated into slices, and those slices can become the ingredients of a new composite.

## The life of a series

People who choose the same basket, price and end date can share a series. Anyone may open one, with an end date up to two years away, and its terms cannot be changed afterwards.

<p align="center"><img src="docs/diagrams/life.png" alt="A series is opened, stays open until the end date, goes through a 24-hour closing auction and settles" width="100%"></p>

1. **Open.** Baskets can be split and recombined. A RISE holder may pay the fixed price and take a basket, and that payment is set aside for SAFER.
2. **Closing auction.** At the end date, any basket that is still locked is offered for sale over 24 hours.
3. **Settled.** SAFER collects the fixed price, together with any basket that nobody bought. RISE collects what buyers paid above the fixed price. There is no deadline for collecting.

There is one subtle case. Suppose a RISE holder buys a basket early. SAFER is then backed partly by cash and partly by baskets. If a newcomer could still join with baskets alone, they would acquire a share of cash that earlier holders had already earned. For this reason, a new split has to bring the same mixture.

## How the closing price is found

How can a contract learn what a basket is worth without asking a price feed? Our approach is to let buyers reveal it. The auction begins well above any price we would expect and falls until somebody decides to buy. In a series opened from the site, it begins at 8 times the fixed price and halves every 8 hours.

<p align="center"><img src="docs/diagrams/auction.png" alt="For a fixed price of $8 the auction falls from $64 to $32 at 8 hours, $16 at 16 hours and $8 at 24 hours" width="760"></p>

A buyer who waits may pay less, but accepts the possibility that another buyer acts first. If the basket is worth less than the fixed price, nobody has a reason to bid, and SAFER receives it.

This reasoning assumes that several people are paying attention, and that may not be true. With a single bidder, the price can fall close to the fixed price and RISE would receive very little. A RISE holder who prefers not to depend on the auction can pay the fixed price before the end date and take the basket.

## Borrowing in one transaction

Suppose a lender offers 31 USDC for 4 SAFER with a fixed price of $8, and a borrower holds 4 BEDROCK. The sequence is as follows:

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

The cost to the borrower is 1 USDC, plus network gas. If they decide not to return, they keep the 31 USDC and owe nothing. Their baskets go to the auction, and they still collect anything paid above $8 for each. If the lender's offer changes before the transaction arrives, the whole transaction is undone and the baskets stay with the borrower.

## Architecture

We tried to keep the system small, because a small system is easier to examine. There are two contracts to understand, and a site that reads them.

<p align="center"><img src="docs/diagrams/architecture.png" alt="The site asks a wallet to sign. The wallet calls PrismDesk and the Prism engine on Elysium. The engine locks BEDROCK and mints SAFER and RISE, which can go into Montra's composite factory." width="100%"></p>

| Piece | What it does |
| --- | --- |
| [`Prism.sol`](contracts/Prism.sol) | The engine. It holds the locked tokens, mints and burns slices, runs the auction and pays out. Each series has its own books. |
| [`PrismDesk.sol`](contracts/PrismDesk.sol) | A board of offers held in escrow, plus the one-transaction borrow. It has no special rights over the engine. |
| [`SliceToken.sol`](contracts/SliceToken.sol) | The ERC-20 used for both slices, with permit. Only the engine can mint or burn it. |
| [`web`](web) | The site: React, built with Vite into static files. It reads Elysium straight from the browser. |
| [`bot`](bot) | A [Telegram bot](https://t.me/Prismslices_bot) that quotes a loan, looks up the slices in a wallet and can post alerts. It only reads, and it saves nothing. |

Nobody owns the contracts, which means that nobody can pause them, upgrade them or charge a fee, including me. The site displays BEDROCK's price from Montra's API to help people decide. The contracts never read it.

[docs/architecture.md](docs/architecture.md) explains the accounting, the rounding and the reasons for the main decisions.

## Live contracts

Everything is on Elysium, chain `99901`.

| Contract | Address |
| --- | --- |
| Prism engine | [`0x98a99501aba8394d46a0c0d45819660880f49217`](https://elysium.kinetiq.xyz/address/0x98a99501aba8394d46a0c0d45819660880f49217) |
| PrismDesk | [`0x3980fc8e3be4352186a1b5d39404ff6c2b9053c9`](https://elysium.kinetiq.xyz/address/0x3980fc8e3be4352186a1b5d39404ff6c2b9053c9) |
| BEDROCK (Montra's) | [`0x78688be7f30a2c57614ea3ac62ad48bcc8c69806`](https://elysium.kinetiq.xyz/address/0x78688be7f30a2c57614ea3ac62ad48bcc8c69806) |

`npm run verify` compiles this repo and compares the result with the code on chain. When I ran it on 27 December 2026, both matched. I would suggest running it again yourself.

## Run it yourself

You will need Node.js 22.10 or newer.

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
| `npm test` | Contract tests on a local chain, in about a minute |
| `npm run test:fork` | The full loop on a copy of Elysium, with Montra's real contracts, in about two minutes |
| `npm run test:bot` | The Telegram bot on live data, with a stand-in for Telegram |
| `npm run verify` | Compares the live contracts with this repo |
| `npm run build` | Builds the site into `web/dist` |

To deploy your own copy, run `node scripts/cost.mjs` for a gas estimate, open `/deploy` on the site and confirm two transactions from your wallet. Then put the two addresses in `web/src/deployment.json`.

## What the tests tell us

There are 14 contract tests, one longer test that runs against a copy of Elysium, and seven for the Telegram bot.

- The contract tests cover each step of a series, borrowing, crash cover, three layers of slices, partly filled offers, and calls made at the wrong stage. They also include two hostile tokens: one that takes a fee on every transfer, and one that calls back into Prism during a transfer.
- One test makes 140 random moves, checks after each that the series is fully backed, and then pays everybody.
- The [fork test](test/fork.test.mjs) uses Montra's real contracts. It buys BEDROCK, borrows against it, builds a composite from two SAFER slices, runs the auction, and turns the result back into dollars.

These tests increase my confidence that the accounting is right. They cannot show that no mistake remains.

## What we do not know

It is important to be honest about the limits of this work, especially if you intend to use real money.

- Nobody outside the project has audited the contracts. An error could cost everything locked in a series, so I would recommend small amounts.
- SAFER can lose money. If the basket ends below the fixed price, its holders own a basket that is worth less.
- RISE can end at zero, and we should expect that to happen often.
- Offers and the auction depend on other people taking part. Prism is new, and we do not yet know how many will.
- Rebasing tokens are not supported. One of them could damage the series that uses it, although the accounts of other series are kept separate.
- If a token inside a basket stops transferring, Prism has no way to repair it.
- The slices behave like options, and some countries restrict who may trade those.

## Where things are

```
contracts/      the engine, the desk and the slice token
test/           contract tests and the fork test
scripts/        compile, verify, gas estimate, local copy of Elysium
web/            the site
bot/            the Telegram bot
brand/          logo studies
docs/           architecture notes, drawings, demo script
```

## Credit

The idea of splitting a position, where others would lend against it, comes from [Vitalik Buterin's post on index assets built from options](https://ethresear.ch/t/building-index-tracking-assets-on-top-of-options-instead-of-debt/25036). split.markets has built physically settled splits for ETH. What Prism adds is support for baskets, settlement by auction, and slices that can be used inside other composites.

Prism is an independent project and isn't affiliated with Montra. The code is under the [MIT License](LICENSE).
