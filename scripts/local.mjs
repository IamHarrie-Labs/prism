// A copy of Elysium on this machine, with Prism deployed and a few series and offers to click through.
// Development only: test accounts, no real funds, nothing is sent to the real chain.
import { writeFileSync } from "node:fs";
import { network } from "hardhat";
import { createPublicClient, createWalletClient, defineChain, erc20Abi, http, parseAbi, parseEther, maxUint256, stringToHex } from "viem";
import contracts from "../web/src/contracts.json" with { type: "json" };

const server = await network.createServer("fork", "127.0.0.1", 8545);
await server.listen();
const chain = defineChain({ id: 31337, name: "copy", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } } });
const transport = http("http://127.0.0.1:8545", { timeout: 120_000 });
const pub = createPublicClient({ chain, transport, pollingInterval: 50 });
const rpc = (method, params = []) => pub.request({ method, params });
const [, A, B, C] = await rpc("eth_accounts");
const go = async (from, address, abi, functionName, args, value) => {
  const { request, result } = await pub.simulateContract({ account: from, address, abi, functionName, args, value });
  await pub.waitForTransactionReceipt({ hash: await createWalletClient({ account: from, chain, transport }).writeContract(request) });
  return result;
};
const deploy = async (c, args = []) => (await pub.waitForTransactionReceipt({ hash: await createWalletClient({ account: A, chain, transport }).deployContract({ ...c, args }) })).contractAddress;
const api = async (p) => (await fetch(`https://api.montramarkets.xyz/api${p}`)).json();

const BEDROCK = "0x78688be7f30a2c57614ea3ac62ad48bcc8c69806", USDC = "0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65";
const key = "struct PoolKey { address currency0; address currency1; uint24 fee; int24 tickSpacing; address hooks; }";
const zapAbi = parseAbi([key, "struct Buy { address composite; uint256 shares; PoolKey[][] routes; uint256[] maxSpend; address to; uint256 deadline; }", "function zapIn(Buy b) payable returns (uint256[] spent)"]);
const [card, config] = await Promise.all([api(`/composites/${BEDROCK}`), api("/composites/config")]);
const recipe = [...card.recipe].sort((x, y) => x.position - y.position);
const zap = await pub.readContract({ address: "0xF1E2FA75422F889e565F3142bdbf60B28dce2aa7", abi: parseAbi(["function get(bytes32) view returns (address)"]), functionName: "get", args: [stringToHex("compositeZap", { size: 32 })] });
for (const u of [A, B]) await go(u, zap, zapAbi, "zapIn", [{ composite: BEDROCK, shares: parseEther("20"), routes: recipe.map((l) => (l.route?.hops ?? []).map(({ currency0, currency1, fee, tickSpacing, hooks }) => ({ currency0, currency1, fee, tickSpacing, hooks }))), maxSpend: recipe.map(() => maxUint256), to: u, deadline: maxUint256 }], parseEther("20"));
await rpc("hardhat_impersonateAccount", [config.poolManager]);
await rpc("hardhat_setBalance", [config.poolManager, "0x56bc75e2d63100000"]);
for (const u of [A, B, C]) await go(config.poolManager, USDC, erc20Abi, "transfer", [u, 1_000_000_000n]);

const prism = await deploy(contracts.Prism), desk = await deploy(contracts.PrismDesk, [prism]);
const P = (u, f, a) => go(u, prism, contracts.Prism.abi, f, a), D = (u, f, a) => go(u, desk, contracts.PrismDesk.abi, f, a);
const now = Number((await pub.getBlock()).timestamp), days = (n) => now + n * 86400;
await P(A, "create", [BEDROCK, USDC, 8_000_000n, days(37), 3]);
await P(A, "create", [BEDROCK, USDC, 12_000_000n, days(37), 3]);
await P(A, "create", [USDC, BEDROCK, parseEther("0.125"), days(37), 3]); // cover at $8
for (const u of [B]) for (const [t, s] of [[BEDROCK, prism], [USDC, prism], [USDC, desk]]) await go(u, t, erc20Abi, "approve", [s, maxUint256]);
for (const i of [0n, 1n]) await P(B, "split", [i, parseEther("5"), maxUint256, maxUint256, B, B]);
await P(B, "split", [2n, 80_000_000n, maxUint256, maxUint256, B, B]);
const s = await Promise.all([0n, 1n, 2n].map((i) => pub.readContract({ address: prism, abi: contracts.Prism.abi, functionName: "series", args: [i] })));
for (const t of [s[0].rise, s[0].safer, s[1].rise, s[2].rise]) await go(B, t, erc20Abi, "approve", [desk, maxUint256]);
await D(B, "post", [USDC, s[0].safer, 77_500_000n, parseEther("10")]);
await D(B, "post", [s[0].rise, USDC, parseEther("5"), 14_000_000n]);
await D(B, "post", [s[0].safer, USDC, parseEther("2"), 15_600_000n]);
await D(B, "post", [s[1].rise, USDC, parseEther("5"), 3_500_000n]);
await D(B, "post", [s[2].rise, USDC, 80_000_000n, 2_400_000n]);
writeFileSync("cache/local.json", JSON.stringify({ prism, desk }));
console.log("ready", { prism, desk });
