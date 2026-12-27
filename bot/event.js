import { parseEventLogs } from "viem";
import { DESK, EXPLORER, PRISM, SITE, deskAbi, eq, fmt, link, load, post, prismAbi, pub } from "./prism.js";

// The site reports a finished transaction by its hash. Everything posted is read back from Elysium, never from the caller.
const done = new Set(), ORDER = ["Borrowed", "Exercised", "AuctionBuy", "Merged", "Split", "Filled", "Offered", "SeriesCreated"];
export function words(name, a, { series, offers }) {
  const by = (id) => series.find((s) => s.id === Number(id)), slice = (t) => series.find((s) => eq(s.safer, t) || eq(s.rise, t)), side = (s, t) => (eq(s.safer, t) ? "safer" : s.cover ? "cover" : "upside");
  const s = a.id != null ? by(a.id) : a.seriesId != null ? by(a.seriesId) : a.sell ? slice(a.sell) ?? slice(a.buy) : null;
  if (name !== "Filled" && !s) return null;
  const big = (v, x = s) => v >= x.unit / 100n, A = s?.A, C = s?.C; // slivers are not news
  switch (name) {
    case "Borrowed": return big(a.safer) && [s, `Someone borrowed <b>${fmt(a.received, C.decimals)} ${C.symbol}</b>`];
    case "Exercised": return big(a.amount) && [s, `<b>${fmt(a.amount, A.decimals)} ${A.symbol}</b> was bought back`];
    case "AuctionBuy": return big(a.amount) && [s, `<b>${fmt(a.amount, A.decimals)} ${A.symbol}</b> sold in the closing auction for ${fmt(a.cashIn, C.decimals)} ${C.symbol}`];
    case "Merged": return big(a.assetOut) && [s, `<b>${fmt(a.assetOut, A.decimals)} ${A.symbol}</b> was rejoined`];
    case "Split": return big(a.assetIn) && [s, `<b>${fmt(a.assetIn, A.decimals)} ${A.symbol}</b> was split`];
    case "SeriesCreated": return [s, "New series"];
    case "Offered": { const selling = Boolean(slice(a.sell)), t = selling ? a.sell : a.buy, n = selling ? a.sellAmount : a.buyAmount, usd = selling ? a.buyAmount : a.sellAmount; return eq(selling ? a.buy : a.sell, s.cover ? s.asset : s.cash) && big(n) && [s, `New offer to ${selling ? "sell" : "buy"} ${side(s, t)} at <b>$${fmt((usd * s.unit) / n, 6)}</b> each`]; }
    case "Filled": { const o = offers.get(Number(a.offerId)), x = o && (slice(o.sell) ?? slice(o.buy)); if (!x) return null; const selling = Boolean(slice(o.sell)), n = selling ? a.sold : a.bought; return big(n, x) && [x, `<b>${fmt(n, x.A.decimals)} ${side(x, selling ? o.sell : o.buy)}</b> changed hands`]; }
  }
}
export async function POST(request) {
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHANNEL) return new Response(null, { status: 204 });
  const { hash } = await request.json().catch(() => ({}));
  if (!/^0x[0-9a-f]{64}$/i.test(hash ?? "")) return new Response("Bad hash", { status: 400 });
  const key = hash.toLowerCase();
  if (done.has(key)) return new Response(null, { status: 204 });
  done.add(key); if (done.size > 500) done.delete(done.values().next().value);
  try {
    const r = await pub.waitForTransactionReceipt({ hash, timeout: 8000, pollingInterval: 1000 }), block = await pub.getBlock({ blockNumber: r.blockNumber });
    if (r.status !== "success" || Date.now() / 1000 - Number(block.timestamp) > 600) return new Response(null, { status: 204 });
    const logs = [[PRISM, prismAbi], [DESK, deskAbi]].flatMap(([to, abi]) => parseEventLogs({ abi, logs: r.logs.filter((l) => eq(l.address, to)) })).sort((a, b) => ORDER.indexOf(a.eventName) - ORDER.indexOf(b.eventName)).filter((l) => ORDER.includes(l.eventName));
    if (!logs.length) return new Response(null, { status: 204 });
    const { eventName, args } = logs[0], data = await load(), offers = new Map();
    if (eventName === "Filled") offers.set(Number(args.offerId), await pub.readContract({ address: DESK, abi: deskAbi, functionName: "offer", args: [args.offerId] }));
    const said = words(eventName, args, { series: data.series, offers });
    if (said) await post(process.env.TELEGRAM_CHANNEL, `${said[1]}\n${said[0].title}, ends ${said[0].date}`, [[link("Receipt", `${EXPLORER}/tx/${hash}`), link("Open Prism", `${SITE}/series/${said[0].id}`)]]);
  } catch (e) { done.delete(key); console.error(e.shortMessage ?? e.message); return new Response(null, { status: 502 }); }
  return new Response(null, { status: 204 });
}
