import { useState } from "react";
import { money } from "./chain.js";

const DAY = 864e5, label = (t) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// BEDROCK's daily price from Montra, with the chosen series' fixed price drawn across it.
export function PriceTile({ price, fixed }) {
  const [at, setAt] = useState(null), days = price?.days ?? [], usd = price?.usd;
  const pts = usd && days.length > 1 ? [...days.slice(0, -1), usd] : [], all = fixed ? [...pts, fixed] : pts, lo = Math.min(...all), hi = Math.max(...all), pad = (hi - lo) * 0.14 || 1;
  const x = (i) => (i / (pts.length - 1)) * 100, y = (v) => 100 - ((v - lo + pad) / (hi - lo + 2 * pad)) * 100, line = pts.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(v).toFixed(2)}`).join(""), i = at ?? pts.length - 1, when = (n) => Date.now() - (pts.length - 1 - n) * DAY;
  const move = (e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - b.left) / b.width) * (pts.length - 1))))); };
  return (
    <section className="tile price-tile" aria-label="BEDROCK price">
      <p>BEDROCK</p>
      <div className="figure"><strong className="num">{usd ? money(at == null ? usd : pts[at]) : "–"}</strong>{at != null ? <span className="chip">{label(when(at))}</span> : price?.change != null && <span className={`chip ${price.change < 0 ? "down" : "up"}`}>{price.change < 0 ? "−" : "+"}{Math.abs(price.change).toFixed(1)}%</span>}</div>
      {pts.length > 1 && <><div className="plot" onPointerMove={move} onPointerLeave={() => setAt(null)}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="plot-fill" d={`${line}L100 100L0 100Z`} />{fixed && <path className="plot-fixed" d={`M0 ${y(fixed)}H100`} />}<path className="plot-line" d={line} /></svg>
        {fixed && <span className="plot-tag num" style={{ top: `${y(fixed)}%` }}>{money(fixed)}</span>}
        <i style={{ left: `${x(i)}%`, top: `${y(pts[i])}%` }} />
      </div><div className="axis"><span>{label(when(0))}</span><span>Today</span></div></>}
    </section>
  );
}

// How the money divides between the two slices.
export function SplitTile({ title, safer, rise }) {
  const known = safer != null, total = known ? safer + rise : 0, share = total ? Math.round((safer / total) * 100) : 0;
  return (
    <section className="tile split-tile" aria-label={title}>
      <p>{title}</p><strong className="num">{known ? money(total) : "–"}</strong>
      <div className="stackbar" aria-hidden="true"><i style={{ flexGrow: total ? safer / total : 1, display: total && !safer ? "none" : undefined }} /><i style={{ flexGrow: total ? rise / total : 1, display: total && !rise ? "none" : undefined }} /></div>
      <dl><div><dt>Safer</dt><dd className="num"><small>{total ? `${share}%` : ""}</small>{known ? money(safer) : "–"}</dd></div><div><dt>Upside</dt><dd className="num"><small>{total ? `${100 - share}%` : ""}</small>{known ? money(rise) : "–"}</dd></div></dl>
    </section>
  );
}
