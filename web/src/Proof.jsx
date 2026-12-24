import { useEffect, useState } from "react";
import { BEDROCK, USDC, explain, explorer, fmt, money, proof } from "./chain.js";
import { PHASE_NAME, describe } from "./ui.jsx";

const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`, eq = (a, b) => a.toLowerCase() === b.toLowerCase();
// Backing in hundredths of a percent, rounded down so a shortfall can never read as 100%.
const cover = (held, owed) => (owed === 0n ? null : Number((held * 10_000n) / owed));
const pct = (c) => `${(c / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
// How full the backing is, drawn as a gauge.
export const Ring = ({ of, size = 20 }) => <svg className="ring" data-state={of == null ? "none" : of >= 10_000 ? "full" : "short"} viewBox="0 0 20 20" width={size} height={size} aria-hidden="true"><circle cx="10" cy="10" r="7.5" pathLength="100" /><circle cx="10" cy="10" r="7.5" pathLength="100" strokeDasharray={`${Math.min(of ?? 0, 10_000) / 100} 100`} transform="rotate(-90 10 10)" /></svg>;
const lowest = (rows) => rows?.reduce((m, r) => { const c = cover(r.held, r.owed); return c == null ? m : m == null ? c : Math.min(m, c); }, null);

// What the engine owes beside what it holds, token by token.
export function Statement({ rows, bad, data, deployment }) {
  const all = lowest(rows);
  return (
    <div className="statement">
      <div className="st-head"><span><i className={bad ? "off" : ""} aria-hidden="true" />{data ? <>Block <b className="num">{data.block.toLocaleString("en-US")}</b></> : "Loading"}</span>{deployment && <a href={explorer("address", deployment.prism)} target="_blank" rel="noreferrer">Engine {short(deployment.prism)}</a>}</div>
      {bad ? <p className="st-note">Elysium isn't responding. Retrying.</p> : !rows ? <div className="skel" style={{ margin: 24 }} /> : <>
        <table><thead><tr><th scope="col">Asset</th><th scope="col">Owed</th><th scope="col">Held</th></tr></thead><tbody>{rows.map((r) => <tr key={r.token.address}><th scope="row">{r.token.symbol}</th><td className="num">{fmt(r.owed, r.token.decimals, 4)}</td><td className="num">{fmt(r.held, r.token.decimals, 4)}</td></tr>)}</tbody></table>
        <p className="st-sum"><span>Backing</span><b className={`num${all != null && all < 10_000 ? " no" : ""}`}><Ring of={all} size={24} />{all == null ? "No open positions" : pct(all)}</b></p></>}
    </div>
  );
}

export default function Proof({ app }) {
  const { data, deployment, price } = app, [rows, setRows] = useState(null), [bad, setBad] = useState(null);
  const load = () => { setBad(null); proof(deployment, data).then(setRows).catch((e) => setBad(explain(e))); };
  useEffect(load, [data]);
  const all = lowest(rows), open = data.series.filter((s) => s.phase === "open").length;
  // only tokens with a price we can read; anything else is left out of the total and said so
  const worth = (r) => (eq(r.token.address, USDC) ? 1 : eq(r.token.address, BEDROCK) ? price?.usd : null), priced = rows?.filter((r) => r.owed > 0n);
  const total = priced?.every((r) => worth(r)) ? money(priced.reduce((n, r) => n + (Number(r.owed) / 10 ** r.token.decimals) * worth(r), 0)) : "–";
  return (
    <div className="wrap page" style={{ maxWidth: 920 }}>
      <h1 style={{ fontSize: "2.6rem" }}>Proof of reserves</h1>
      <dl className="stats">
        <div><dt>Backing</dt><dd className={`num${all != null && all < 10_000 ? " no" : ""}`}>{all == null ? "–" : <><Ring of={all} size={26} />{pct(all)}</>}</dd></div>
        <div><dt>Value locked</dt><dd className="num">{rows ? total : "–"}</dd></div>
        <div><dt>Open series</dt><dd className="num">{open}</dd></div>
      </dl>
      {bad && <p className="note bad">{bad} <button type="button" className="quiet" onClick={load}>Try again</button></p>}
      <Statement rows={rows} bad={Boolean(bad)} data={data} deployment={deployment} />
      {data.series.length > 0 && <><h2 className="sub">Reserves by series</h2>
        <div className="card scroll flush"><table className="grid"><thead><tr><th scope="col">Series</th><th scope="col">Locked</th><th scope="col">Upside supply</th><th scope="col">Backing</th></tr></thead><tbody>
          {data.series.map((s) => { const c = s.phase === "open" ? cover(s.locked, s.riseSupply) : null; return <tr key={s.id}><th scope="row"><a href={`/series/${s.id}`}>{describe(s).title}</a><small>{describe(s).date}</small></th><td className="num">{fmt(s.locked, s.assetToken.decimals, 6)} {s.assetToken.symbol}</td><td className="num">{fmt(s.riseSupply, s.assetToken.decimals, 6)}</td><td className={`num${c != null && c < 10_000 ? " no" : ""}`}>{s.phase !== "open" ? <span className={`tag ${s.phase}`}>{PHASE_NAME[s.phase]}</span> : c == null ? "–" : <span className="with"><Ring of={c} size={16} />{pct(c)}</span>}</td></tr>; })}
        </tbody></table></div></>}
      <h2 className="sub">Contracts</h2>
      <div className="card flush"><ul className="contracts">{[["Engine", deployment.prism], ["Desk", deployment.desk]].map(([n, a]) => <li key={n}><a href={explorer("address", a)} target="_blank" rel="noreferrer"><b>{n}</b><span className="num"><span className="full">{a}</span><span className="cut">{short(a)}</span></span><svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M7 5h8v8M15 5 5 15" /></svg></a></li>)}</ul></div>
    </div>
  );
}
