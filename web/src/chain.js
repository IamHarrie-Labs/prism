import { createPublicClient, createWalletClient, custom, defineChain, erc20Abi, fallback, formatUnits, http, parseAbi, parseEventLogs, parseUnits, stringToHex, BaseError, ContractFunctionRevertedError, UserRejectedRequestError } from "viem";
import contracts from "./contracts.json";
import shipped from "./deployment.json";

// Local mode is for development only: it talks to a copy of the chain on this machine, with unlocked test accounts.
export const LOCAL = import.meta.env.DEV && import.meta.env.VITE_LOCAL === "1";
export const chain = defineChain({
  id: LOCAL ? 31337 : 99901,
  name: LOCAL ? "Elysium (local copy)" : "Elysium",
  nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 },
  rpcUrls: { default: { http: LOCAL ? [`${location.origin}/rpc`] : ["https://rpc.elysium.kinetiq.xyz", "https://rpc.montramarkets.xyz"] } },
  blockExplorers: { default: { name: "Elysium explorer", url: "https://elysium.kinetiq.xyz" } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
});
// Two nodes, so the site keeps working when one is down.
export const pub = createPublicClient({ chain, transport: fallback(chain.rpcUrls.default.http.map((u) => http(u, { retryCount: 1, timeout: 8000 })), { retryCount: 1 }), batch: { multicall: true }, pollingInterval: 1000 });
export const explorer = (kind, x) => `${chain.blockExplorers.default.url}/${kind}/${x}`;

export const BEDROCK = "0x78688be7f30a2c57614ea3ac62ad48bcc8c69806";
export const USDC = "0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65";
const REGISTRY = "0xF1E2FA75422F889e565F3142bdbf60B28dce2aa7";
export const PRISM = contracts.Prism;
export const DESK = contracts.PrismDesk;
const factoryAbi = parseAbi([
  "function create(string name, string symbol, address[] assets, uint256[] units, uint256 claimMask) returns (address)",
  "event CompositeCreated(address indexed composite, address indexed creator, uint256 index, address[] assets, uint256[] balances, uint256 claimMask, string name, string symbol)",
]);
const tokenErrors = parseAbi(["error ERC20InsufficientBalance(address,uint256,uint256)", "error ERC20InsufficientAllowance(address,uint256,uint256)"]);

const isAddress = (x) => /^0x[0-9a-fA-F]{40}$/.test(x ?? "");
export async function findDeployment() {
  if (LOCAL) return JSON.parse(import.meta.env.VITE_LOCAL_DEPLOYMENT);
  if (isAddress(shipped.prism) && isAddress(shipped.desk)) return shipped;
  try { const d = JSON.parse(localStorage.getItem(`prism:${chain.id}`)); if (isAddress(d?.prism) && isAddress(d?.desk)) return d; } catch { /* nothing saved */ }
  return null;
}
export const saveDeployment = (d) => localStorage.setItem(`prism:${chain.id}`, JSON.stringify(d));

// ---------------------------------------------------------------- wallet

// Wallets introduce themselves (EIP-6963), so someone with two installed can choose. window.ethereum is the fallback.
const localWallet = { id: "local", name: "Test wallet", provider: { request: (r) => fetch("/rpc", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...r, method: r.method === "eth_requestAccounts" ? "eth_accounts" : r.method }) }).then((x) => x.json()).then((j) => { if (j.error) throw Object.assign(new Error(j.error.message), j.error); return /^eth_(requestA|a)ccounts$/.test(r.method) ? [j.result[Number(sessionStorage.getItem("local-user") ?? 1)]] : j.result; }) } };
const found = new Map(), heard = new WeakSet(), KEY = "prism:wallet";
if (!LOCAL) {
  addEventListener("eip6963:announceProvider", (e) => { const { info, provider } = e.detail ?? {}; if (!info?.rdns || !provider) return; found.set(info.rdns, { id: info.rdns, name: info.name, icon: info.icon, provider }); dispatchEvent(new Event("prism-wallets")); });
  dispatchEvent(new Event("eip6963:requestProvider"));
}
export const wallets = () => (LOCAL ? [localWallet] : found.size ? [...found.values()] : window.ethereum ? [{ id: "injected", name: "Browser wallet", provider: window.ethereum }] : []);
const memory = { get: () => { try { return localStorage.getItem(KEY); } catch { return null; } }, set: (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* storage is off */ } } };

let current = null, tell = () => {};
export const onWalletChange = (f) => { tell = f; };
function use(w) {
  current = w;
  if (!w.provider.on || heard.has(w.provider)) return;
  heard.add(w.provider);
  w.provider.on("accountsChanged", (a) => { if (current?.provider !== w.provider) return; if (!a[0]) { current = null; memory.set(null); } tell(a[0] ?? null); });
  w.provider.on("chainChanged", () => dispatchEvent(new Event("prism-network")));
}
async function toElysium(wallet) {
  if (LOCAL || (await wallet.getChainId()) === chain.id) return;
  try { await wallet.switchChain({ id: chain.id }); } catch (e) {
    if (e instanceof BaseError && e.walk((x) => x instanceof UserRejectedRequestError)) throw e;
    await wallet.addChain({ chain }); await wallet.switchChain({ id: chain.id });
  }
}
const client = (account) => createWalletClient({ account, chain, transport: custom(current.provider) });
export const walletName = () => current?.name ?? "Wallet";
export const chainOk = async () => LOCAL || !current || Number(await current.provider.request({ method: "eth_chainId" })) === chain.id;
export const switchNetwork = () => toElysium(client());
export async function connect(id) {
  const w = wallets().find((x) => x.id === id);
  if (!w) throw new Error("That wallet isn't available any more. Reload the page and try again.");
  const [account] = await w.provider.request({ method: "eth_requestAccounts" });
  if (!account) throw new Error("The wallet didn't share an account.");
  use(w); memory.set(w.id);
  try { await toElysium(client(account)); } catch { /* connected all the same: the wallet panel offers the switch again */ }
  return account;
}
// Picks up the wallet chosen last time, without asking for anything.
export async function restore() {
  const id = memory.get(); if (!id) return null;
  for (let i = 0; i < 10 && !wallets().some((w) => w.id === id); i++) await new Promise((r) => setTimeout(r, 100));
  const w = wallets().find((x) => x.id === id); if (!w) return null;
  const [account] = await w.provider.request({ method: "eth_accounts" }); if (!account) return null;
  use(w); return account;
}
export async function disconnect() {
  const w = current; current = null; memory.set(null);
  if (w && !LOCAL) await Promise.race([w.provider.request({ method: "wallet_revokePermissions", params: [{ eth_accounts: {} }] }).catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); // not every wallet knows this one
}
async function signer(account) {
  if (!current) throw new Error("Your wallet disconnected. Connect it again.");
  const wallet = client(account); await toElysium(wallet); return wallet;
}

// ------------------------------------------------------------------ reads

const tokenCache = new Map();
export async function token(address) {
  const key = address.toLowerCase();
  if (!tokenCache.has(key)) {
    const p = Promise.all(["symbol", "decimals"].map((functionName) => pub.readContract({ address, abi: erc20Abi, functionName }))).then(([symbol, decimals]) => ({ address, symbol, decimals }));
    p.catch(() => tokenCache.delete(key));
    tokenCache.set(key, p);
  }
  return tokenCache.get(key);
}
const read = (c, address, functionName, ...args) => pub.readContract({ address, abi: c.abi, functionName, args });
const supplyOf = (address) => pub.readContract({ address, abi: erc20Abi, functionName: "totalSupply" });
export const balanceOf = (address, who) => pub.readContract({ address, abi: erc20Abi, functionName: "balanceOf", args: [who] });
export const PHASES = ["open", "auction", "settled"];

export async function loadAll(d, account) {
  const [n, m, block] = await Promise.all([read(PRISM, d.prism, "count"), read(DESK, d.desk, "count"), pub.getBlock()]);
  const ids = (k) => Array.from({ length: Number(k) }, (_, i) => BigInt(i));
  const [series, offers] = await Promise.all([
    Promise.all(ids(n).map(async (id) => {
      const [s, phase] = await Promise.all([read(PRISM, d.prism, "series", id), read(PRISM, d.prism, "phase", id)]);
      const [asset, cash, saferSupply, riseSupply, mineSafer, mineRise] = await Promise.all([token(s.asset), token(s.cash), supplyOf(s.safer), supplyOf(s.rise), account ? balanceOf(s.safer, account) : 0n, account ? balanceOf(s.rise, account) : 0n]);
      return { id: Number(id), ...s, assetToken: asset, cashToken: cash, phase: PHASES[phase], saferSupply, riseSupply, mineSafer, mineRise, expiry: Number(s.expiry), insurance: s.asset.toLowerCase() === USDC };
    })),
    Promise.all(ids(m).map(async (id) => ({ id: Number(id), ...(await read(DESK, d.desk, "offer", id)) }))),
  ]);
  return { series, offers: offers.filter((o) => o.left > 0n), time: Number(block.timestamp), block: block.number };
}
export const preview = (d, functionName, ...args) => read(PRISM, d.prism, functionName, ...args);

export async function proof(d, data) {
  const owed = new Map(), add = (t, v) => owed.set(t.toLowerCase(), (owed.get(t.toLowerCase()) ?? 0n) + v);
  add(BEDROCK, 0n); add(USDC, 0n);
  for (const s of data.series) { add(s.asset, s.locked); add(s.cash, s.paid + s.surplus); }
  return Promise.all([...owed].map(async ([t, v]) => ({ token: await token(t), owed: v, held: await balanceOf(t, d.prism) })));
}

// ----------------------------------------------------------------- writes

async function send(account, call, say) {
  const wallet = await signer(account);
  say("Checking the transaction");
  const { request, result } = await pub.simulateContract({ account, ...call });
  say("Confirm in your wallet");
  const hash = await wallet.writeContract(request);
  say("Waiting for Elysium");
  const receipt = await pub.waitForTransactionReceipt({ hash });
  if (receipt.status !== "success") throw new Error("The transaction failed on chain. Nothing was exchanged; only gas was spent.");
  if (!LOCAL && receipt.logs.some((l) => [shipped.prism, shipped.desk].some((a) => a.toLowerCase() === l.address.toLowerCase()))) fetch("/api/event", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ hash }), keepalive: true }).catch(() => {}); // lets the Telegram channel hear about it
  return { hash, receipt, result };
}
async function allow(account, tokenAddress, spender, amount, say) {
  if (amount === 0n) return;
  const allowance = () => pub.readContract({ address: tokenAddress, abi: erc20Abi, functionName: "allowance", args: [account, spender] });
  if ((await allowance()) >= amount) return;
  const t = await token(tokenAddress);
  await send(account, { address: tokenAddress, abi: erc20Abi, functionName: "approve", args: [spender, amount] }, (m) => say(m === "Confirm in your wallet" ? `Approve ${fmt(amount, t.decimals)} ${t.symbol} in your wallet` : m));
  // a node can answer from just before the approval landed, so wait until it is visible before the next step
  for (let i = 0; i < 12; i++) { if ((await allowance()) >= amount) return; await new Promise((r) => setTimeout(r, 500)); }
  throw new Error(`Your wallet approved less than ${fmt(amount, t.decimals)} ${t.symbol}. Try again and keep the suggested amount.`);
}
const errs = (c) => [...c.abi, ...tokenErrors.filter((e) => !c.abi.some((x) => x.type === "error" && x.name === e.name))];
export const prismCall = async (d, account, say, functionName, args, approvals = []) => {
  for (const [t, amount] of approvals) await allow(account, t, d.prism, amount, say);
  return send(account, { address: d.prism, abi: errs(PRISM), functionName, args }, say);
};
export const deskCall = async (d, account, say, functionName, args, approvals = []) => {
  for (const [t, amount] of approvals) await allow(account, t, d.desk, amount, say);
  return send(account, { address: d.desk, abi: errs(DESK), functionName, args }, say);
};
export async function makeBasket(account, name, symbol, legs, say) {
  const factory = await pub.readContract({ address: REGISTRY, abi: parseAbi(["function get(bytes32) view returns (address)"]), functionName: "get", args: [stringToHex("compositeFactory", { size: 32 })] });
  const sorted = [...legs].sort((a, b) => (BigInt(a.address) < BigInt(b.address) ? -1 : 1));
  for (const l of sorted) await allow(account, l.address, factory, l.units, say);
  const r = await send(account, { address: factory, abi: factoryAbi, functionName: "create", args: [name, symbol, sorted.map((l) => l.address), sorted.map((l) => l.units), 0n] }, say);
  const [made] = parseEventLogs({ abi: factoryAbi, eventName: "CompositeCreated", logs: r.receipt.logs.filter((l) => l.address.toLowerCase() === factory.toLowerCase()) });
  return { ...r, address: made?.args.composite };
}
export async function deployAll(account, say) {
  const wallet = await signer(account), out = {};
  for (const [key, c, args] of [["prism", PRISM, () => []], ["desk", DESK, () => [out.prism]]]) {
    say(`Confirm the ${key === "prism" ? "engine" : "desk"} in your wallet (${key === "prism" ? 1 : 2} of 2)`);
    const hash = await wallet.deployContract({ abi: c.abi, bytecode: c.bytecode, args: args() });
    say("Waiting for Elysium");
    const r = await pub.waitForTransactionReceipt({ hash });
    if (r.status !== "success") throw new Error("The deployment failed on chain.");
    out[key] = r.contractAddress;
  }
  saveDeployment(out);
  return out;
}

const PLAIN = {
  WrongPhase: "This series has moved to its next stage. Refresh to see what you can do now.",
  TooMuch: "The price moved past your limit. Nothing was spent. Check the new amount and try again.",
  TooLittle: "This would pay less than you were shown. Nothing was spent.",
  SeriesFull: "Everything in this series was bought back, so it takes no new splits. Open a new one.",
  ERC20InsufficientBalance: "You don't hold enough of the token this needs.",
  ERC20InsufficientAllowance: "The approval was too low. Try again and approve the full amount.",
  BadSeries: "These terms aren't allowed. Check the token, price and date.",
  ZeroAmount: "Enter an amount above zero.",
  NotMaker: "Only the person who posted this offer can cancel it.",
};
export function explain(e) {
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError || x.code === 4001)) return "You cancelled in your wallet. Nothing was sent.";
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    const name = r?.data?.errorName;
    if (PLAIN[name]) return PLAIN[name];
    if (/insufficient funds/i.test(e.message)) return "Not enough HYPE for the network fee.";
    if (/balance/i.test(r?.reason ?? "")) return PLAIN.ERC20InsufficientBalance;
    return `The transaction can't go through: ${name ?? r?.reason ?? e.shortMessage}`;
  }
  return e?.message ?? "Something went wrong.";
}

// ---------------------------------------------------------------- numbers

export function fmt(v, decimals, max = 4) {
  const n = Number(formatUnits(v, decimals));
  if (n === 0) return "0";
  if (Math.abs(n) < 10 ** -max) return `<${(10 ** -max).toFixed(max)}`;
  return n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 2 : max });
}
export const exact = formatUnits;
export function parse(text, decimals) {
  const t = String(text).trim().replace(/,/g, "");
  if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) return null;
  if ((t.split(".")[1] ?? "").length > decimals) return null;
  return parseUnits(t, decimals);
}
export const day = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

export async function bedrockPrice() {
  const r = await fetch(`https://api.montramarkets.xyz/api/composites/${BEDROCK}`);
  if (!r.ok) throw new Error(`Montra's API answered ${r.status}`);
  const j = await r.json();
  return { usd: j.value?.usd ?? null, change: j.value?.change24hPct ?? null, days: (j.spark ?? []).filter((x) => x != null), legs: j.legs.map((l) => ({ symbol: l.symbol, weight: l.weightBps / 100 })) };
}
