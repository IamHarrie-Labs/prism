import { useLayoutEffect, useRef, useState } from "react";
import { chain, day, explain, explorer, fmt, LOCAL } from "./chain.js";
import { Icon } from "./Glyph.jsx";

const dollars = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
// What a series is, in words. Insurance locks dollars and names its price as baskets per dollar.
export function describe(s) {
  const perAsset = Number(s.strike) / 10 ** s.cashToken.decimals;
  if (s.insurance) {
    const at = 1 / perAsset;
    return { title: `${s.cashToken.symbol} cover at ${dollars(at)}`, level: at, price: dollars(at), date: day(s.expiry), of: s.cashToken.symbol };
  }
  const usd = s.cashToken.symbol === "USDC", price = usd ? dollars(perAsset) : `${+perAsset.toFixed(6)} ${s.cashToken.symbol}`;
  return { title: `${s.assetToken.symbol} at ${price}`, level: perAsset, price, date: day(s.expiry), of: s.assetToken.symbol };
}
export const PHASE_NAME = { open: "Open", auction: "Auction on", settled: "Settled" };

export function Amount({ label, value, onChange, symbol, hint, max, onMax, error }) {
  const id = `a${label.replace(/\W/g, "")}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="unit">
        <input id={id} type="text" inputMode="decimal" autoComplete="off" placeholder="0" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} aria-describedby={`${id}h`} />
        <span>{symbol}</span>
      </div>
      <p className="hint" id={`${id}h`}>
        {error ? <span className="no">{error}</span> : hint}
        {max != null && <> {hint && "· "}<button type="button" onClick={onMax} style={{ all: "unset", cursor: "pointer", textDecoration: "underline", color: "var(--ink)", padding: "6px 0" }}>Max {max}</button></>}
      </p>
    </div>
  );
}
export const Facts = ({ rows }) => <dl className="facts">{rows.filter(Boolean).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

// What a finished write leaves behind: "Order placed. 0.5 safer at $7.75" becomes a title and a detail.
export function Receipt({ good, hash }) {
  const cut = good.indexOf(". "), title = (cut < 0 ? good : good.slice(0, cut)).replace(/\.$/, ""), detail = cut < 0 ? null : good.slice(cut + 2).replace(/\.$/, "");
  return <div className="receipt"><p><b>{title}</b>{detail && <small>{detail}</small>}</p>{hash && !LOCAL && <a href={explorer("tx", hash)} target="_blank" rel="noreferrer">Receipt<Icon name="out" size={14} /></a>}</div>;
}

// One button that runs a write, says what is happening, and reports the result.
export function Act({ children, run, disabled, done = "Done.", account, onConnect, quiet }) {
  const [say, setSay] = useState(null), [out, setOut] = useState(null), alive = useRef(true);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  if (!account) return <button type="button" className="wide" onClick={onConnect}>Connect wallet</button>;
  const go = async () => {
    setOut(null); setSay("Preparing");
    try { const r = await run((m) => alive.current && setSay(m)); const good = { good: typeof done === "function" ? done(r) : done, hash: r?.hash };
      // a filled offer disappears with its button, so the page shows the result instead
      if (alive.current) setOut(good); else dispatchEvent(new CustomEvent("prism-done", { detail: good })); }
    catch (e) { if (alive.current) setOut({ bad: explain(e) }); }
    if (alive.current) setSay(null);
  };
  return (
    <>
      <button type="button" className={quiet ? "quiet wide" : "wide"} disabled={disabled || Boolean(say)} onClick={go}>{say ?? children}</button>
      <div aria-live="polite">
        {out?.good && <Receipt {...out} />}
        {out?.bad && <p className="note bad">{out.bad}</p>}
      </div>
    </>
  );
}
export const Arrow = () => <svg className="arrow" viewBox="0 0 20 20" width="16" height="16" role="img" aria-label="for"><path d="M3.500 10h13M12 5.500l4.500 4.500-4.500 4.500" /></svg>;
export const Mix = ({ parts }) => { const shown = parts.filter(([v]) => v > 0n); return shown.length ? shown.map(([v, t]) => `${fmt(v, t.decimals)} ${t.symbol}`).join(" + ") : "nothing"; };
export { chain };
