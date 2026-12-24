// Runs on a copy of Elysium mainnet: Montra's real factory, zap, BEDROCK and USDC. Nothing is sent to the chain.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAbi, parseEther, parseEventLogs, stringToHex, zeroAddress, erc20Abi, maxUint256 } from "viem";
import { boot, art, MAX, DAY } from "./kit.mjs";

const REGISTRY = "0xF1E2FA75422F889e565F3142bdbf60B28dce2aa7";
const BEDROCK = "0x78688be7f30a2c57614ea3ac62ad48bcc8c69806";
const USDC = "0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65";
const key = "struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }";
const zapAbi = parseAbi([key, "struct Buy { address composite; uint256 shares; PoolKey[][] routes; uint256[] maxSpend; address to; uint256 deadline; }", "function zapIn(Buy b) payable returns (uint256[] spent)"]);
const factoryAbi = parseAbi(["function create(string name, string symbol, address[] assets, uint256[] units, uint256 claimMask) returns (address)", "event CompositeCreated(address indexed composite, address indexed creator, uint256 index, address[] assets, uint256[] balances, uint256 claimMask, string name, string symbol)"]);
const compositeAbi = [...erc20Abi, ...parseAbi(["function redeem(uint256 shares, address to, uint256 skipMask, uint256[] minOut) returns (uint256[])", "function assets() view returns (address[])", "function previewRedeem(uint256) view returns (uint256[])"])];
const api = async (p) => (await fetch(`https://api.montramarkets.xyz/api${p}`)).json();

test("the whole loop on real Montra contracts", { timeout: 110_000 }, async () => {
  const k = await boot("fork"), [, A, B, C] = k.accounts;
  const reg = k.at(parseAbi(["function get(bytes32) view returns (address)"]), REGISTRY);
  const [factoryAddr, zapAddr] = await Promise.all(["compositeFactory", "compositeZap"].map((n) => reg.read("get", stringToHex(n, { size: 32 }))));
  const zap = k.at(zapAbi, zapAddr), factory = k.at(factoryAbi, factoryAddr);
  const bedrock = k.at(compositeAbi, BEDROCK), usdc = k.at(erc20Abi, USDC);

  // 1. HYPE into BEDROCK through Montra's own zap, along the routes its API publishes
  const card = await api(`/composites/${BEDROCK}`);
  const recipe = [...card.recipe].sort((x, y) => x.position - y.position);
  const routes = recipe.map((l) => (l.route?.hops ?? []).map(({ currency0, currency1, fee, tickSpacing, hooks }) => ({ currency0, currency1, fee, tickSpacing, hooks })));
  await zap.write(A, "zapIn", [{ composite: BEDROCK, shares: parseEther("5"), routes, maxSpend: recipe.map(() => maxUint256), to: A, deadline: maxUint256 }], parseEther("5"));
  assert.equal(await bedrock.read("balanceOf", A), parseEther("5"));

  // 2. dollars for the lender, from the pool manager's balance
  const pm = card.recipe.length && (await api("/composites/config")).poolManager;
  await k.provider.request({ method: "hardhat_impersonateAccount", params: [pm] });
  await k.provider.request({ method: "hardhat_setBalance", params: [pm, "0x56bc75e2d63100000"] });
  for (const u of [B, C]) await usdc.write(pm, "transfer", [u, 100_000_000n]);

  // 3. Prism on top
  const prism = await k.deploy("Prism"), desk = await k.deploy("PrismDesk", [prism.address]);
  for (const t of [bedrock, usdc]) for (const u of [A, B, C]) for (const s of [prism, desk]) await t.write(u, "approve", [s.address, MAX]);
  const expiry = (await k.now()) + 30 * DAY;
  const ids = [];
  for (const strike of [6_000_000n, 8_000_000n]) ids.push((await prism.write(A, "create", [BEDROCK, USDC, strike, expiry, 3])).result);
  const [s0, s1] = await Promise.all(ids.map((i) => prism.read("series", i)));

  // 4. borrow against a real basket: 2 BEDROCK for $15 now, $16 to take them back
  const { result: offer } = await desk.write(B, "post", [USDC, s1.safer, 15_000_000n, parseEther("2")]);
  await desk.write(A, "borrow", [ids[1], offer, parseEther("2"), MAX, 0n, 15_000_000n]);
  assert.equal(await usdc.read("balanceOf", A), 15_000_000n);

  // 5. FLOOR: a Montra composite made of two SAFER slices, from Montra's own factory
  for (const i of ids) await prism.write(A, "split", [i, parseEther("1"), MAX, MAX, A, A]);
  const legs = [s0.safer, s1.safer].sort((x, y) => (BigInt(x) < BigInt(y) ? -1 : 1));
  for (const l of legs) await k.at(art.SliceToken.abi, l).write(A, "approve", [factoryAddr, MAX]);
  const { receipt } = await factory.write(A, "create", ["Prism Floor", "FLOOR", legs, legs.map(() => parseEther("0.5")), 0n]);
  const [made] = parseEventLogs({ abi: factoryAbi, eventName: "CompositeCreated", logs: receipt.logs.filter((l) => l.address.toLowerCase() === factoryAddr.toLowerCase()) });
  const floor = k.at(compositeAbi, made.args.composite), shares = await floor.read("balanceOf", A);
  assert.ok(shares > 0n);

  // 6. the closing auction, then a bidder opens the real basket for its tokens
  await k.warp(expiry + 12 * 3600);
  for (const i of ids) await prism.write(C, "buy", [i, (await prism.read("series", i)).locked, MAX, C]);
  const bought = await bedrock.read("balanceOf", C);
  assert.equal(bought, parseEther("4"));
  await bedrock.write(C, "redeem", [bought, C, 0n, await bedrock.read("previewRedeem", bought)]);

  // 7. FLOOR opens into its slices, and the slices into dollars
  await floor.write(A, "redeem", [shares, A, 0n, await floor.read("previewRedeem", shares)]);
  const u0 = await usdc.read("balanceOf", A);
  for (const [n, s] of [[0, s0], [1, s1]]) await prism.write(A, "redeemSafer", [ids[n], await k.at(art.SliceToken.abi, s.safer).read("balanceOf", A), A]);
  const got = (await usdc.read("balanceOf", A)) - u0; // $14 less the 0.001 share Montra locks at creation
  assert.ok(got > 13_990_000n && got <= 14_000_000n, String(got));
  const b0 = await usdc.read("balanceOf", B);
  await prism.write(B, "redeemSafer", [ids[1], parseEther("2"), B]);
  assert.equal((await usdc.read("balanceOf", B)) - b0, 16_000_000n);
});
