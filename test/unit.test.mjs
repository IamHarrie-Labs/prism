import { test, before } from "node:test";
import assert from "node:assert/strict";
import { encodeFunctionData } from "viem";
import { boot, fails, art, MAX, DAY } from "./kit.mjs";

const e18 = (n) => BigInt(Math.round(n * 1e6)) * 10n ** 12n, usd = (n) => BigInt(Math.round(n * 1e6));
let k, prism, desk, basket, cash, A, B, C, D;

before(async () => {
  k = await boot("local");
  [, A, B, C, D] = k.accounts;
  prism = await k.deploy("Prism");
  desk = await k.deploy("PrismDesk", [prism.address]);
  basket = await k.deploy("TestToken", ["BASKET", 18]);
  cash = await k.deploy("TestToken", ["USD", 6]);
  for (const u of [A, B, C, D]) for (const t of [basket, cash]) {
    await t.write(u, "mint", [u, 10n ** 30n]);
    for (const s of [prism, desk]) await t.write(u, "approve", [s.address, MAX]);
  }
});

async function open({ asset = basket, pay = cash, strike = usd(8), days = 30, halvings = 3 } = {}) {
  const expiry = (await k.now()) + days * DAY;
  const { result: id } = await prism.write(A, "create", [asset.address, pay.address, strike, expiry, halvings]);
  const s = await prism.read("series", id);
  return { id, expiry, safer: k.at(art.SliceToken.abi, s.safer), rise: k.at(art.SliceToken.abi, s.rise) };
}
const split = (u, id, n) => prism.write(u, "split", [id, n, MAX, MAX, u, u]);
const bal = (t, u) => t.read("balanceOf", u);

test("split then merge gives back exactly what went in", async () => {
  const s = await open(), before = await bal(basket, A);
  await split(A, s.id, e18(5));
  assert.equal(await bal(s.safer, A), e18(5));
  assert.equal(await bal(s.rise, A), e18(5));
  await prism.write(A, "merge", [s.id, e18(5), A]);
  assert.equal(await bal(basket, A), before);
  assert.equal(await s.safer.read("totalSupply"), 0n);
});

test("early buy-back: RISE pays the strike, SAFER collects it", async () => {
  const s = await open();
  await split(A, s.id, e18(2));
  await s.safer.write(A, "transfer", [B, e18(2)]);
  const c0 = await bal(cash, A);
  await prism.write(A, "exercise", [s.id, e18(2), A]);
  assert.equal(c0 - (await bal(cash, A)), usd(16));
  await fails(prism.write(B, "redeemSafer", [s.id, e18(2), B]), "WrongPhase");
  await k.warp(s.expiry);
  const b0 = await bal(cash, B);
  await prism.write(B, "redeemSafer", [s.id, e18(2), B]);
  assert.equal((await bal(cash, B)) - b0, usd(16));
});

test("a newcomer cannot dilute cash already paid to SAFER", async () => {
  const s = await open();
  await split(A, s.id, e18(1));
  await s.safer.write(A, "transfer", [B, e18(1)]);
  await s.rise.write(A, "transfer", [C, e18(1)]);
  await prism.write(C, "exercise", [s.id, e18(0.5), C]); // B's SAFER is now 0.5 basket + $4
  const [asset0, cash0] = await prism.read("previewRedeemSafer", s.id, e18(1));
  const [assetIn, cashIn, riseOut] = await prism.read("previewSplit", s.id, e18(100));
  assert.deepEqual([assetIn, cashIn, riseOut], [e18(50), usd(400), e18(50)]);
  await fails(prism.write(D, "split", [s.id, e18(100), MAX, 0n, D, D]), "TooMuch");
  await split(D, s.id, e18(100));
  assert.deepEqual(await prism.read("previewRedeemSafer", s.id, e18(1)), [asset0, cash0]);
  // and D can leave with the same mix
  const b = await bal(basket, D), c = await bal(cash, D);
  await prism.write(D, "merge", [s.id, e18(100), D]);
  assert.equal((await bal(basket, D)) - b, e18(50));
  assert.equal((await bal(cash, D)) - c, usd(400));
});

test("auction: opens at strike x 2^halvings, halves at even steps, never goes under the strike", async () => {
  const s = await open({ halvings: 3 });
  await split(A, s.id, e18(4));
  await fails(prism.write(C, "buy", [s.id, e18(1), MAX, C]), "WrongPhase");
  const costs = [];
  for (const h of [0, 8, 12, 16, 23]) { await k.warp(s.expiry + h * 3600); costs.push(await prism.read("auctionCost", s.id, e18(1))); }
  assert.deepEqual(costs.slice(0, 4), [usd(64), usd(32), usd(24), usd(16)]);
  assert.ok(costs[4] >= usd(8) && costs[4] < usd(9.1));
  await fails(split(A, s.id, 1n), "WrongPhase");
  await fails(prism.write(A, "exercise", [s.id, 1n, A]), "WrongPhase");
});

test("auction: SAFER is paid the strike, RISE gets the rest without acting", async () => {
  const s = await open({ halvings: 3 });
  await split(A, s.id, e18(4));
  await s.safer.write(A, "transfer", [B, e18(4)]);
  await k.warp(s.expiry + 12 * 3600 - 1); // the buy lands at 12h: $24 a basket
  await fails(prism.write(C, "buy", [s.id, e18(4), usd(90), C]), "TooMuch");
  await k.provider.request({ method: "evm_setNextBlockTimestamp", params: [`0x${(s.expiry + 12 * 3600 + 5).toString(16)}`] });
  const { result: paid } = await prism.write(C, "buy", [s.id, e18(4), MAX, C]);
  const b0 = await bal(cash, B), a0 = await bal(cash, A);
  await prism.write(B, "redeemSafer", [s.id, e18(4), B]); // sold out, so settled early
  await prism.write(A, "redeemRise", [s.id, e18(4), A]);
  assert.equal((await bal(cash, B)) - b0, usd(32));
  const spent = (await bal(cash, A)) - a0;
  assert.ok(spent > usd(63.9) && spent <= usd(64), String(spent));
  assert.ok(paid >= spent + usd(32));
});

test("nobody bids: SAFER receives the basket, RISE receives nothing", async () => {
  const s = await open();
  await split(A, s.id, e18(3));
  await s.safer.write(A, "transfer", [B, e18(3)]);
  await k.warp(s.expiry + DAY);
  const b0 = await bal(basket, B);
  await prism.write(B, "redeemSafer", [s.id, e18(3), B]);
  assert.equal((await bal(basket, B)) - b0, e18(3));
  const { result } = await prism.write(A, "redeemRise", [s.id, e18(3), A]);
  assert.equal(result, 0n);
});

test("three layers: a SAFER slice can itself be split", async () => {
  const top = await open({ strike: usd(12), days: 30 });
  await split(A, top.id, e18(1));
  const low = await open({ asset: top.safer, strike: usd(6), days: 32 });
  await top.safer.write(A, "approve", [prism.address, MAX]);
  await split(A, low.id, e18(1));
  assert.equal(await bal(low.safer, A), e18(1)); // senior
  assert.equal(await bal(low.rise, A), e18(1)); // middle
  assert.equal(await bal(top.rise, A), e18(1)); // top
  await prism.write(A, "merge", [low.id, e18(1), A]);
  await prism.write(A, "merge", [top.id, e18(1), A]);
  assert.equal(await top.safer.read("totalSupply"), 0n);
});

test("insurance: lock dollars, RISE may swap a crashed basket for them", async () => {
  const s = await open({ asset: cash, pay: basket, strike: e18(0.125) }); // $1 for 0.125 basket: $8 a basket
  await split(A, s.id, usd(80));
  await s.rise.write(A, "transfer", [B, usd(80)]);
  const c0 = await bal(cash, B), b0 = await bal(basket, B);
  await prism.write(B, "exercise", [s.id, usd(80), B]);
  assert.equal((await bal(cash, B)) - c0, usd(80));
  assert.equal(b0 - (await bal(basket, B)), e18(10));
});

test("borrow in one transaction, repay, and the lender collects", async () => {
  const s = await open();
  const { result: offerId } = await desk.write(B, "post", [cash.address, s.safer.address, usd(75), e18(10)]);
  const a0 = await bal(basket, A), c0 = await bal(cash, A);
  await fails(desk.write(A, "borrow", [s.id, offerId, e18(4), MAX, 0n, usd(31)]), "TooLittle");
  await fails(desk.write(A, "borrow", [s.id, offerId, e18(11), MAX, 0n, 0n]), "TooMuch");
  await desk.write(A, "borrow", [s.id, offerId, e18(4), e18(4), 0n, usd(30)]);
  assert.equal(a0 - (await bal(basket, A)), e18(4));
  assert.equal((await bal(cash, A)) - c0, usd(30));
  assert.equal(await bal(s.safer, B), e18(4));
  await prism.write(A, "exercise", [s.id, e18(4), A]);
  assert.equal(await bal(basket, A), a0);
  await k.warp(s.expiry);
  const b0 = await bal(cash, B);
  await prism.write(B, "redeemSafer", [s.id, e18(4), B]);
  assert.equal((await bal(cash, B)) - b0, usd(32));
  await desk.write(B, "cancel", [offerId]);
  assert.equal(await bal(cash, desk.address), 0n);
  assert.equal(await bal(basket, desk.address), 0n);
});

test("borrow works after an early exercise, with the cash part", async () => {
  const s = await open();
  await split(C, s.id, e18(10));
  await prism.write(C, "exercise", [s.id, e18(5), C]);
  const { result: offerId } = await desk.write(B, "post", [cash.address, s.safer.address, usd(75), e18(10)]);
  await fails(desk.write(A, "borrow", [s.id, offerId, e18(4), MAX, 0n, 0n]), "TooMuch");
  await desk.write(A, "borrow", [s.id, offerId, e18(4), e18(2), usd(16), usd(30)]);
  assert.equal(await bal(s.rise, A), e18(2));
  assert.equal(await bal(basket, desk.address), 0n);
});

test("offers: part fills, wrong token, cancel rights", async () => {
  const s = await open();
  await split(A, s.id, e18(3));
  await s.rise.write(A, "approve", [desk.address, MAX]);
  const { result: id } = await desk.write(A, "post", [s.rise.address, cash.address, e18(3), usd(7)]);
  await fails(desk.write(B, "cancel", [id]), "NotMaker");
  await fails(desk.write(B, "fill", [id, e18(4), MAX, B]), "TooMuch");
  const { result: paid } = await desk.write(B, "fill", [id, e18(1), MAX, B]);
  assert.equal(paid, 2333334n); // rounded up for the maker
  await fails(desk.write(A, "borrow", [s.id, id, e18(1), MAX, 0n, 0n]), "BadOffer");
  await desk.write(A, "cancel", [id]);
  await fails(desk.write(B, "fill", [id, 1n, MAX, B]), "TooMuch");
  assert.equal(await bal(s.rise, A), e18(2));
});

test("bad terms and bad tokens are refused", async () => {
  const t = (await k.now()) + DAY, go = (...a) => prism.write(A, "create", a);
  await fails(go(basket.address, basket.address, 1n, t, 3), "BadSeries");
  await fails(go(basket.address, cash.address, 0n, t, 3), "BadSeries");
  await fails(go(basket.address, cash.address, 1n, 1, 3), "BadSeries");
  await fails(go(basket.address, cash.address, 1n, t, 8), "BadSeries");
  await fails(go(A, cash.address, 1n, t, 3), "BadSeries");
  const tax = await k.deploy("TaxToken"), s = await open({ asset: tax });
  await tax.write(A, "mint", [A, e18(10)]);
  await tax.write(A, "approve", [prism.address, MAX]);
  await fails(split(A, s.id, e18(1)), "InexactTransfer");
  await fails(s.safer.write(A, "mint", [A, 1n]), "NotPrism");
});

test("a token that calls back in is stopped", async () => {
  const evil = await k.deploy("EvilToken"), s = await open({ asset: evil });
  await evil.write(A, "mint", [A, e18(10)]);
  await evil.write(A, "approve", [prism.address, MAX]);
  await split(A, s.id, e18(5));
  await evil.write(A, "arm", [prism.address, encodeFunctionData({ abi: prism.abi, functionName: "merge", args: [s.id, 1n, A] })]);
  await prism.write(A, "merge", [s.id, e18(1), A]);
  assert.equal(await evil.read("entered"), false);
  assert.equal(await evil.read("blockedWith"), "0x3ee5aeb5"); // ReentrancyGuardReentrantCall()
});

test("random play: always fully backed, never better to be last or first", async () => {
  let seed = 11; const r = (n) => (seed = (seed * 48271) % 2147483647) % n;
  const live = []; for (const strike of [1n, 7n, usd(3.333333), usd(8)]) live.push(await open({ strike, days: 60 }));
  const users = [A, B, C]; let done = 0;
  const check = async () => {
    let owedBasket = 0n, owedCash = 0n;
    for (const s of live) {
      const x = await prism.read("series", s.id), S = await s.safer.read("totalSupply"), U = await s.rise.read("totalSupply");
      assert.equal(x.locked, U, "locked == RISE"); assert.ok(S >= U);
      owedBasket += x.locked; owedCash += x.paid + x.surplus;
    }
    assert.ok((await bal(basket, prism.address)) >= owedBasket); assert.ok((await bal(cash, prism.address)) >= owedCash);
  };
  for (let i = 0; i < 140; i++) {
    const s = live[r(live.length)], u = users[r(3)], amt = BigInt(1 + r(1e9)) * BigInt(1 + r(1e9)), op = r(5);
    const each = async () => { const S = await s.safer.read("totalSupply"); return S ? (await prism.read("previewRedeemSafer", s.id, S)) : null; };
    const S0 = await s.safer.read("totalSupply"), v0 = await each();
    try {
      if (op < 2) await split(u, s.id, amt);
      else if (op === 2) await prism.write(u, "merge", [s.id, (await bal(s.safer, u)) / BigInt(1 + r(4)), u]);
      else if (op === 3) await prism.write(u, "exercise", [s.id, (await bal(s.rise, u)) / BigInt(1 + r(4)), u]);
      else await s.safer.write(u, "transfer", [users[r(3)], (await bal(s.safer, u)) / 3n]);
      done++;
    } catch (e) { if (!/ZeroAmount|SeriesFull|InsufficientBalance/.test(e.message)) throw e; continue; }
    if (op <= 2 && v0 && S0) { // splits and merges leave everyone else's slice no worse off, in both tokens
      const S1 = await s.safer.read("totalSupply"), v1 = await each();
      if (S1) for (const j of [0, 1]) assert.ok((v1[j] + 1n) * S0 >= v0[j] * S1, `slice shrank at step ${i}`);
    }
    await check();
  }
  await k.warp((await k.now()) + 60 * DAY + DAY / 2);
  for (const s of live) { const x = await prism.read("series", s.id); if (x.locked > 1n && (await prism.read("phase", s.id)) === 1) await prism.write(D, "buy", [s.id, x.locked / 2n, MAX, D]); }
  await k.warp((await k.now()) + DAY);
  for (const s of live) for (const u of users) {
    const x = await bal(s.safer, u), y = await bal(s.rise, u);
    if (x) await prism.write(u, "redeemSafer", [s.id, x, u]);
    if (y) await prism.write(u, "redeemRise", [s.id, y, u]);
  }
  for (const s of live) { const x = await prism.read("series", s.id); assert.deepEqual([x.locked, x.paid, x.surplus], [0n, 0n, 0n], "everything paid out"); }
  assert.ok(done > 60, `only ${done} moves ran`);
});
