# Architecture

This is the longer explanation, for anyone reading the contracts or building on them. The [README](../README.md) has the short one.

![The site, the wallet, the two Prism contracts and Montra](diagrams/architecture.png)

## What a series stores

A series is one struct inside `Prism.sol`. Its terms are set by `create` and never change: the asset being split, the cash token the strike is paid in, the strike, the expiry and `halvings`, which sets how high the auction starts.

Three numbers move:

| Field | Meaning |
| --- | --- |
| `locked` | How much of the asset the series holds |
| `paid` | Cash that belongs to SAFER |
| `surplus` | Cash that belongs to RISE, from the auction |

The engine holds the tokens of every series in one address, so these three numbers are what keeps one series from spending another's. The proof page adds them up per token and compares the total with the engine's real balance.

## The rule that has to hold

Before expiry, `locked` equals the supply of RISE in every series. Each function keeps that true:

| Function | `locked` | RISE supply | `paid` |
| --- | --- | --- | --- |
| `split` | up by the asset brought | up by the same | up by any cash brought |
| `merge` | down by the asset returned | down by the same | down by the cash returned |
| `exercise` | down by the amount | down by the same | up by the strike cost |

After expiry nobody can split, merge or exercise. `buy` lowers `locked`, adds the strike part to `paid` and the rest to `surplus`. SAFER then shares `locked` and `paid`, and RISE shares `surplus`.

![The life of a series](diagrams/life.png)

## Phases

`phase` is worked out from the clock and the amount still locked, so nobody has to send a transaction to move a series along.

| Phase | When | What is allowed |
| --- | --- | --- |
| Open | Before expiry | `split`, `merge`, `exercise` |
| Auction | The next 24 hours, while something is locked | `buy` |
| Settled | After 24 hours, or as soon as everything is sold | `redeemSafer`, `redeemRise` |

## Joining after an early exercise

Suppose ten baskets are locked at $8 and a RISE holder exercises four. The series now has six baskets and $32, shared by ten SAFER.

If a newcomer could still bring one basket for one SAFER, they would own a share of that $32 without paying for it. So `previewSplit` asks for the current mix. One new SAFER costs 0.6 of a basket and $3.20, and comes with 0.6 RISE. `merge` returns the same mix.

If every basket has been exercised the series is full and `split` reverts with `SeriesFull`.

## The auction price

The auction opens at `strike × 2^halvings` and halves `halvings` times over 24 hours, moving in a straight line between those points. The site always uses 3, which gives a start of 8 times the strike. The contract accepts 1 to 7.

![The auction curve](diagrams/auction.png)

It starts high because the contract has no idea what the basket is worth. With 3 halvings, a basket worth up to 8 times the strike can still find its price. The cost is that the last stretch near the strike moves slowly.

## Rounding

Amounts a user pays are rounded up. Amounts the contract pays out are rounded down. The leftover is a few base units and stays in the series. The random test checks that being first or last to collect never pays better.

## Tokens it refuses

`_pull` measures the balance before and after a transfer. If the difference isn't the exact amount, the call reverts with `InexactTransfer`, which rules out tokens that charge a fee on transfer. Every function that moves tokens has a reentrancy guard and updates its books before sending anything.

Rebasing tokens pass that check on the way in and can still change later. The engine can't detect it, so they are listed as unsupported.

## The desk

`PrismDesk` holds open offers. The maker's tokens go into escrow when the offer is posted, so a fill can't fail because the maker moved their money. Offers can be filled in part, and the maker can cancel and withdraw what is left at any time.

`borrow` joins the desk and the engine. It takes the borrower's basket, calls `split` with the lender as the receiver of SAFER and the borrower as the receiver of RISE, and sends the lender's cash to the borrower. The caller passes limits on what goes in and the least they will accept back.

The engine doesn't know the desk exists. Anyone can write a different market for slices and it will have the same access.

## Three layers

SAFER is a normal token, so it can be the asset in another series. Split a basket at $12, then split its SAFER at $6:

| Holder | Paid |
| --- | --- |
| SAFER of the second series | The first $6 |
| RISE of the second series | The next $6 |
| RISE of the first series | Everything above $12 |

The second series needs a later date, so the first one has settled by the time it ends.

## Crash cover

Cover uses the same contract with the tokens swapped. USDC is the locked asset and BEDROCK is the cash. For cover at $8 the strike is 0.125 BEDROCK for each USDC. If BEDROCK falls below $8, the RISE holder hands in 0.125 BEDROCK and takes a full dollar. The dollars were locked on the first day, so the payout doesn't depend on whoever wrote the cover.

## The site

The site is static files. It needs no server and no database. The Telegram bot in [`bot`](../bot) runs beside it as a few small functions. It reads Elysium the same way, stores nothing and has no key that could sign a transaction.

- Prism's state comes from Elysium over a public RPC, batched with multicall. If the first node doesn't answer, the site asks a second one.
- The BEDROCK price and its chart come from Montra's public API. If that is down, the slices still work and the dollar figures are missing.
- Each write is simulated before the wallet is asked to sign, so most mistakes show up as a message on the page and cost no gas.
- Wallets are found with EIP-6963, so someone with two installed can choose.

## Checking the live code

`scripts/verify.mjs` compiles the contracts, runs their constructors in a read-only call to get the exact code they would deploy, and compares that with what is on Elysium. It also checks that the desk points at the right engine. It needs no key and sends nothing.

## Changing the drawings

The pictures come from [`diagrams/draw.mjs`](diagrams/draw.mjs). The top of that file says how to run it.
