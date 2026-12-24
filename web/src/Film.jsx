import { useEffect, useRef, useState } from "react";
import { money } from "./chain.js";
import { calm } from "./motion.jsx";
import { Mark } from "./Mark.jsx";

// A short film in a Mac window: one basket, four endings. It plays by itself while it is on screen.
const START = 10, TOP = 16, DRAW = 3200, HOLD = 3400;
export const SCENES = [
  { name: "It goes up", level: 8, end: 14, text: "Suppose you lock a $10 basket and fix the price at $8. It ends at $14, so the safer slice receives $8 and the upside slice receives the remaining $6." },
  { name: "It barely moves", level: 8, end: 9, text: "Now suppose the basket ends at $9. The safer slice still receives its full $8, which leaves $1 for the upside slice." },
  { name: "It falls hard", level: 8, end: 5, text: "Suppose instead that it falls to $5. The safer slice receives the basket itself, now worth $5, and the upside slice receives nothing." },
  { name: "A lower price", level: 4, end: 5, text: "With the price fixed at $4, the same fall ends differently. The safer slice is paid in full, and $1 remains for the upside slice." },
];
const X = (t) => 8 + t * 544, Y = (v) => 286 - (v / TOP) * 270;
const at = (s, t) => START + (s.end - START) * t * t * (3 - 2 * t) + Math.sin(t * Math.PI) * (Math.sin(t * 17) * 0.75 + Math.sin(t * 31 + 1) * 0.35);

export default function Film() {
  const box = useRef(null), clock = useRef(0), [{ k, t }, set] = useState({ k: 0, t: 0 });
  useEffect(() => {
    if (calm()) { set((x) => ({ ...x, t: 1 })); return; }
    let frame = 0, last = 0, seen = false;
    const run = (now) => {
      if (last) clock.current += Math.min(60, now - last); last = now;
      if (clock.current > DRAW + HOLD) { clock.current = 0; set((x) => ({ k: (x.k + 1) % SCENES.length, t: 0 })); } else set((x) => ({ k: x.k, t: clock.current / DRAW }));
      frame = seen ? requestAnimationFrame(run) : 0;
    };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; last = 0; if (seen && !frame) frame = requestAnimationFrame(run); }, { threshold: 0.35 });
    io.observe(box.current); return () => { io.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  const go = (i) => { clock.current = 0; set({ k: i, t: calm() ? 1 : 0 }); };
  const s = SCENES[k], d = Math.min(1, t), v = at(s, d), safer = Math.min(v, s.level), rise = Math.max(0, v - s.level), n = Math.max(1, Math.round(d * 120));
  const line = Array.from({ length: n + 1 }, (_, i) => `${X((i / n) * d).toFixed(1)} ${Y(at(s, (i / n) * d)).toFixed(1)}`).join("L");
  return (
    <div className="film" ref={box}>
      <div className="mac" role="img" aria-label={s.text}>
          <div className="bar"><span className="dots"><i /><i /><i /></span><span className="bar-name"><Mark size={15} />Prism</span><span>Example prices</span></div>
          <div className="film-body">
            <div className="chart">
              <p><small>Basket price</small><b className="num">{money(v)}</b></p>
              <div className="plot"><svg viewBox="0 0 560 300" preserveAspectRatio="none">
                <rect x="8" width="544" y={Y(s.level)} height={286 - Y(s.level)} className="zone" />
                <path d={`M${line}L${X(d)} 286L8 286Z`} className="under" /><path d={`M8 ${Y(s.level)}H552`} className="level" /><path d={`M${line}`} className="price" />
              </svg>
              <i className="tip" style={{ left: `${X(d) / 5.6}%`, top: `${Y(v) / 3}%` }} />
              <span className="level-name num" style={{ top: `${Y(s.level) / 3}%` }}>Fixed price {money(s.level)}</span></div>
              <div className="axis"><span>Today</span><span>End date</span></div>
            </div>
            <div className="pays">
              <div><small>Upside slice</small><b className="num rise">{money(rise)}</b><i style={{ "--h": rise / 8, "--c": "var(--rise-fill)" }} /></div>
              <div><small>Safer slice</small><b className="num safe">{money(safer)}</b><i style={{ "--h": safer / 8, "--c": "var(--safe)" }} /></div>
            </div>
          </div>
      </div>
      <p className="film-say" key={k}>{s.text}</p>
      <div className="reel" role="group" aria-label="Choose an ending">
        {SCENES.map((x, i) => <button key={x.name} type="button" aria-pressed={i === k} onClick={() => go(i)}>{x.name}<i style={{ "--f": i === k ? Math.min(1, (t * DRAW) / (DRAW + HOLD)) : 0 }} /></button>)}
      </div>
    </div>
  );
}
