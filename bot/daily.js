import { SITE, calendar, link, load, post } from "./prism.js";

// Once a day, just after 16:00 UTC, when series end.
export const due = (s, time) => { const left = Math.ceil((s.expiry - time) / 86400); return s.locked < s.unit / 100n ? null : s.phase === "auction" ? "The closing auction has started. The price falls for 24 hours." : s.phase === "open" && [7, 3, 1].includes(left) ? `${left === 1 ? "One day" : `${left} days`} left to buy back or rejoin.` : null; };
export async function GET(request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("no", { status: 401 });
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHANNEL) return Response.json({ sent: 0 });
  const { series, time } = await load(); let sent = 0;
  for (const s of series) { const text = due(s, time); if (!text) continue; await post(process.env.TELEGRAM_CHANNEL, `<b>${s.title}</b>\n${text}`, [[link("Open Prism", `${SITE}/series/${s.id}`), ...(s.phase === "open" ? [link("Add to calendar", calendar(s))] : [])]]); sent++; }
  return Response.json({ sent });
}
