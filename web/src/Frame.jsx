import { useEffect, useRef } from "react";
import { explorer } from "./chain.js";
import { Mark } from "./Mark.jsx";

const NAV = [
  ["/", "Home", [""], <path d="M3.5 9 10 3.5 16.5 9v7a1 1 0 0 1-1 1h-3.2v-4.6H7.7V17H4.5a1 1 0 0 1-1-1Z" />],
  ["/proof", "Proof", ["proof"], <><path d="M10 2.8 16.4 5v4.6c0 3.7-2.6 6.3-6.4 7.6-3.800-1.300-6.400-3.900-6.400-7.600V5Z" /><path d="M10 2.8v14.4" /></>],
  ["/docs", "Docs", ["docs"], <><path d="M10 5.300C8.400 4 6 3.600 3 3.700v11.600c3-.1 5.400.3 7 1.600 1.600-1.300 4-1.700 7-1.600V3.700c-3-.1-5.400.3-7 1.600Z" /><path d="M10 5.300v11.600" /></>],
];

export function Header({ page, account }) {
  const bar = useRef(null), here = NAV.findIndex(([, , p]) => p.includes(page));
  useEffect(() => { // the glass highlight rests under the current page and follows the pointer
    const el = bar.current, links = [...el.querySelectorAll("a")];
    const to = (a) => { el.style.setProperty("--w", a ? `${a.offsetWidth}px` : "0px"); if (a) el.style.setProperty("--x", `${a.offsetLeft}px`); };
    const home = () => to(links[here]), over = (e) => { const a = e.target.closest("a"); if (a && e.pointerType === "mouse") to(a); }, ro = new ResizeObserver(home);
    home(); ro.observe(el); const t = setTimeout(() => el.classList.add("ready"), 120);
    el.addEventListener("pointerover", over); el.addEventListener("pointerleave", home);
    return () => { clearTimeout(t); ro.disconnect(); el.removeEventListener("pointerover", over); el.removeEventListener("pointerleave", home); };
  }, [here]);
  return (
    <header className="top">
      <a className="brand" href="/" aria-label="Prism home"><Mark size={28} /><span>Prism</span></a>
      <nav id="menu" className="glass" aria-label="Main" ref={bar}><i aria-hidden="true" />{NAV.map(([h, t, , icon], i) => <a key={h} href={h} aria-current={i === here ? "page" : undefined}><svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">{icon}</svg><span>{t}</span></a>)}</nav>
      <div className="top-end"><a className="btn" href="/app">{account ? "Dashboard" : "Open app"}</a></div>
    </header>
  );
}

const COLS = [
  ["App", [["/app", "Dashboard"], ["/try", "Try Prism"], ["/new", "New series"], ["/pool", "Combine slices"], ["/proof", "Proof of reserves"]]],
  ["Learn", [["/docs/get-started", "Getting started"], ["/docs/how-it-works", "How it works"], ["/docs/risks", "Risks"], ["/docs/faq", "FAQ"]]],
  ["Build", [["/docs/contracts", "Contracts"], ["/docs/settlement", "Settlement"], ["/docs/pooling", "Slices in composites"]]],
  ["Project", [["/security", "Security"], ["/terms", "Terms"], ["/privacy", "Privacy"]]],
];
export function Footer({ deployment }) {
  return (
    <footer><div className="wrap">
      <div className="foot-top">
        <div className="foot-brand"><Mark size={44} /><p>One basket, separated into less risk and more upside.</p></div>
        {COLS.map(([t, links]) => <nav key={t} aria-label={t}><h2>{t}</h2><ul>{links.map(([h, n]) => <li key={h}><a href={h}>{n}</a></li>)}{t === "Build" && deployment && <li><a href={explorer("address", deployment.prism)} target="_blank" rel="noreferrer">Explorer</a></li>}{t === "Project" && <><li><a href="https://x.com/prismslices" target="_blank" rel="noreferrer">X</a></li><li><a href="https://t.me/Prismslices_bot" target="_blank" rel="noreferrer">Telegram bot</a></li></>}</ul></nav>)}
      </div>
      <p className="foot-note"><span>Built on Elysium. Prism is independent of Montra.</span></p>
    </div></footer>
  );
}
