import { useEffect, useMemo, useRef, useState } from "react";
import { exact, explain, explorer, fmt, money, parse } from "./chain.js";
import { Glyph, Icon } from "./Glyph.jsx";
import { Amount, Facts, Mix, describe } from "./ui.jsx";
import { up } from "./Series.jsx";
import { ending, lender, purse, rehearse } from "./rehearse.js";

const NAMES = { split: "Split", borrow: "Borrow", exercise: "Buy back", merge: "Rejoin" };

// Prism without a wallet: the same contracts, run by the node and never sent.
export default function Try({ app }) {
  const { data, deployment } = app, s = data.series.find((x) => x.phase === "open" && !x.insurance && x.cashToken.symbol === "USDC" && (x.locked > 0n || x.saferSupply === 0n));
  if (!s) return <div className="wrap page"><div className="blank"><Icon name="clock" size={24} /><h1>No open series</h1><a className="btn" href="/new">New series</a></div></div>;
  return <Practice key={s.id} s={s} offers={data.offers} deployment={deployment} price={app.price} />;
}

function Practice({ s, offers, deployment, price }) {
  const A = s.assetToken, C = s.cashToken, d = describe(s), start = useMemo(() => purse(s), [s.unit, s.strike]);
  const [mode, setMode] = useState("split"), [text, setText] = useState("0.5"), [now, setNow] = useState(null), [busy, setBusy] = useState(null), [bad, setBad] = useState(null), stage = useRef(null);
  const run = async (kind, n, offer) => {
    setBad(null); setBusy(kind);
    try { setNow(await rehearse(deployment, s, [...(now?.steps ?? []), { kind, n, offer }])); if (!now) requestAnimationFrame(() => stage.current?.focus({ preventScroll: true })); } catch (e) { setBad(explain(e)); }
    setBusy(null);
  };
  const again = () => { setNow(null); setBad(null); };

  const n = parse(text, A.decimals), first = s.saferSupply === 0n, assetIn = n ? (first ? n : up(n, s.locked, s.saferSupply)) : 0n, cashIn = n && !first ? up(n, s.paid, s.saferSupply) : 0n;
  const error = text && n == null ? "Enter a number." : assetIn > start.asset ? `Balance ${fmt(start.asset, A.decimals)} ${A.symbol}` : null, o = n ? lender(s, offers, n) : null, get = o ? (n * o.sellAmount) / o.buyAmount : 0n, back = up(assetIn, s.strike, s.unit);
  const has = now ?? { asset: start.asset, cash: start.cash };
  return (
    <div className="wrap page dash try">
      <div className="top-line"><div><h1>Try Prism</h1><p className="soft">A practice wallet on the live contracts.</p></div>
        <dl>{[["basket", A.symbol, has.asset, A.decimals], ["coin", C.symbol, has.cash, C.decimals]].map(([g, k, v, dec]) => <div key={k}><Glyph kind={g} size={30} /><span><dt>{k}</dt><dd className="num">{fmt(v, dec)}</dd></span></div>)}</dl></div>
      {!now ? <div className="try-start card">
        <div className="acts" role="group" aria-label="Action">{["split", "borrow"].map((k) => <button key={k} type="button" aria-pressed={k === mode} onClick={() => { setMode(k); setBad(null); }}><Icon name={k} size={20} />{NAMES[k]}</button>)}</div>
        <Amount label={mode === "split" ? "Amount" : "Deposit"} value={text} onChange={setText} symbol={A.symbol} error={error} max={fmt(start.asset, A.decimals)} onMax={() => setText(exact(first ? start.asset : (start.asset * s.saferSupply) / s.locked, A.decimals))} />
        {mode === "split" ? <div className="flow">
          <div className="flow-in"><span>You deposit</span><b className="num">{n ? <Mix parts={[[assetIn, A], [cashIn, C]]} /> : `0 ${A.symbol}`}</b></div><Icon name="down" />
          <div className="flow-out"><div><Glyph kind="safe" size={34} /><span>Safer</span><b className="num">{fmt(n ?? 0n, A.decimals)}</b></div><div><Glyph kind="rise" size={34} /><span>Upside</span><b className="num">{fmt(assetIn, A.decimals)}</b></div></div>
        </div> : <Facts rows={[["You receive", `${fmt(get, C.decimals)} ${C.symbol}`], ["Buy-back price", `${fmt(back, C.decimals)} ${C.symbol}`], ["Buy back by", d.date], ["Lender", o?.practice === undefined && o ? `Open offer #${o.id}` : "Practice lender"], ["Liquidation", "None"]]} />}
        <button type="button" className="wide" disabled={!n || Boolean(error) || Boolean(busy)} onClick={() => run(mode, n, o)}>{busy ? "Running on Elysium" : mode === "split" ? "Split" : `Borrow ${fmt(get, C.decimals)} ${C.symbol}`}</button>
        {bad && <p className="note bad" role="alert">{bad}</p>}
      </div> : <div className="try-now" ref={stage} tabIndex={-1}>
        <Held s={s} d={d} now={now} busy={busy} run={run} start={start} />
        {bad && <p className="note bad" role="alert">{bad}</p>}
        {(now.safer > 0n || now.rise > 0n) && <Ending s={s} d={d} now={now} deployment={deployment} usd={price?.usd} />}
        <Ran s={s} now={now} deployment={deployment} />
        <div className="row try-end"><button type="button" className="quiet" onClick={again}>Start again</button><a className="btn" href="/app">Open the app</a></div>
      </div>}
    </div>
  );
}

function Held({ s, d, now, busy, run, start }) {
  const A = s.assetToken, C = s.cashToken, cost = up(now.rise, s.strike, s.unit);
  if (!now.safer && !now.rise) { const spent = start.cash - now.cash; return <section className="card holding"><header><h3>Your basket is whole again</h3></header><Facts rows={[["In your wallet", `${fmt(now.asset, A.decimals)} ${A.symbol}`], ["Cost", `${fmt(spent > 0n ? spent : 0n, C.decimals)} ${C.symbol}`]]} /></section>; }
  return (
    <section className="card holding" aria-label="Your slices">
      <header><h3>{d.title}</h3><span className="soft small"><Icon name="clock" size={15} />{d.date}</span></header>
      <div className="halves">
        {now.safer > 0n && <div data-half="safe"><Glyph kind="safe" size={44} /><p><span>Safer</span><strong className="num">{fmt(now.safer, A.decimals)}</strong></p></div>}
        {now.rise > 0n && <div data-half="rise"><Glyph kind="rise" size={44} /><p><span>Upside</span><strong className="num">{fmt(now.rise, A.decimals)}</strong></p></div>}
      </div>
      {now.rise > 0n && <div className="row">
        {now.safer > 0n && <button type="button" className="quiet" disabled={Boolean(busy)} onClick={() => run("merge", now.safer)}>{busy === "merge" ? "Running on Elysium" : "Rejoin both"}</button>}
        <button type="button" className="quiet" disabled={Boolean(busy)} onClick={() => run("exercise", now.rise)}>{busy === "exercise" ? "Running on Elysium" : `Buy back for ${fmt(cost, C.decimals, 2)} ${C.symbol}`}</button>
      </div>}
    </section>
  );
}

function Ending({ s, d, now, deployment, usd }) {
  const A = s.assetToken, C = s.cashToken, C1 = 10 ** C.decimals, D = 10 ** A.decimals, fixed = Number(s.strike) / C1, lo = fixed / 4, hi = fixed * 2.5, step = fixed / 32;
  const near = (v) => lo + Math.round((Math.min(hi, Math.max(lo, v)) - lo) / step) * step;
  const [at, setAt] = useState(() => near(fixed * 1.5)), [out, setOut] = useState(null), [bad, setBad] = useState(null), [tries, retry] = useState(0);
  useEffect(() => {
    let on = true;
    const t = setTimeout(() => ending(deployment, s, now, BigInt(Math.round(at * C1))).then((x) => { if (on) { setOut(x); setBad(null); } }).catch((e) => on && setBad(explain(e))), out ? 140 : 0);
    return () => { on = false; clearTimeout(t); };
  }, [now, at, tries]);
  const price = out ? Number(out.price) / C1 : at, safer = out ? (Number(out.saferAsset) / D) * price + Number(out.saferCash) / C1 : null, rise = out ? Number(out.rise) / C1 : null, late = out && Math.abs(price - at) > step / 2, where = ((fixed - lo) / (hi - lo)) * 100, got = now.steps.find((x) => x.kind === "borrow");
  return (
    <section className="card ending">
      <header><h2>What each slice pays on {d.date}</h2></header>
      <label htmlFor="ends"><span className="soft">{A.symbol} ends at</span><b className="num">{money(at)}</b></label>
      <input id="ends" type="range" min={lo} max={hi} step={step} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-valuetext={money(at)} style={{ "--at": `${((at - lo) / (hi - lo)) * 100}%` }} />
      <div className="scale"><button type="button" style={{ left: `${where}%` }} onClick={() => setAt(fixed)}>{d.price} fixed</button>{usd > lo && usd < hi && Math.abs(usd - fixed) > (hi - lo) / 5 && <button type="button" style={{ left: `${((usd - lo) / (hi - lo)) * 100}%` }} onClick={() => setAt(near(usd))}>Today</button>}</div>
      {bad ? <p className="note bad" role="alert">{bad} <button type="button" className="quiet" onClick={() => { setBad(null); retry(tries + 1); }}>Try again</button></p> : <div className="halves" aria-live="polite" aria-busy={!out || late} data-late={late || undefined}>
        {now.safer > 0n && <div data-half="safe"><Glyph kind="safe" size={44} /><p><span>Safer pays</span><strong className="num">{out ? money(safer) : "–"}</strong></p>{out && out.saferAsset > 0n && <small className="soft num"><Mix parts={[[out.saferAsset, A], [out.saferCash, C]]} /></small>}</div>}
        {now.rise > 0n && <div data-half="rise"><Glyph kind="rise" size={44} /><p><span>Upside pays</span><strong className="num">{out ? money(rise) : "–"}</strong></p></div>}
        {got && now.safer === 0n && <div><Glyph kind="coin" size={44} /><p><span>Borrowed, yours to keep</span><strong className="num">{fmt((got.n * got.offer.sellAmount) / got.offer.buyAmount, C.decimals)} {C.symbol}</strong></p></div>}
      </div>}
      <p className="soft small say">{at >= fixed ? now.rise > 0n ? `For each ${A.symbol}, the first ${d.price} goes to the safer slice and the rest to the upside slice.` : `You bought the basket back, so the safer slice holds the ${C.symbol} you paid.` : now.rise > 0n ? `Nobody pays ${d.price} in the closing auction, so the safer slice keeps the ${A.symbol}.` : `You bought the basket back, so the safer slice holds the ${C.symbol} you paid.`}</p>
    </section>
  );
}

function Ran({ s, now, deployment }) {
  const A = s.assetToken, where = (k) => (k === "borrow" ? ["PrismDesk", deployment.desk] : ["Prism", deployment.prism]);
  return <section className="ran"><h2 className="sub">What ran</h2><ol>{now.steps.map((x, i) => { const [name, to] = where(x.kind); return <li key={i}><span><b>{NAMES[x.kind]} {fmt(x.n, A.decimals)}</b><small>{name}.{x.kind}</small></span><span className="num soft small">{now.gas[i].toLocaleString("en-US")} gas</span><a className="ic" href={explorer("address", to)} target="_blank" rel="noreferrer" aria-label={`${name} on the explorer`}><Icon name="out" /></a></li>; })}</ol><p className="soft small num">Simulated on Elysium at block {now.block.toLocaleString("en-US")}. Nothing was sent.</p></section>;
}
