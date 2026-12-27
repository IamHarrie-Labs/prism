import { erc20Abi, maxUint256 } from "viem";
import { DESK, PRISM, pub } from "./chain.js";

// A practice run. The node executes these calls on Prism's deployed contracts, on top of the latest block, and keeps
// nothing. The practice wallet is filled from the exchange's own holdings, which only works because nothing is sent.
const EXCHANGE = "0xE2e105d3F7209A9DA11f83cCf3E7398a753823F1", ME = "0x5072616374696365507269736d00000000000001", LENDER = "0x5072616374696365507269736d00000000000002", BUYER = "0x5072616374696365507269736d00000000000003";
const AUCTION = 86400n;
const erc = (account, to, functionName, args) => ({ account, to, abi: erc20Abi, functionName, args });

// How long after the end date the auction price has fallen to `price`. Mirrors auctionCost in Prism.sol.
export function auctionTime(strike, halvings, price) {
  for (let k = 0n, high = strike << BigInt(halvings); k < BigInt(halvings); k++, high /= 2n)
    if (price * 2n >= high) { const n = BigInt(halvings) * high, t = price >= high ? (k * AUCTION) / BigInt(halvings) : ((k * high + 2n * (high - price)) * AUCTION + n - 1n) / n; return t < AUCTION ? t : AUCTION - 1n; } // at the fixed price itself, the last second
  return AUCTION - 1n;
}

export const purse = (s) => ({ asset: s.unit, cash: (s.strike * 5n) / 4n }); // one basket, and enough to buy it back
// The best open offer that covers this amount, or a practice lender asking about 3% when none does.
export function lender(s, offers, n) {
  const eq = (a, b) => a.toLowerCase() === b.toLowerCase();
  const o = offers.filter((x) => eq(x.buy, s.safer) && eq(x.sell, s.cash) && (n * x.sellAmount) / x.buyAmount <= x.left).sort((a, b) => (a.sellAmount * b.buyAmount > b.sellAmount * a.buyAmount ? -1 : 1))[0];
  return o ?? { practice: true, sellAmount: (s.strike * 31n) / 32n, buyAmount: s.unit };
}

function story(d, s, steps, nextOffer) {
  const prism = (functionName, args) => ({ account: ME, to: d.prism, abi: PRISM.abi, functionName, args }), desk = (account, functionName, args) => ({ account, to: d.desk, abi: DESK.abi, functionName, args }), id = BigInt(s.id), have = purse(s);
  const calls = [erc(EXCHANGE, s.asset, "transfer", [ME, have.asset]), erc(EXCHANGE, s.cash, "transfer", [ME, have.cash]), ...[s.asset, s.cash].flatMap((t) => [d.prism, d.desk].map((to) => erc(ME, t, "approve", [to, maxUint256])))], marks = [];
  for (const x of steps) {
    let offer = x.offer?.id;
    if (x.kind === "borrow" && x.offer.practice) {
      const cash = 2n * have.cash;
      calls.push(erc(EXCHANGE, s.cash, "transfer", [LENDER, cash]), erc(LENDER, s.cash, "approve", [d.desk, maxUint256]), desk(LENDER, "post", [s.cash, s.safer, cash, (cash * x.offer.buyAmount) / x.offer.sellAmount]));
      offer = nextOffer;
    }
    marks.push(calls.length);
    calls.push(x.kind === "split" ? prism("split", [id, x.n, maxUint256, maxUint256, ME, ME]) : x.kind === "borrow" ? desk(ME, "borrow", [id, BigInt(offer), x.n, maxUint256, maxUint256, 0n]) : x.kind === "merge" ? prism("merge", [id, x.n, ME]) : prism("exercise", [id, x.n, ME]));
  }
  return { calls, marks, prism };
}
const holdings = (s) => [s.asset, s.cash, s.safer, s.rise].map((t) => erc(ME, t, "balanceOf", [ME]));
async function simulate(blocks) {
  const out = await pub.simulateBlocks({ blocks });
  for (const b of out) for (const c of b.calls) if (c.status !== "success") throw c.error ?? new Error("Elysium refused that step.");
  return out;
}

// Where the practice wallet stands after these steps.
export async function rehearse(d, s, steps) {
  const nextOffer = await pub.readContract({ address: d.desk, abi: DESK.abi, functionName: "count" });
  const { calls, marks, prism } = story(d, s, steps, nextOffer), [b] = await simulate([{ calls: [...calls, prism("series", [BigInt(s.id)]), ...holdings(s)] }]);
  const [after, asset, cash, safer, rise] = b.calls.slice(calls.length).map((c) => c.result);
  return { steps, nextOffer, locked: after.locked, asset, cash, safer, rise, block: b.number, gas: marks.map((i) => b.calls[i].gasUsed) };
}

// The same steps, then the end date: the closing auction with buyers at `price`, and both slices collected.
export async function ending(d, s, at, price) {
  const { calls, prism } = story(d, s, at.steps, at.nextOffer), id = BigInt(s.id), sold = price >= s.strike && at.locked > 0n, t = BigInt(s.expiry);
  const blocks = [{ calls }];
  if (sold) blocks.push({ blockOverrides: { time: t + auctionTime(s.strike, s.halvings, price) }, calls: [erc(EXCHANGE, s.cash, "transfer", [BUYER, (at.locked * price * 101n) / (s.unit * 100n) + 1n]), erc(BUYER, s.cash, "approve", [d.prism, maxUint256]), { ...prism("buy", [id, at.locked, maxUint256, BUYER]), account: BUYER }] });
  const last = [at.safer > 0n && prism("redeemSafer", [id, at.safer, ME]), at.rise > 0n && prism("redeemRise", [id, at.rise, ME])];
  blocks.push({ blockOverrides: { time: t + AUCTION + 1n }, calls: [...last.filter(Boolean), prism("phase", [id])] });
  const got = (await simulate(blocks)).at(-1).calls.map((c) => c.result), safer = last[0] ? got.shift() : [0n, 0n], rise = last[1] ? got.shift() : 0n;
  return { price, sold, saferAsset: safer[0], saferCash: safer[1], rise };
}
