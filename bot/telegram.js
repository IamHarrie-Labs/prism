import { isAddress, parseUnits } from "viem";
import { SITE, ask, calendar, fmt, held, lenders, link, load, post, tag, telegram, up } from "./prism.js";

const MENU = [[ask("Borrow", "borrow"), ask("Series", "series"), ask("My slices", "wallet")], [link("Try Prism", `${SITE}/try`)]];
const secret = () => tag(`prism webhook ${process.env.TELEGRAM_BOT_TOKEN}`);

const answers = {
  start: async () => [`Hi, welcome to <b>Prism</b>.\n\nIf you own a Montra basket like BEDROCK, you can get USDC for it today and buy it back any time before the end date, at a price you know from the start.\n\nAnd if you change your mind, that's fine. You keep the USDC, you owe nothing, and nobody can liquidate you. Tap <b>Borrow</b> below to see what you'd get today.`, MENU],
  series: async () => {
    const { series } = await load(), open = series.filter((s) => s.phase !== "settled");
    return open.length ? [open.slice(0, 10).map((s) => `<b>${s.title}</b>\n${s.phase === "open" ? `Ends ${s.date}` : "Closing auction is on"}\n${fmt(s.locked, s.A.decimals)} ${s.A.symbol} locked`).join("\n\n"), [...open.slice(0, 5).map((s) => [link(s.title, `${SITE}/series/${s.id}`)])]] : ["No series is open.", MENU];
  },
  borrow: async (arg) => {
    const list = lenders(await load());
    if (!list.length) return ["No lender is waiting right now.", [[link("Open Prism", `${SITE}/app`)]]];
    if (arg && !/^\d{0,12}(\.\d{1,18})?$/.test(arg)) return ["Send an amount, such as <code>/borrow 0.5</code>"];
    const n = parseUnits(arg || "1", 18), fit = list.find((x) => n <= x.most), { s, o, each } = fit ?? list[0];
    const top = list.reduce((m, x) => (x.most > m ? x.most : m), 0n), eg = [5n, 1n].map((k) => k * 10n ** 17n).find((k) => k <= top); // an example the open offers can really fill
    if (arg && (n === 0n || !fit)) return [n ? `Lenders can take up to <b>${fmt(top, 18)} ${s.A.symbol}</b> right now. Try a smaller amount.` : "Send an amount above zero."];
    if (!arg) return [`A lender pays <b>${fmt(each, 6)} USDC</b> for each ${s.A.symbol}.\nBuy back for ${fmt(s.strike, 6)} USDC by ${s.date}.\nNo liquidation.${eg ? `\n\nFor an exact amount, send <code>/borrow ${fmt(eg, 18)}</code>` : ""}`, [[link("Borrow", `${SITE}/series/${s.id}`), link("Try it first", `${SITE}/try`)]]];
    const asset = s.supply ? up(n, s.locked, s.supply) : n, cash = s.supply ? up(n, s.paid, s.supply) : 0n;
    return [`Deposit <b>${fmt(asset, 18)} ${s.A.symbol}</b>${cash ? ` and ${fmt(cash, 6)} USDC` : ""}\nReceive <b>${fmt((n * o.sellAmount) / o.buyAmount, 6)} USDC</b>\nBuy back for ${fmt(up(asset, s.strike, s.unit), 6)} USDC by ${s.date}`, [[link("Borrow", `${SITE}/series/${s.id}`)]]];
  },
  wallet: async (arg) => {
    if (!isAddress(arg ?? "", { strict: false })) return ["Paste a wallet address, starting with 0x. Never send a seed phrase or private key."];
    const { series } = await load(), mine = (await held(series, arg)).filter((x) => x.safer + x.rise > x.s.unit / 1000000n);
    if (!mine.length) return ["That wallet holds no slices.", [[link("Try Prism", `${SITE}/try`)]]];
    const now = Date.now() / 1000;
    return [mine.slice(0, 8).map(({ s, safer, rise }) => [`<b>${s.title}</b>`, safer > 0n && `Safer ${fmt(safer, s.A.decimals)}`, rise > 0n && `${s.cover ? "Cover" : "Upside"} ${fmt(rise, s.A.decimals)}`, s.phase === "open" ? `Ends ${s.date}, in ${Math.ceil((s.expiry - now) / 86400)} days` : s.phase === "auction" ? "Closing auction is on" : "Settled, ready to collect", s.phase === "open" && rise > 0n && `Buy back for ${fmt(up(rise, s.strike, s.unit), s.C.decimals)} ${s.C.symbol}`].filter(Boolean).join("\n")).join("\n\n"),
      [...mine.filter(({ s }) => s.phase === "open").slice(0, 3).map(({ s }) => [link(`Remind me: ${s.date}`, calendar(s))]), [link("Open Prism", `${SITE}/app`)]]];
  },
};

export async function POST(request) {
  if (!process.env.TELEGRAM_BOT_TOKEN || request.headers.get("x-telegram-bot-api-secret-token") !== (await secret())) return new Response("no", { status: 401 });
  const u = await request.json().catch(() => ({})), press = u.callback_query, m = press?.message ?? u.message, chat = m?.chat?.id;
  if (!chat) return new Response("ok");
  if (press) await telegram("answerCallbackQuery", { callback_query_id: press.id }).catch(() => {});
  const text = (press ? `/${press.data}` : u.message.text ?? "").trim(), [, name, arg] = text.match(/^\/(\w+)(?:@\w+)?(?:\s+(\S+))?/) ?? [], address = text.match(/^0x[0-9a-fA-F]{40}$/)?.[0];
  if (!name && !address && m.chat.type !== "private") return new Response("ok"); // in a group, only answer when asked
  let reply;
  try { reply = await (address ? answers.wallet(address) : Object.hasOwn(answers, name ?? "") ? answers[name](arg) : answers.start()); } catch (e) { console.error(e.shortMessage ?? e.message); reply = ["Elysium didn't answer. Try again in a minute."]; }
  try { await post(chat, ...reply); } catch (e) { console.error(e.message); }
  return new Response("ok"); // anything else makes Telegram send the same message again
}

// Opening this address once connects the bot to the site. Doing it again changes nothing.
export async function GET() {
  if (!process.env.TELEGRAM_BOT_TOKEN) return Response.json({ ready: false, need: "TELEGRAM_BOT_TOKEN" }, { status: 503 });
  try {
    await telegram("setWebhook", { url: `${SITE}/api/telegram`, secret_token: await secret(), allowed_updates: ["message", "callback_query"], max_connections: 10 });
    await telegram("setMyCommands", { commands: [{ command: "borrow", description: "What a lender pays today" }, { command: "series", description: "Open series" }, { command: "wallet", description: "Slices in a wallet" }] });
    return Response.json({ ready: true, bot: (await telegram("getMe", {})).username, alerts: Boolean(process.env.TELEGRAM_CHANNEL) });
  } catch (e) { return Response.json({ ready: false, error: e.message }, { status: 502 }); }
}
