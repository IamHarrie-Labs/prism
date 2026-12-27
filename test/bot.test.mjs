// The packed bot, reading live Elysium, with a stand-in for Telegram. Nothing is sent to anyone.
import { test, beforeEach } from "node:test"; import assert from "node:assert/strict";
Object.assign(process.env, { TELEGRAM_BOT_TOKEN: "1:test", TELEGRAM_CHANNEL: "@test", CRON_SECRET: "cron" });
const real = globalThis.fetch, clock = Date.now, sent = []; let broken = false;
globalThis.fetch = async (u, o) => { if (String(u.url ?? u).startsWith("https://api.telegram.org/")) { sent.push([String(u).split("/").pop(), JSON.parse(o.body)]); return Response.json({ ok: true, result: { username: "test_bot" } }); } if (broken) throw new Error("down"); return real(u, o); };
const bot = await import("../web/dist/api/telegram.mjs"), event = await import("../web/dist/api/event.mjs"), daily = await import("../web/dist/api/daily.mjs");
const OWNER = "0x759CdDb2e44bC0b6A2D45AC75153dC9F51020A9D", FIRST = "0x680885e4ebe34ed6998eed73b6e7f9394e49ab03b8e0c2c320203f981dc54f49";
await bot.GET(); const key = sent.find(([m]) => m === "setWebhook")[1].secret_token;
const say = async (text, { secret = key, type = "private" } = {}) => { sent.length = 0; const r = await bot.POST(new Request("https://x/api/telegram", { method: "POST", headers: { "x-telegram-bot-api-secret-token": secret }, body: JSON.stringify({ message: { chat: { id: 5, type }, text } }) })); return { status: r.status, text: sent.find(([m]) => m === "sendMessage")?.[1].text, all: sent.slice() }; };
const report = (hash) => event.POST(new Request("https://x/api/event", { method: "POST", body: JSON.stringify({ hash }) }));
beforeEach(() => { sent.length = 0; broken = false; Date.now = clock; });

test("answers", async () => {
  for (const [q, want] of [["/start", /welcome to <b>Prism<\/b>/], ["hello", /welcome to <b>Prism<\/b>/], ["/series", /BEDROCK at \$8\.00/], ["/series@prism_bot", /BEDROCK at \$8\.00/], [OWNER, /Safer [\d.]+\nUpside 0\.1\nEnds 30 Jan 2027, in \d+ days\nBuy back for 0\.8 USDC/], [`/wallet ${OWNER.toLowerCase()}`, /Upside 0\.1/], ["/wallet", /Never send a seed phrase/], ["/wallet nonsense", /Paste a wallet/], ["0x1111111111111111111111111111111111111111", /holds no slices/], ["/borrow", /lender/i], ["/borrow 0", /above zero/], ["/borrow abc", /Send an amount/], ["/borrow 1e9", /Send an amount/], ["/borrow 99999", /up to|waiting/], ["/toString", /welcome to <b>Prism<\/b>/]]) { const r = await say(q); assert.equal(r.status, 200); assert.match(r.text ?? "", want, q); }
});
test("a borrow quote matches the live offer", async () => { const r = await say("/borrow 0.1"); console.log(r.text); if (!/No lender|up to/.test(r.text)) assert.match(r.text, /Deposit <b>0\.1 BEDROCK<\/b>\nReceive <b>0\.775 USDC<\/b>\nBuy back for 0\.8 USDC by 30 Jan 2027/);
  // the example it suggests has to work
  const hint = (await say("/borrow")).text.match(/\/borrow [\d.]+/)?.[0]; console.log(hint); if (hint) assert.match((await say(hint)).text, /^Deposit/); });
test("strangers and groups", async () => { const r = await say("/start", { secret: "wrong" }); assert.equal(r.status, 401); assert.equal(r.all.length, 0); assert.equal((await say("chatting", { type: "group" })).all.length, 0); assert.match((await say("/series", { type: "group" })).text, /BEDROCK/); });
test("says so when Elysium is down", async () => { broken = true; assert.match((await say("/series")).text, /didn't answer/); });
test("a fresh transaction is announced once, an old or bad one never", async () => {
  assert.equal((await report("0x12")).status, 400); await report(FIRST); assert.equal(sent.length, 0);
  const again = await import("../web/dist/api/event.mjs?fresh"), rpc = (method, params) => real("https://rpc.elysium.kinetiq.xyz", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) }).then((r) => r.json()).then((j) => j.result);
  const { timestamp } = await rpc("eth_getBlockByNumber", [(await rpc("eth_getTransactionReceipt", [FIRST])).blockNumber, false]); Date.now = () => Number(timestamp) * 1000 + 5000;
  const send = () => again.POST(new Request("https://x", { method: "POST", body: JSON.stringify({ hash: FIRST }) })); assert.equal((await send()).status, 204); await send();
  assert.equal(sent.length, 1); console.log(sent[0][1].text); assert.match(sent[0][1].text, /<b>0\.1 BEDROCK<\/b> was split\nBEDROCK at \$8\.00, ends 30 Jan 2027/);
});
test("every kind of alert reads properly", () => {
  const W = 10n ** 18n, s = { id: 0, unit: W, asset: "0xa", cash: "0xc", safer: "0x5", rise: "0x6", A: { symbol: "BEDROCK", decimals: 18 }, C: { symbol: "USDC", decimals: 6 } }, offers = new Map([[1, { sell: "0xc", buy: "0x5" }], [2, { sell: "0x6", buy: "0xc" }], [3, { sell: "0xdead", buy: "0xbeef" }]]), w = (n, a) => (event.words(n, a, { series: [s], offers }) || [])[1];
  assert.equal(w("Borrowed", { seriesId: 0n, safer: W / 2n, received: 3875000n }), "Someone borrowed <b>3.875 USDC</b>");
  assert.equal(w("Exercised", { id: 0n, amount: W }), "<b>1 BEDROCK</b> was bought back"); assert.equal(w("Merged", { id: 0n, assetOut: W }), "<b>1 BEDROCK</b> was rejoined");
  assert.equal(w("AuctionBuy", { id: 0n, amount: W, cashIn: 12000000n }), "<b>1 BEDROCK</b> sold in the closing auction for 12 USDC");
  assert.equal(w("Offered", { sell: "0xc", buy: "0x5", sellAmount: 3875000n, buyAmount: W / 2n }), "New offer to buy safer at <b>$7.75</b> each"); assert.equal(w("Offered", { sell: "0x6", buy: "0xc", sellAmount: W, buyAmount: 2500000n }), "New offer to sell upside at <b>$2.5</b> each");
  assert.equal(w("Filled", { offerId: 1n, sold: 3875000n, bought: W / 2n }), "<b>0.5 safer</b> changed hands"); assert.equal(w("Filled", { offerId: 2n, sold: W, bought: 1n }), "<b>1 upside</b> changed hands");
  assert.ok(!w("Filled", { offerId: 3n, sold: W, bought: W })); assert.ok(!w("Split", { id: 9n, assetIn: W })); assert.ok(!w("Split", { id: 0n, assetIn: 5n })); assert.ok(!w("Offered", { sell: "0xdead", buy: "0xc", sellAmount: W, buyAmount: W }));
});
test("daily reminders", async () => {
  const s = (phase, left, locked = 10n ** 17n) => ({ expiry: 1e9, unit: 10n ** 18n, locked, phase }), at = (d) => 1e9 - d * 86400 + 1200;
  assert.match(daily.due(s("open"), at(7)), /7 days/); assert.match(daily.due(s("open"), at(3)), /3 days/); assert.match(daily.due(s("open"), at(1)), /One day/); for (const d of [10, 6, 2]) assert.equal(daily.due(s("open"), at(d)), null);
  assert.match(daily.due(s("auction"), 1e9 + 1200), /auction has started/); assert.equal(daily.due(s("settled"), 1e9 + 9e5), null); assert.equal(daily.due(s("open", 0, 1n), at(3)), null);
  assert.equal((await daily.GET(new Request("https://x"))).status, 401); assert.equal(sent.length, 0); const r = await daily.GET(new Request("https://x", { headers: { authorization: "Bearer cron" } })); assert.equal(r.status, 200); console.log(await r.json());
});
