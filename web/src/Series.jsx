import { useEffect, useState } from "react";
import { BEDROCK, USDC, balanceOf, day, deskCall, exact, explorer, fmt, money, parse, preview, prismCall, pub, token } from "./chain.js";
import { Glyph, Icon } from "./Glyph.jsx";
import { Act, Amount, Facts, Mix, describe } from "./ui.jsx";


const pad = (x) => x + x / 100n; // 1% room on amounts that move with other people's trades

export const eq = (a, b) => a.toLowerCase() === b.toLowerCase();
export const up = (a, b, c) => (a * b + c - 1n) / c;
export function Explain({ s, d, price }) {
  const now = price?.usd, bed = eq(s.insurance ? s.cash : s.asset, BEDROCK);
  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}><h3>Payout on {d.date}</h3>{bed && now && <span className="soft small num">{d.of} {money(now)}</span>}</div>
      <div className="scroll"><table style={{ marginTop: 8 }}>
        <thead><tr><th>{d.of}</th><th className="safe">Safer slice</th><th className="rise">{s.insurance ? "Cover" : "Upside slice"}</th></tr></thead>
        <tbody>
          <tr><td>Above {d.price}</td><td>{s.insurance ? "$1" : d.price}</td><td>{s.insurance ? "$0" : `All above ${d.price}`}</td></tr>
          <tr><td>Below {d.price}</td><td>{s.insurance ? d.of : `1 ${d.of}`}</td><td>{s.insurance ? "The difference" : "$0"}</td></tr>
        </tbody>
      </table></div>
    </div>
  );
}

export function useBalance(app, address) {
  const [b, setB] = useState(null);
  useEffect(() => { let on = true; setB(null); if (app.account) balanceOf(address, app.account).then((x) => on && setB(x)).catch(() => {}); return () => { on = false; }; }, [address, app.account, app.data.block]);
  return b;
}
const GetBedrock = ({ s }) => eq(s.asset, BEDROCK) && <p className="hint"><a href={`https://composites.montramarkets.xyz/c/${BEDROCK}`} target="_blank" rel="noreferrer">Get BEDROCK</a></p>;

export function Borrow({ app, s, d }) {
  const { data, account, deployment, act } = app, A = s.assetToken, C = s.cashToken, [text, setText] = useState("");
  const have = useBalance(app, s.asset);
  const offers = data.offers.filter((o) => eq(o.buy, s.safer) && eq(o.sell, s.cash) && (!account || !eq(o.maker, account))).sort((a, b) => (a.sellAmount * b.buyAmount > b.sellAmount * a.buyAmount ? -1 : 1));
  const o = offers[0], fresh = s.saferSupply === 0n || s.paid === 0n;
  if (!o) return <><h3>No offers yet</h3><p className="soft" style={{ margin: "8px 0 0" }}>Split, then list your safer slice to borrow against it.</p></>;
  const n = parse(text, A.decimals), full = s.saferSupply > 0n && s.locked === 0n;
  const get = n ? (n * o.sellAmount) / o.buyAmount : 0n, assetIn = n && !fresh && !full ? up(n, s.locked, s.saferSupply) : n ?? 0n, cashIn = n && !fresh ? up(n, s.paid, s.saferSupply) : 0n;
  const back = up(assetIn, s.strike, s.unit), cost = back + cashIn > get ? back + cashIn - get : 0n, most = (o.left * o.buyAmount) / o.sellAmount;
  const error = text && n == null ? "Enter a number." : n && have != null && assetIn > have ? `Balance ${fmt(have, A.decimals)} ${A.symbol}` : n && get > o.left ? `This lender can take up to ${fmt(most, A.decimals)}.` : null;
  const max = have == null ? null : have < most ? have : most;
  return (
    <>
      <Amount label="Deposit" value={text} onChange={setText} symbol={A.symbol} error={error} hint={have != null ? null : `Up to ${fmt(most, A.decimals)}`} max={max ? fmt(max, A.decimals) : null} onMax={() => setText(exact(max, A.decimals))} />
      <Facts rows={[["You receive", `${fmt(get, C.decimals)} ${C.symbol}`], ["Buy-back price", `${fmt(back, C.decimals)} ${C.symbol}`], ["Buy back by", d.date], ["If you don't", "Goes to auction"], ["Liquidation", "None"], ["Borrow cost", n ? `${fmt(cost, C.decimals)} ${C.symbol}` : `0 ${C.symbol}`], cashIn > 0n && ["Also deposit", `${fmt(cashIn, C.decimals)} ${C.symbol}`]]} />
      <Act {...act} disabled={!n || Boolean(error) || full} done={`You received ${fmt(get, C.decimals)} ${C.symbol}. You kept the right to buy back.`} run={(say) => app.after(deskCall(deployment, account, say, "borrow", [s.id, o.id, n, fresh ? assetIn : pad(assetIn), pad(cashIn), get], [[s.asset, fresh ? assetIn : pad(assetIn)], [s.cash, pad(cashIn)]]))}>Borrow {fmt(get, C.decimals)} {C.symbol}</Act>
      <GetBedrock s={s} />
    </>
  );
}

export function Split({ app, s }) {
  const { account, deployment, act } = app, A = s.assetToken, C = s.cashToken, [text, setText] = useState(""), have = useBalance(app, s.asset);
  const n = parse(text, A.decimals), first = s.saferSupply === 0n, full = !first && s.locked === 0n;
  if (full) return <><h3>This series is full</h3><p className="soft" style={{ marginTop: 8 }}>Everything in it was bought back.</p></>;
  const assetIn = n ? (first ? n : up(n, s.locked, s.saferSupply)) : 0n, cashIn = n && !first ? up(n, s.paid, s.saferSupply) : 0n;
  const error = text && n == null ? "Enter a number." : n && have != null && assetIn > have ? `Balance ${fmt(have, A.decimals)} ${A.symbol}` : null;
  return (
    <>
      <Amount label="Amount" value={text} onChange={setText} symbol={A.symbol} error={error} max={have ? fmt(have, A.decimals) : null} onMax={() => setText(exact(first ? have : (have * s.saferSupply) / s.locked, A.decimals))} />
      <div className="flow">
        <div className="flow-in"><span>You deposit</span><b className="num">{n ? <Mix parts={[[assetIn, A], [cashIn, C]]} /> : `0 ${A.symbol}`}</b></div>
        <Icon name="down" />
        <div className="flow-out"><div><Glyph kind="safe" size={34} /><span>Safer</span><b className="num">{fmt(n ?? 0n, A.decimals)}</b></div><div><Glyph kind="rise" size={34} /><span>{s.insurance ? "Cover" : "Upside"}</span><b className="num">{fmt(assetIn, A.decimals)}</b></div></div>
      </div>
      <Act {...act} disabled={!n || Boolean(error)} done={`${A.symbol} split. Both slices are in your wallet.`} run={async (say) => { const r = await app.after(prismCall(deployment, account, say, "split", [s.id, n, first ? assetIn : pad(assetIn), pad(cashIn), account, account], [[s.asset, first ? assetIn : pad(assetIn)], [s.cash, pad(cashIn)]])); setText(""); return r; }}>Split</Act>
      <GetBedrock s={s} />
    </>
  );
}

export function Book({ app, s, slice, symbol, mine, intro, start = "buy" }) {
  const { data, account, deployment, act } = app, A = s.assetToken;
  const [quote, setQuote] = useState(null); // offers are priced in dollars, also for insurance
  useEffect(() => { token(USDC).then(setQuote).catch(() => {}); }, []);
  const [side, setSide] = useState(start), [text, setText] = useState(""), [each, setEach] = useState("");
  if (!quote) return <div className="skel" />;
  const asks = data.offers.filter((o) => eq(o.sell, slice) && eq(o.buy, USDC)).sort((a, b) => (a.buyAmount * b.sellAmount < b.buyAmount * a.sellAmount ? -1 : 1));
  const bids = data.offers.filter((o) => eq(o.buy, slice) && eq(o.sell, USDC)).sort((a, b) => (a.sellAmount * b.buyAmount > b.sellAmount * a.buyAmount ? -1 : 1));
  const per = (usdAmount, sliceAmount) => Number(usdAmount) / 1e6 / (Number(sliceAmount) / 10 ** A.decimals);
  const row = (o, ask) => {
    const left = ask ? o.left : (o.left * o.buyAmount) / o.sellAmount, own = account && eq(o.maker, account);
    const amount = ask ? left : left < mine ? left : mine, sold = ask ? amount : (amount * o.sellAmount) / o.buyAmount, pay = up(sold, o.buyAmount, o.sellAmount);
    return (
      <tr key={o.id}><td>{fmt(left, A.decimals)}</td><td>${+per(ask ? o.buyAmount : o.sellAmount, ask ? o.sellAmount : o.buyAmount).toFixed(4)}</td>
        <td>{own ? <Act {...act} quiet done="Cancelled." run={(say) => app.after(deskCall(deployment, account, say, "cancel", [o.id]))}>Cancel</Act>
          : ask ? <Act {...act} done="Bought." run={(say) => app.after(deskCall(deployment, account, say, "fill", [o.id, sold, pay, account], [[USDC, pay]]))}>Buy for ${fmt(pay, 6, 2)}</Act>
          : <Act {...act} disabled={sold === 0n} done="Sold." run={(say) => app.after(deskCall(deployment, account, say, "fill", [o.id, sold, pay, account], [[slice, pay]]))}>{sold === 0n ? "Sell" : `Sell ${fmt(pay, A.decimals)}`}</Act>}</td></tr>
    );
  };
  const n = parse(text, A.decimals), p = Number(each), total = n && p > 0 ? BigInt(Math.round((Number(n) / 10 ** A.decimals) * p * 1e6)) : 0n;
  const bad = text && n == null ? "Enter a number." : side === "sell" && n && n > mine ? `You hold ${fmt(mine, A.decimals)}.` : null;
  return (
    <>
      <Facts rows={intro} />
      {[["For sale", asks, true], ["Buy orders", bids, false]].map(([t, list, ask]) => (
        <div key={t} style={{ marginTop: 20 }}><h3>{t}</h3>
          {list.length ? <table><thead><tr><th>Amount</th><th>Each</th><th><span className="skip">Action</span></th></tr></thead><tbody>{list.map((o) => row(o, ask))}</tbody></table> : <p className="soft small" style={{ marginTop: 4 }}>{ask ? "None yet" : "None yet"}</p>}
        </div>))}
      <h3 style={{ margin: "24px 0 12px" }}>New order</h3>
      <div className="tabs" role="group" aria-label="Offer side">{["buy", "sell"].map((k) => <button key={k} type="button" aria-selected={side === k} aria-pressed={side === k} onClick={() => setSide(k)}>{k === "buy" ? "Buy" : "Sell"}</button>)}</div>
      <Amount label={side === "buy" ? "Amount" : "Amount"} value={text} onChange={setText} symbol={symbol} error={bad} hint={side === "sell" ? `Balance ${fmt(mine, A.decimals)}` : null} />
      <Amount label="Price" value={each} onChange={setEach} symbol="USDC" error={each && !(p > 0) ? "Enter a price above zero." : null} />
      <Act {...act} disabled={!total || Boolean(bad)} done={`Order placed. ${side === "buy" ? "Buy" : "Sell"} ${fmt(n ?? 0n, A.decimals)} ${eq(slice, s.safer) ? "safer" : s.insurance ? "cover" : "upside"} at $${p}`} run={async (say) => { const r = await app.after(side === "buy" ? deskCall(deployment, account, say, "post", [USDC, slice, total, n], [[USDC, total]]) : deskCall(deployment, account, say, "post", [slice, USDC, n, total], [[slice, n]])); setText(""); setEach(""); return r; }}>{total ? `Offer ${side === "buy" ? "to pay" : "at"} $${fmt(total, 6, 2)}` : "Place order"}</Act>
    </>
  );
}

export function Auction({ app, s, d }) {
  const { account, deployment, act } = app, A = s.assetToken, C = s.cashToken, [text, setText] = useState(""), [one, setOne] = useState(null);
  useEffect(() => { let on = true; const f = () => preview(deployment, "auctionCost", s.id, s.unit).then((x) => on && setOne(x)).catch(() => {}); f(); const t = setInterval(f, 10_000); return () => { on = false; clearInterval(t); }; }, [s.id]);
  const n = parse(text, A.decimals), pay = n && one ? up(n, one, s.unit) : 0n, error = text && n == null ? "Enter a number." : n > s.locked ? `Only ${fmt(s.locked, A.decimals)} left.` : null;
  return (
    <>
      <h3>Closing auction</h3>
      <Facts rows={[["Current price", one ? `${fmt(one, C.decimals)} ${C.symbol}` : "Loading"], ["Floor price", `${fmt(s.strike, C.decimals)} ${C.symbol}`], ["Remaining", `${fmt(s.locked, A.decimals)} ${A.symbol}`], ["Ends", new Date((s.expiry + 86400) * 1000).toUTCString().slice(5, 22) + " UTC"]]} />
      <Amount label="Amount to buy" value={text} onChange={setText} symbol={A.symbol} error={error} max={fmt(s.locked, A.decimals)} onMax={() => setText(exact(s.locked, A.decimals))} />
      <Act {...act} disabled={!n || !pay || Boolean(error)} done={`You bought ${fmt(n ?? 0n, A.decimals)} ${A.symbol}.`} run={(say) => app.after(prismCall(deployment, account, say, "buy", [s.id, n, pay, account], [[s.cash, pay]]))}>Buy for {fmt(pay, C.decimals)} {C.symbol}</Act>
    </>
  );
}

export function New({ app }) {
  const { account, deployment, act, price } = app;
  const [kind, setKind] = useState("split"), [asset, setAsset] = useState(BEDROCK), [custom, setCustom] = useState(""), [level, setLevel] = useState(""), [date, setDate] = useState(() => new Date(Math.max(Date.now(), app.data.time * 1000) + 37 * 864e5).toISOString().slice(0, 10));
  const p = Number(level), expiry = Math.floor(new Date(`${date}T16:00:00Z`).getTime() / 1000), addr = asset === "custom" ? custom.trim() : asset, slices = app.data.series.filter((s) => s.phase === "open" && !s.insurance);
  const good = p > 0 && expiry > Math.max(Date.now() / 1000, app.data.time) + 3600 && (kind === "cover" || /^0x[0-9a-fA-F]{40}$/.test(addr));
  const near = price?.usd && (kind === "cover" || eq(addr || "0x", BEDROCK)) ? `Current price ${money(price.usd)}` : null;
  return (
    <>
        <div className="tabs" role="group" aria-label="Kind">{[["split", "Split a basket"], ["cover", "Crash cover"]].map(([k, n]) => <button key={k} type="button" aria-selected={kind === k} aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
        {kind === "split" && <div className="field"><label htmlFor="what">Asset</label><select id="what" value={asset} onChange={(e) => setAsset(e.target.value)}><option value={BEDROCK}>BEDROCK</option>{slices.map((s) => <option key={s.id} value={s.safer}>Safer slice of {describe(s).title}, {describe(s).date}</option>)}<option value="custom">Another token</option></select></div>}
        {kind === "split" && asset === "custom" && <div className="field"><label htmlFor="addr">Token address</label><input id="addr" type="text" autoComplete="off" spellCheck="false" placeholder="0x…" value={custom} onChange={(e) => setCustom(e.target.value)} /><p className="hint">Rebasing and fee-on-transfer tokens are not supported.</p></div>}
        <Amount label={kind === "cover" ? "Cover price per BEDROCK" : `Fixed price per ${asset === BEDROCK ? "BEDROCK" : "token"}`} value={level} onChange={setLevel} symbol="USDC" hint={near} error={level && !(p > 0) ? "Enter a price above zero." : null} />
        <div className="field"><label htmlFor="date">End date</label><input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /><p className="hint">16:00 UTC, then a 24-hour auction</p></div>
        <Act {...act} disabled={!good} done={(r) => <>Series opened. <a href={`/series/${r.result}`}>Go to it</a>.</>} run={(say) => app.after(prismCall(deployment, account, say, "create", kind === "cover" ? [USDC, BEDROCK, BigInt(Math.round((1 / p) * 1e12)) * 10n ** 6n, expiry, 3] : [addr, USDC, BigInt(Math.round(p * 1e6)), expiry, 3]))}>Open series</Act>
        <p className="hint">Price and end date are final once opened.</p>
    </>
  );
}
