import { useEffect, useRef, useState } from "react";
import { BEDROCK, USDC, deskCall, explorer, fmt, money, prismCall, pub } from "./chain.js";
import { Act, Facts, Mix, PHASE_NAME, describe } from "./ui.jsx";
import { Auction, Book, Borrow, Explain, New, Split, eq, up, useBalance } from "./Series.jsx";
import { Glyph, Icon } from "./Glyph.jsx";
import Pool from "./Pool.jsx";
import { PriceTile, SplitTile } from "./Tiles.jsx";

const BUY = `https://composites.montramarkets.xyz/c/${BEDROCK}`, BRIDGE = "https://montramarkets.xyz/bridge";
const dust = (s) => s.unit / 1_000_000n || 1n; // rounding can leave a sliver too small to act on
const holds = (s) => s.mineSafer >= dust(s) || s.mineRise >= dust(s);

// What each slice would pay if its series ended at today's price. Null when a token has no price we can read.
function worth(s, usd) {
  const of = (t) => (eq(t, USDC) ? 1 : eq(t, BEDROCK) ? usd : null), a = of(s.asset), c = of(s.cash);
  if (!a || !c) return null;
  const D = 10 ** s.assetToken.decimals, safer = Number(s.mineSafer), rise = Number(s.mineRise), fixed = (Number(s.strike) / 10 ** s.cashToken.decimals) * c, share = s.saferSupply ? safer / Number(s.saferSupply) : 0, paid = (Number(s.paid) / 10 ** s.cashToken.decimals) * c;
  if (s.phase === "settled") return { safer: share * (paid + (Number(s.locked) / D) * a), rise: s.riseSupply ? (rise / Number(s.riseSupply)) * (Number(s.surplus) / 10 ** s.cashToken.decimals) * c : 0 };
  return { safer: share * (paid + (Number(s.locked) / D) * Math.min(a, fixed)), rise: (rise / D) * Math.max(0, a - fixed) };
}

const mid = (view, title, children) => <div className="wrap page focus"><h1>{title}</h1><div className="card">{children}</div></div>;
export default function Dashboard({ app, id, view }) {
  const { data, account, price } = app, usd = price?.usd;
  const [pick, setPick] = useState(id ?? data.series.find((x) => x.phase === "open")?.id ?? data.series[0]?.id), [mode, setMode] = useState("split"), [side, setSide] = useState("buy");
  const panel = useRef(null), s = data.series.find((x) => x.id === pick);
  if (view === "new") return mid(view, "New series", <New app={app} />);
  if (view === "combine") return mid(view, "Combine", <Pool app={app} />);
  if (view === "markets") return <Markets data={data} />;
  if (view === "orders") return <Orders app={app} />;
  const show = (next, m, sd = "buy") => { setPick(next); setMode(m); setSide(sd); if (matchMedia("(max-width: 1100px)").matches) requestAnimationFrame(() => panel.current?.scrollIntoView({ behavior: "smooth", block: "start" })); };
  const mine = data.series.filter(holds), values = mine.map((x) => worth(x, usd)), known = values.every(Boolean), sum = (k) => (known ? values.reduce((n, v) => n + v[k], 0) : null);
  const fixed = s?.phase === "open" && usd && eq(s.insurance ? s.cash : s.asset, BEDROCK) ? describe(s).level : null;
  return (
    <div className="wrap page dash">
      <div className="top-line"><h1>Overview</h1><dl><Balances app={app} /></dl></div>
      {id != null && !data.series.some((x) => x.id === id) && <p className="note">Series #{id} doesn't exist.</p>}
      <div className="desk">
        <div className="tiles"><SplitTile title="Your slices" safer={sum("safer")} rise={sum("rise")} /><PriceTile price={price} fixed={fixed} /></div>
        <section className="pos"><h2 className="sub">{mine.length ? "Positions" : "Get started"}</h2>
          {mine.length ? <div className="holdings">{mine.map((x, i) => <Position key={x.id} app={app} s={x} v={values[i]} show={show} />)}</div> : <Steps app={app} show={show} open={data.series.find((x) => x.phase === "open")} />}
        </section>
        <aside ref={panel}>
          <div className="card act">{s ? <Panel app={app} s={s} mode={mode} side={side} setMode={(m) => { setMode(m); setSide("buy"); }} setPick={setPick} /> : <><p className="soft" style={{ marginBottom: 16 }}>No series yet</p><a className="btn wide" href="/new">New series</a></>}</div>
          {s && <Explain s={s} d={describe(s)} price={price} />}
        </aside>
      </div>
    </div>
  );
}

function Markets({ data }) {
  const [only, setOnly] = useState("all"), kinds = [["all", "All"], ["open", "Open"], ["auction", "In auction"], ["settled", "Settled"]], list = data.series.filter((x) => only === "all" || x.phase === only).sort((a, b) => (b.phase === "open") - (a.phase === "open") || b.id - a.id);
  return (
    <div className="wrap page list-page">
      <div className="top-line"><h1>Markets</h1><a className="btn" href="/new"><Icon name="plus" />New series</a></div>
      <div className="filters" role="group" aria-label="Filter">{kinds.map(([k, n]) => <button key={k} type="button" aria-pressed={only === k} onClick={() => setOnly(k)}>{n}</button>)}</div>
      {list.length ? <div className="card flush"><table className="grid pick"><thead><tr><th scope="col">Series</th><th scope="col">Ends</th><th scope="col">Locked</th><th scope="col">Status</th></tr></thead><tbody>
        {list.map((x) => { const d = describe(x); return <tr key={x.id}><th scope="row"><a href={`/series/${x.id}`}><Glyph kind={x.insurance ? "coin" : "basket"} size={36} />{d.title}</a></th><td>{d.date}</td><td className="num">{fmt(x.locked, x.assetToken.decimals)} {x.assetToken.symbol}</td><td><span className={`tag ${x.phase}`}>{PHASE_NAME[x.phase]}</span></td></tr>; })}
      </tbody></table></div> : <div className="blank"><Icon name="home" size={24} /><h3>No series here</h3></div>}
    </div>
  );
}
function Orders({ app }) {
  const { data, account } = app, list = data.offers.filter((o) => eq(o.maker, account));
  return (
    <div className="wrap page list-page">
      <div className="top-line"><h1>Orders</h1></div>
      {list.length ? <div className="card flush orders"><ul>{list.map((o) => <Order key={o.id} app={app} o={o} />)}</ul></div> : <div className="blank"><Icon name="clock" size={24} /><h3>No open orders</h3><a className="btn" href="/app">Trade</a></div>}
    </div>
  );
}

function Balances({ app }) {
  const [hype, setHype] = useState(null), bedrock = useBalance(app, BEDROCK), usdc = useBalance(app, USDC);
  useEffect(() => { let on = true; pub.getBalance({ address: app.account }).then((x) => on && setHype(x)).catch(() => {}); return () => { on = false; }; }, [app.account, app.data.block]);
  const row = (kind, name, v, d, href) => <div><Glyph kind={kind} size={30} /><span><dt>{name}</dt><dd className="num">{v == null ? "–" : fmt(v, d, 4)}{href && <a className="add" href={href} target="_blank" rel="noreferrer" aria-label={`Get ${name}`}><Icon name="plus" size={14} /></a>}</dd></span></div>;
  return <>{row("basket", "BEDROCK", bedrock, 18, BUY)}{row("coin", "USDC", usdc, 6)}{row("gas", hype != null && hype < 10n ** 15n ? "HYPE, low" : "HYPE", hype, 18, BRIDGE)}</>;
}

function Position({ app, s, v, show }) {
  const { account, deployment, act } = app, d = describe(s), A = s.assetToken, C = s.cashToken, open = s.phase === "open", safer = s.mineSafer >= dust(s), rise = s.mineRise >= dust(s);
  // the most safer slices this wallet can rejoin with the upside slices it holds
  const cap = open && s.locked > 0n ? (s.mineRise * s.saferSupply) / s.locked : 0n, rejoin = !open || !s.saferSupply ? 0n : s.locked === 0n ? s.mineSafer : cap < s.mineSafer ? cap : s.mineSafer, cost = up(s.mineRise, s.strike, s.unit);
  return (
    <article className="card holding">
      <header><h3>{d.title}</h3><span className="soft small"><Icon name="clock" size={15} />{d.date}</span>{!open && <span className={`tag ${s.phase}`}>{PHASE_NAME[s.phase]}</span>}</header>
      <div className="halves">
        {safer && <div data-half="safe"><Glyph kind="safe" size={44} /><p><span>Safer</span><strong className="num">{fmt(s.mineSafer, A.decimals)}</strong></p><b className="num">{v ? money(v.safer) : "–"}</b>
          <div className="does">{open && <button type="button" className="quiet" onClick={() => show(s.id, "earn", "sell")}>Sell</button>}{s.phase === "settled" && <Act {...act} done="Collected." run={(say) => app.after(prismCall(deployment, account, say, "redeemSafer", [s.id, s.mineSafer, account]))}>Collect</Act>}</div></div>}
        {rise && <div data-half="rise"><Glyph kind="rise" size={44} /><p><span>{s.insurance ? "Cover" : "Upside"}</span><strong className="num">{fmt(s.mineRise, A.decimals)}</strong></p><b className="num">{v ? money(v.rise) : "–"}</b>
          <div className="does">{open && <><button type="button" className="quiet" onClick={() => show(s.id, "upside", "sell")}>Sell</button><Act {...act} quiet done={`You received ${fmt(s.mineRise, A.decimals)} ${A.symbol}.`} run={(say) => app.after(prismCall(deployment, account, say, "exercise", [s.id, s.mineRise, account], [[s.cash, cost]]))}>{s.insurance ? "Use" : "Buy back"} for {fmt(cost, C.decimals, 2)} {C.symbol}</Act></>}{s.phase === "settled" && s.surplus > 0n && <Act {...act} done="Collected." run={(say) => app.after(prismCall(deployment, account, say, "redeemRise", [s.id, s.mineRise, account]))}>Collect</Act>}</div></div>}
      </div>
      {rejoin >= dust(s) && <footer><span className="soft small">Rejoin both for <Mix parts={[[(rejoin * s.locked) / s.saferSupply, A], [(rejoin * s.paid) / s.saferSupply, C]]} /></span><div><Act {...act} quiet done="Rejoined." run={(say) => app.after(prismCall(deployment, account, say, "merge", [s.id, rejoin, account]))}>Rejoin</Act></div></footer>}
    </article>
  );
}

function Steps({ app, show, open }) {
  const have = useBalance(app, BEDROCK), at = have ? 1 : 0;
  const step = (n, name, glyph, title, action) => <li data-past={n < at ? "" : undefined}><small>{n + 1}</small>{glyph}<h3>{title}</h3>{action}</li>;
  return <ol className="steps card">
    {step(0, "buy", <Glyph kind="basket" size={52} />, "Get BEDROCK", <a className={at === 0 ? "btn" : "btn quiet"} href={BUY} target="_blank" rel="noreferrer">Buy<Icon name="out" size={16} /></a>)}
    {step(1, "split", <span className="pair"><Glyph kind="safe" size={52} /><Glyph kind="rise" size={52} /></span>, "Split it", open ? <button type="button" className={at === 1 ? "" : "quiet"} onClick={() => show(open.id, "split")}>Split</button> : <a className="btn quiet" href="/new">New series</a>)}
    {step(2, "trade", <span className="round"><Icon name="earn" size={24} /></span>, "Sell a side or hold", null)}
  </ol>;
}

const TABS = [["split", "Split"], ["borrow", "Borrow"], ["earn", "Earn"], ["upside", "Upside"]], COVER = [["split", "Write", "split"], ["upside", "Buy cover", "lock"], ["earn", "Earn", "earn"]];
function Panel({ app, s, mode, side, setMode, setPick }) {
  const d = describe(s), A = s.assetToken, C = s.cashToken, tabs = s.insurance ? COVER : TABS, now = tabs.some(([k]) => k === mode) ? mode : "split", shared = { app, s, d };
  return <>
    <div className="which"><Glyph kind={s.insurance ? "coin" : "basket"} size={34} /><label className="skip" htmlFor="which">Series</label><select id="which" value={s.id} onChange={(e) => setPick(Number(e.target.value))}>{app.data.series.map((x) => <option key={x.id} value={x.id}>{describe(x).title}, {describe(x).date}</option>)}</select></div>
    {s.phase === "open" && <div className="acts" role="group" aria-label="Action">{tabs.map(([k, n, i]) => <button key={k} type="button" aria-pressed={k === now} onClick={() => setMode(k)}><Icon name={i ?? k} size={20} />{n}</button>)}</div>}
    <div key={`${s.id}${now}${side}`}>
      {s.phase === "auction" ? <Auction {...shared} /> : s.phase === "settled" ? <p className="soft">Settled {d.date}</p>
        : now === "split" ? <Split {...shared} /> : now === "borrow" ? <Borrow {...shared} />
        : now === "earn" ? <Book {...shared} start={side} slice={s.safer} symbol={`SAFER-${s.id}`} mine={s.mineSafer} intro={[["Max payout", s.insurance ? "$1" : d.price], ["Otherwise", `1 ${d.of}`], ["Settles", d.date]]} />
        : <Book {...shared} start={side} slice={s.rise} symbol={`RISE-${s.id}`} mine={s.mineRise} intro={s.insurance ? [["Pays", `$1 for ${fmt(s.strike, C.decimals, 6)} ${C.symbol}`], ["Expires", d.date], ["If unused", "$0"]] : [["Right to buy", `1 ${d.of} at ${d.price}`], ["Expires", d.date], [`Below ${d.price}`, "$0"]]} />}
    </div>
    <details className="more"><summary>More details<span className="add"><Icon name="plus" size={14} /></span></summary><Facts rows={[["Locked", `${fmt(s.locked, A.decimals)} ${A.symbol}`], ["Paid in", `${fmt(s.paid, C.decimals)} ${C.symbol}`], ["Auction starts at", `${2 ** s.halvings}× fixed price`], ["Asset", <a href={explorer("address", s.asset)} target="_blank" rel="noreferrer">{A.symbol}</a>], ["Safer token", <a href={explorer("address", s.safer)} target="_blank" rel="noreferrer">SAFER-{s.id}</a>], ["Upside token", <a href={explorer("address", s.rise)} target="_blank" rel="noreferrer">RISE-{s.id}</a>]]} /></details>
  </>;
}

function Order({ app, o }) {
  const { account, deployment, act, data } = app, is = (t) => data.series.find((x) => eq(x.safer, t) || eq(x.rise, t)), s = is(o.sell) ?? is(o.buy), selling = Boolean(is(o.sell));
  if (!s) return null;
  const slice = selling ? o.sell : o.buy, safe = eq(slice, s.safer), D = 10 ** s.assetToken.decimals, left = selling ? o.left : (o.left * o.buyAmount) / o.sellAmount;
  const each = selling ? Number(o.buyAmount) / 1e6 / (Number(o.sellAmount) / D) : Number(o.sellAmount) / 1e6 / (Number(o.buyAmount) / D);
  return <li><Glyph kind={safe ? "safe" : "rise"} size={34} /><span><b>{selling ? "Sell" : "Buy"} {fmt(left, s.assetToken.decimals)} {safe ? "safer" : s.insurance ? "cover" : "upside"}</b><small>{describe(s).title}</small></span><span className="num">{(eq(selling ? o.buy : o.sell, USDC)) ? `$${+each.toFixed(4)}` : "–"}</span><div><Act {...act} quiet done="Cancelled." run={(say) => app.after(deskCall(deployment, account, say, "cancel", [o.id]))}>Cancel</Act></div></li>;
}
