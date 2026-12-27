import { createPublicClient, defineChain, erc20Abi, fallback, formatUnits, http } from "viem";
import contracts from "../web/src/contracts.json";
import deployment from "../web/src/deployment.json";

// Read only. The bot has no key, so it cannot move anything.
export const SITE = "https://prismslices.xyz", EXPLORER = "https://elysium.kinetiq.xyz";
export const PRISM = deployment.prism, DESK = deployment.desk, prismAbi = contracts.Prism.abi, deskAbi = contracts.PrismDesk.abi;
const NODES = ["https://rpc.elysium.kinetiq.xyz", "https://rpc.montramarkets.xyz"];
const chain = defineChain({ id: 99901, name: "Elysium", nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: NODES } }, contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } } });
export const pub = createPublicClient({ chain, transport: fallback(NODES.map((u) => http(u, { retryCount: 1, timeout: 6000 })), { retryCount: 1 }), batch: { multicall: true } });

// Anyone can open a series on any token, and a token can call itself anything. The bot only speaks about these two.
const KNOWN = { "0x78688be7f30a2c57614ea3ac62ad48bcc8c69806": { symbol: "BEDROCK", decimals: 18 }, "0xb47c4c8f73f009cc0c0d3f92b388d13e293f0b65": { symbol: "USDC", decimals: 6 } };
export const eq = (a, b) => a.toLowerCase() === b.toLowerCase(), up = (a, b, c) => (a * b + c - 1n) / c;
export const fmt = (v, d, max = 4) => { const n = Number(formatUnits(v, d)); return n && n < 10 ** -max ? `under ${(10 ** -max).toFixed(max)}` : n.toLocaleString("en-US", { maximumFractionDigits: max }); };
export const day = (t) => new Date(t * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const read = (address, abi, functionName, ...args) => pub.readContract({ address, abi, functionName, args });
export async function load() {
  const [n, m, block] = await Promise.all([read(PRISM, prismAbi, "count"), read(DESK, deskAbi, "count"), pub.getBlock()]), time = Number(block.timestamp);
  const [series, offers] = await Promise.all([
    Promise.all(Array.from({ length: Number(n) }, async (_, i) => { const s = await read(PRISM, prismAbi, "series", BigInt(i)), supply = await read(s.safer, erc20Abi, "totalSupply"); return named({ id: i, supply, ...s }, time); })),
    Promise.all(Array.from({ length: Number(m) }, async (_, i) => ({ id: i, ...(await read(DESK, deskAbi, "offer", BigInt(i))) }))),
  ]);
  return { series: series.filter(Boolean), offers: offers.filter((o) => o.left > 0n), time };
}
function named(s, time) {
  const A = KNOWN[s.asset.toLowerCase()], C = KNOWN[s.cash.toLowerCase()];
  if (!A || !C) return null;
  const expiry = Number(s.expiry), cover = A.symbol === "USDC", per = Number(s.strike) / 10 ** C.decimals;
  return { ...s, A, C, expiry, cover, phase: time < expiry ? "open" : s.locked > 0n && time < expiry + 86400 ? "auction" : "settled", title: `${cover ? "USDC cover" : A.symbol} at $${(cover ? 1 / per : per).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`, date: day(expiry) };
}
export const held = async (series, who) => Promise.all(series.map(async (s) => { const [safer, rise] = await Promise.all([s.safer, s.rise].map((t) => read(t, erc20Abi, "balanceOf", who))); return { s, safer, rise }; }));

// The best open offer that would lend against `n` baskets of an open series.
export const lenders = ({ series, offers }) => series.filter((s) => s.phase === "open" && !s.cover && s.C.symbol === "USDC" && (s.locked > 0n || s.supply === 0n)).flatMap((s) => offers.filter((o) => eq(o.buy, s.safer) && eq(o.sell, s.cash)).map((o) => ({ s, o, each: (s.unit * o.sellAmount) / o.buyAmount, most: (o.left * o.buyAmount) / o.sellAmount }))).sort((a, b) => (a.each > b.each ? -1 : 1));

// ---------------------------------------------------------------- Telegram

export async function telegram(method, body) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }), j = await r.json();
  if (!j.ok) throw new Error(`Telegram refused ${method}: ${j.description}`); // never prints the address, which holds the token
  return j.result;
}
export const post = (chat_id, text, rows) => telegram("sendMessage", { chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true }, ...(rows && { reply_markup: { inline_keyboard: rows } }) });
export const link = (text, url) => ({ text, url }), ask = (text, data) => ({ text, callback_data: data });
const stamp = (t) => new Date(t * 1000).toISOString().replace(/[-:]|\.\d{3}/g, "");
export const calendar = (s) => `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: `Prism: last day for ${s.title}`, dates: `${stamp(s.expiry - 86400)}/${stamp(s.expiry)}`, details: `Buy back or rejoin before this ends. ${SITE}/series/${s.id}` })}`;
export const tag = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
