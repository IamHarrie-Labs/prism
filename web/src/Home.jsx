import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { explorer, money, proof } from "./chain.js";
import Film from "./Film.jsx";
import { Coins, Slab } from "./Iso.jsx";
import { BASE, Mark, TOP } from "./Mark.jsx";
import { calm, Reveal, ScrollText, useScrub } from "./motion.jsx";
import { Statement } from "./Proof.jsx";

const Stone = lazy(() => import("./Stone.jsx"));

export default function Home({ price, deployment, data }) {
  return <><Hero now={price?.usd ?? 10.4} live={Boolean(price?.usd)} /><Ticker price={price} deployment={deployment} data={data} /><Opening /><Uses /><Cut /><Settle /><Layers /><Evidence deployment={deployment} data={data} /><Questions /><Close /></>;
}

// ------------------------------------------------------------------- hero

function Hero({ now, live }) {
  const level = 8, safer = Math.min(now, level), rise = Math.max(0, now - level);
  return (
    <section className="hero">
      <div className="hero-copy wrap">
        <h1>Split a basket by risk.</h1>
        <p className="lead">Prism separates a Montra composite into two tokens: one with less risk, and one with more of the upside.</p>
        <div className="row"><a className="btn" href="/app">Open the app</a><a className="btn quiet" href="/docs">Read the docs</a></div>
      </div>
      <Suspense fallback={<div className="stone" />}>
        <Stone skew={0.42} unit={0.27} gap={0.66} view={7.7} label={`One basket worth ${money(now)}, split into a safer slice worth ${money(safer)} and an upside slice worth ${money(rise)}.`}
          slabs={[{ tone: "safe", from: 0, to: safer, name: "Safer slice", value: money(safer) }, { tone: "rise", from: safer, to: now, name: "Upside slice", value: money(rise) }]} />
      </Suspense>
      <p className="hint wrap">One BEDROCK at {live ? "today's price" : "an example price"} of {money(now)}, split at $8</p>
    </section>
  );
}

function Ticker({ price, deployment, data }) {
  const facts = [
    ["Network", "Elysium"], ["Latest block", data ? data.block.toLocaleString("en-US") : "Reading"], ["BEDROCK", price?.usd ? money(price.usd) : "Reading"],
    ["Series open", data ? data.series.filter((s) => s.phase === "open").length : "Reading"], ["Prism fee", "None"], ["Admin keys", "None"], ["Price feeds", "None"],
    ["Engine", deployment ? <a href={explorer("address", deployment.prism)} target="_blank" rel="noreferrer">{deployment.prism.slice(0, 6)}…{deployment.prism.slice(-4)}</a> : "Reading"],
  ];
  const Run = (p) => <dl {...p}>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="num">{v}</dd></div>)}</dl>;
  return <section className="ticker" aria-label="Prism on Elysium"><div><Run /><Run aria-hidden="true" inert /></div></section>;
}

// ------------------------------------ the mark opens and the words come through

function Opening() {
  const ref = useScrub();
  return (
    <section className="opening" ref={ref}><div className="stage">
      <svg className="giant" viewBox="0 0 128 128" aria-hidden="true"><path className="half-a" d={TOP} /><path className="half-b" d={BASE} /></svg>
      <ScrollText parts={[["Take one basket and choose a price."], ["The safer slice has the first claim on its value, up to that price,", "safe"], ["and the upside slice receives what remains.", "rise"], ["Together they are still the whole basket, so you can recombine them any time before the end date."]]} />
    </div></section>
  );
}

// ------------------------------------------------------------------ uses

const USES = [
  { name: "Borrow", tint: "#dfe7f8", text: "Sell the safer slice to a lender and you have cash today. If you pay the fixed price before the end date, the basket is yours again.", pic: <><Slab x={92} y={176} tone="safe" /><Slab x={124} y={98} tone="rise" /><Coins x={206} y={184} n={4} /></> },
  { name: "Earn", tint: "#efe6cf", text: "Buy the safer slice for less than its fixed price. If the basket ends above that price, you collect it in full.", pic: <><Slab y={178} h={54} tone="safe" /><Slab y={122} h={14} tone="coin" /></> },
  { name: "Upside", tint: "#f6dfd4", text: "For every dollar the basket ends above the fixed price, you gain a dollar. What you paid is the most you can lose.", pic: <><Slab y={186} h={34} ghost /><Slab y={148} h={26} tone="rise" /><Slab y={116} h={26} tone="rise" /><Slab y={84} h={26} tone="rise" /></> },
  { name: "Cover", tint: "#dfe8de", text: "Agree on a price today. If the basket falls, you can exchange it for dollars that have been locked since the first day.", pic: <><Slab y={176} h={66} ghost /><Coins x={130} y={184} n={7} r={40} /></> },
  { name: "Combine", tint: "#e6e0ec", text: "Slices are tokens too. Place several in a new Montra composite, and you can hold them all as one.", pic: <><Slab x={86} y={184} w={46} h={40} tone="safe" /><Slab x={174} y={184} w={46} h={40} tone="coin" /><Slab x={130} y={120} w={46} h={40} tone="rise" /></> },
];
function Uses() {
  const n = USES.length, [at, setAt] = useState(0), box = useRef(null), hold = useRef(false), last = useRef(0), touch = useRef(null), u = USES[at];
  const show = (i) => { last.current = performance.now(); setAt((i + n) % n); };
  useEffect(() => { // the deck deals itself while it is on screen and nobody is pointing at it
    if (calm()) return;
    let seen = false; const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.4 }); io.observe(box.current);
    const t = setInterval(() => { if (seen && !hold.current && performance.now() - last.current > 3400) { last.current = performance.now(); setAt((x) => (x + 1) % n); } }, 200);
    return () => { io.disconnect(); clearInterval(t); };
  }, [n]);
  const over = (e) => { // cards slide under a still pointer, so only a moving one may choose
    if (e.pointerType !== "mouse" || (!e.movementX && !e.movementY) || performance.now() - last.current < 650) return;
    const card = e.target.closest("[data-i]"); if (card && +card.dataset.i !== at) show(+card.dataset.i);
  };
  return (
    <section className="band uses" ref={box} onPointerEnter={() => { hold.current = true; }} onPointerLeave={() => { hold.current = false; }} onFocus={() => { hold.current = true; }} onBlur={() => { hold.current = false; }}>
      <div className="wrap head mid"><h2>What a slice makes possible</h2></div>
      <div className="fan" onPointerMove={over} onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 40) show(at + (d < 0 ? 1 : -1)); }}>
        {USES.map((c, i) => { let o = (i - at + n) % n; if (o > n / 2) o -= n; return (
          <button type="button" key={c.name} data-i={i} className="fan-card" aria-pressed={i === at} style={{ "--o": o, "--a": Math.abs(o), "--t": c.tint, zIndex: 9 - Math.abs(o) }} onClick={() => show(i)}>
            <svg viewBox="0 0 260 240" aria-hidden="true">{c.pic}</svg><b>{c.name}</b>
          </button>); })}
      </div>
      <div className="fan-say wrap" key={at}><p>{u.text}</p></div>
    </section>
  );
}

const Cut = () => (
  <section className="band wrap">
    <div className="head mid"><h2>One basket, four endings</h2><p>The split stays fixed. Only the final price decides what each slice receives.</p></div>
    <Film />
  </section>
);

// -------------------------------------------------------------- settlement

const STAGES = [
  { art: "moss", title: "A basket is locked", text: "The contract holds one BEDROCK and issues two tokens in return, a safer slice and an upside slice. Each can be sent, sold or placed inside another composite." },
  { art: "clay", title: "The upside slice may buy early", text: "Until the end date, anyone holding an upside slice can pay the fixed price and take a basket out. That payment is kept for the safer slice." },
  { art: "dusk", title: "What remains is auctioned", text: "Baskets still locked at the end date are sold over 24 hours. The price starts high and falls towards the fixed price until someone chooses to buy." },
  { art: "sand", title: "Each holder collects", text: "The safer slice collects the fixed price, or any baskets that nobody bought. The upside slice collects what the auction earned above that price. There is no deadline." },
];
const Settle = () => (
  <section className="band"><div className="wrap">
    <div className="head mid"><h2>From lock to payout</h2></div>
    <ol className="stack">{STAGES.map((s, i) => <li key={s.title} style={{ "--i": i }}><div className="stack-copy"><span className="num">{i + 1}</span><div><h3>{s.title}</h3><p>{s.text}</p></div></div><div className="stack-pic" style={{ backgroundImage: `url(/art/${s.art}.webp)` }} aria-hidden="true"><Mark size={170} /></div></li>)}</ol>
  </div></section>
);

// ------------------------------------------------------------------ layers

const LINE = [["safe", "First to be paid", "Receives the first $6 of the basket's value. It is the last to lose, and in exchange it gives up the most upside."], ["mid", "Second", "Receives the next $6, but only after the first holder has been paid."], ["rise", "Last", "Receives everything above $12. It has the most to gain, and it is the first to lose."]];
const ENDS = [4, 9, 18].map((v) => [v, { safe: Math.min(v, 6), mid: Math.min(6, Math.max(0, v - 6)), rise: Math.max(0, v - 12) }]);
const Layers = () => (
  <section className="band wrap">
    <div className="head mid"><h2>Choose the order of payment</h2><p>A safer slice can itself be split. The same basket then pays three holders in turn, and each accepts a different amount of risk.</p></div>
    <Reveal className="order">
      <ul className="order-key">{LINE.map(([tone, name, text]) => <li key={tone} data-tone={tone}><h3>{name}</h3><p>{text}</p></li>)}</ul>
      <div className="towers" role="img" aria-label={ENDS.map(([v, p]) => `If the basket ends at $${v}, the first holder gets $${p.safe}, the second $${p.mid} and the last $${p.rise}.`).join(" ")}>
        {ENDS.map(([v, p]) => <div key={v} className="tower"><div className="tower-in" style={{ "--v": v }}>{["rise", "mid", "safe"].map((k) => p[k] > 0 && <span key={k} data-tone={k} className="num" style={{ flexGrow: p[k] }}>${p[k]}</span>)}</div><p><small>Basket ends at</small><b className="num">${v}</b></p></div>)}
      </div>
    </Reveal>
  </section>
);

// ----------------------------------------------------------------- backing

function Evidence({ deployment, data }) {
  const [rows, setRows] = useState(null), [bad, setBad] = useState(false);
  useEffect(() => { if (deployment && data) proof(deployment, data).then((r) => { setRows(r); setBad(false); }).catch(() => setBad(true)); }, [deployment, data]);
  return (
    <section className="band wrap">
      <div className="head mid"><h2>You don't have to trust us</h2><p>Your browser reads what Prism holds and what it owes directly from Elysium.</p></div>
      <div className="evidence" style={{ backgroundImage: "url(/art/dusk.webp)" }}><Statement rows={rows} bad={bad} data={data} deployment={deployment} /></div>
      <dl className="points">
        <div><dt>No owner</dt><dd>Nobody, including us, can pause the contracts, change them or take what they hold.</dd></div>
        <div><dt>No price feed</dt><dd>The closing price comes from bidders, so there is no feed that could be manipulated.</dd></div>
        <div><dt>No fee</dt><dd>You pay for network gas. Nothing goes to us.</dd></div>
      </dl>
    </section>
  );
}

export const FAQ = [
  ["Can I be liquidated?", "No. There is no loan balance to fall behind on. In the worst case, the end date passes and your basket goes to auction, and you still keep the cash you received."],
  ["Is the safer slice safe?", "It carries less risk than the basket, but the safer slice can still lose money. If the basket ends below the fixed price, you receive the basket, which is then worth less."],
  ["Who sets the price at the end?", "The bidders do. The remaining baskets are sold in a 24-hour auction, with a price that falls towards the fixed price. Prism never consults a price feed."],
  ["What if nobody bids?", "Unsold baskets go to the holders of the safer slice, and the upside slice receives nothing from them. If your upside slice is valuable, buy the basket before the end date."],
  ["What does Prism charge?", "Nothing. You pay network gas in HYPE, and Montra has its own costs when you buy or open a composite there."],
  ["Is Prism part of Montra?", "No. Prism is an independent project that builds on Montra's public contracts."],
];
// On a mouse the question slides up and its answer scrolls in underneath, inside a row whose height never changes.
function Questions() {
  const [on, setOn] = useState(-1);
  return (
    <section className="band wrap asks">
      <div className="head mid"><h2>Reasonable questions</h2></div>
      <ul onPointerLeave={(e) => e.pointerType === "mouse" && setOn(-1)}>{FAQ.slice(0, 5).map(([q, a], i) => (
        <li key={q} className={i === on ? "on" : ""} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(i)}>
          <h3><button type="button" aria-expanded={i === on} aria-controls={`a${i}`} onClick={(e) => setOn(i === on && e.nativeEvent.pointerType !== "mouse" ? -1 : i)}>{q}</button></h3><i aria-hidden="true" />
          <div id={`a${i}`} className="answer" aria-hidden={i !== on}><p>{a.split(" ").map((w, j) => <span key={j} style={{ "--j": j }}>{w} </span>)}</p></div>
        </li>))}</ul>
    </section>
  );
}

const Close = () => (
  <section className="close" style={{ backgroundImage: "url(/art/night.webp)" }}><div className="wrap">
    <h2>Begin with a small experiment.</h2>
    <p>Half a BEDROCK is enough to see how the two slices behave. While you hold both, you can rejoin them any time before the end date.</p>
    <div className="row"><a className="btn light" href="/app">Open the app</a><a className="btn ghost" href="/docs/get-started">Getting started</a></div>
  </div></section>
);
