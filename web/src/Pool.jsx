import { useState } from "react";
import { explorer, fmt, makeBasket, parse } from "./chain.js";
import { Act, Amount, Facts, describe } from "./ui.jsx";

export default function Pool({ app }) {
  const { data, account, act } = app, [amounts, setAmounts] = useState({}), [name, setName] = useState("Prism Floor"), [symbol, setSymbol] = useState("FLOOR");
  const mine = data.series.filter((s) => s.phase === "open").flatMap((s) => [["Safer", s.safer, s.mineSafer], [s.insurance ? "Cover" : "Upside", s.rise, s.mineRise]].filter(([, , b]) => b >= s.unit / 1_000_000n).map(([side, address, held]) => ({ side, address, held, s, d: describe(s) })));
  const legs = mine.map((m) => ({ ...m, units: parse(amounts[m.address] ?? "", m.s.assetToken.decimals) ?? 0n })).filter((m) => m.units > 0n);
  const over = legs.find((l) => l.units > l.held), thin = legs.find((l) => l.units < 1_000_000n);
  return (
    <>
      {!account ? <Act {...act}>Connect</Act> : mine.length === 0 ? <p className="soft">No slices to combine yet.</p> : <>
          <p className="label">Per share</p>
          {mine.map((m) => <Amount key={m.address} label={`${m.side}: ${m.d.title}, ${m.d.date}`} value={amounts[m.address] ?? ""} onChange={(v) => setAmounts({ ...amounts, [m.address]: v })} symbol="slices" hint={`Balance ${fmt(m.held, m.s.assetToken.decimals)}`} />)}
          <div className="field"><label htmlFor="n">Name</label><input id="n" type="text" autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label htmlFor="y">Symbol</label><input id="y" type="text" autoComplete="off" value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} /></div>
          {over && <p className="note bad">Not enough slices.</p>}{thin && <p className="note bad">Amount is below Montra's minimum.</p>}
          <Facts rows={[["You receive", `0.999 ${symbol.trim() || "shares"}`], ["Locked by Montra", "0.001"]]} />
          <Act {...act} disabled={!legs.length || over || thin || !name.trim() || !symbol.trim()} done={(r) => <>Your composite is live at <a className="num" href={explorer("address", r.address)} target="_blank" rel="noreferrer">{r.address?.slice(0, 8)}…{r.address?.slice(-4)}</a>.</>} run={async (say) => { const r = await app.after(makeBasket(account, name.trim(), symbol.trim(), legs, say)); setAmounts({}); return r; }}>Create composite</Act>
        </>}
    </>
  );
}
