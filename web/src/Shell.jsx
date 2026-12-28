import { useEffect, useRef, useState } from "react";
import { BEDROCK, USDC, balanceOf, chain, chainOk, explain, explorer, fmt, pub, switchNetwork, walletName } from "./chain.js";
import { Glyph, Icon } from "./Glyph.jsx";
import { Mark } from "./Mark.jsx";

const short = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const RAIL = [["/app", "home", "Dashboard", ["app", "series", "new"]], ["/pool", "combine", "Combine", ["pool"]], ["/proof", "proof", "Proof of reserves", ["proof"]], ["/docs", "docs", "Docs", ["docs", "security", "terms", "privacy"]]];
const VIEWS = [["/app", "Overview"], ["/app/markets", "Markets"], ["/app/orders", "Orders"]];

// A small mirrored pattern drawn from the address, so an account is recognisable at a glance.
export function Avatar({ of, size = 32 }) {
  const bits = [...of.slice(2, 17)].map((c) => parseInt(c, 16) > 7);
  return <svg className="avatar" viewBox="-1.500 -1.500 8 8" width={size} height={size} aria-hidden="true"><rect x="-1.500" y="-1.500" width="8" height="8" />{bits.flatMap((on, i) => { const x = Math.floor(i / 5), y = i % 5; return on ? [...new Set([x, 4 - x])].map((cx) => <path key={`${cx}${y}`} d={`M${cx} ${y}h1.020v1.020h-1.020Z`} />) : []; })}</svg>;
}

export function Shell({ page, arg, account, deployment, onSignOut, children }) {
  const [open, setOpen] = useState(false), [right, setRight] = useState(true), [bad, setBad] = useState(null), path = `/${page}${arg ? `/${arg}` : ""}`;
  useEffect(() => { let on = true; const f = () => chainOk().then((x) => on && setRight(x)).catch(() => {}); f(); addEventListener("prism-network", f); return () => { on = false; removeEventListener("prism-network", f); }; }, [account]);
  const fix = async () => { setBad(null); try { await switchNetwork(); setRight(true); } catch (e) { setBad(explain(e)); } };
  return (
    <div className="shell">
      <header className="bar-top">
        <a className="brand" href="/" aria-label="Prism home"><Mark size={26} /><span>Prism</span></a>
        {["app", "series", "new"].includes(page) ? <nav className="views" aria-label="Dashboard views">{VIEWS.map(([h, t]) => <a key={h} href={h} aria-current={(path === h || (h === "/app" && page === "series") || (h === "/app/markets" && page === "new")) ? "page" : undefined}>{t}</a>)}</nav> : <span />}
        <button type="button" className="me" aria-haspopup="dialog" aria-label={`Profile, ${short(account)}`} onClick={() => setOpen(true)}><span className="num">{short(account)}</span><Avatar of={account} size={30} /></button>
      </header>
      <nav className="rail" aria-label="Main">
        {RAIL.map(([h, icon, name, on]) => <a key={h} href={h} aria-label={name} aria-current={on.includes(page) ? "page" : undefined} data-on={(!open && on.includes(page)) || undefined}><Icon name={icon} size={20} /><span aria-hidden="true">{name.split(" ")[0]}<em>{name.slice(name.split(" ")[0].length)}</em></span></a>)}
        <button type="button" aria-label="Profile" aria-haspopup="dialog" data-on={open || undefined} onClick={() => setOpen(true)}><Icon name="user" size={20} /><span aria-hidden="true">Profile</span></button>
        <i aria-hidden="true" /><button type="button" aria-label="Sign out" onClick={onSignOut}><Icon name="signout" size={20} /><span aria-hidden="true">Sign out</span></button>
      </nav>
      {!right && <div className="wrap"><p className="note net" role="alert">{bad ?? `Your wallet is on another network.`}<button type="button" onClick={fix}>Switch to {chain.name}</button></p></div>}
      {children}
      {["app", "series", "new"].includes(page) && <a className="tg" href="https://t.me/Prismslices_bot" target="_blank" rel="noreferrer" aria-label="Check your loan on Telegram"><Icon name="telegram" size={22} /><span aria-hidden="true">Check your loan on Telegram</span></a>}
      <Profile open={open} onClose={() => setOpen(false)} account={account} deployment={deployment} right={right} fix={fix} bad={bad} onSignOut={onSignOut} />
    </div>
  );
}

const TABS = [["account", "user", "Account"], ["network", "globe", "Network"], ["contracts", "code", "Contracts"], ["help", "help", "Help"]];
const Row = ({ name, children }) => <div><dt>{name}</dt><dd>{children}</dd></div>;
const Copy = ({ text, label }) => { const [done, setDone] = useState(false); return <button type="button" className="ic" aria-label={done ? "Copied" : label} onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {})}>{done ? <small>Copied</small> : <Icon name="copy" />}</button>; };
const Ext = ({ href, label }) => <a className="ic" href={href} target="_blank" rel="noreferrer" aria-label={label}><Icon name="out" /></a>;

function Profile({ open, onClose, account, deployment, right, fix, bad, onSignOut }) {
  const ref = useRef(null), [tab, setTab] = useState("account"), [held, setHeld] = useState(null), [block, setBlock] = useState(null);
  useEffect(() => { const el = ref.current; if (open && !el.open) { setTab("account"); el.showModal(); } else if (!open && el.open) el.close(); }, [open]);
  useEffect(() => {
    if (!open) return; let on = true; setHeld(null); setBlock(null);
    Promise.all([balanceOf(BEDROCK, account), balanceOf(USDC, account), pub.getBalance({ address: account })]).then((x) => on && setHeld(x)).catch(() => {});
    pub.getBlockNumber().then((x) => on && setBlock(x)).catch(() => {});
    return () => { on = false; };
  }, [open, account]);
  const out = <button type="button" className="leave" onClick={() => { onClose(); onSignOut(); }}><Icon name="signout" />Sign out</button>;
  return (
    <dialog ref={ref} className="profile" aria-labelledby="profile-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current || e.target.closest("a[href^='/']")) onClose(); }}>
      <div className="profile-in">
        <nav aria-label="Profile">{TABS.map(([k, icon, t]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}><Icon name={icon} />{t}</button>)}<span className="profile-mark"><Mark size={20} />Prism</span></nav>
        <section>
          <header><h2 id="profile-title">{TABS.find(([k]) => k === tab)[2]}</h2><button type="button" className="ic" aria-label="Close" onClick={onClose}><Icon name="close" /></button></header>
          {tab === "account" && <>
            <div className="who-am"><Avatar of={account} size={56} /><div><h3 className="num">{short(account)}</h3><p>{walletName()}</p></div><Copy text={account} label="Copy address" /><Ext href={explorer("address", account)} label="View on the explorer" /></div>
            <dl className="rows">{[["basket", "BEDROCK", 0, 18], ["coin", "USDC", 1, 6], ["gas", "HYPE", 2, 18]].map(([g, n, i, d]) => <Row key={n} name={<><Glyph kind={g} size={32} />{n}</>}><span className="num">{held ? fmt(held[i], d, 4) : "–"}</span></Row>)}</dl>
          </>}
          {tab === "network" && <><dl className="rows"><Row name="Network">{chain.name}</Row><Row name="Chain ID"><span className="num">{chain.id}</span></Row><Row name="Status">{right ? <span className="live">Connected</span> : <span className="no">Wrong network</span>}</Row><Row name="Latest block"><span className="num">{block ? block.toLocaleString("en-US") : "–"}</span></Row></dl>{!right && <button type="button" onClick={fix}>Switch to {chain.name}</button>}{bad && <p className="note bad">{bad}</p>}</>}
          {tab === "contracts" && deployment && <dl className="rows">{[["Engine", deployment.prism], ["Desk", deployment.desk], ["BEDROCK", BEDROCK], ["USDC", USDC]].map(([n, a]) => <Row key={n} name={n}><span className="num">{short(a)}</span><Copy text={a} label={`Copy ${n} address`} /><Ext href={explorer("address", a)} label={`${n} on the explorer`} /></Row>)}</dl>}
          {tab === "help" && <ul className="rows links">{[["/docs/get-started", "Getting started"], ["/docs/faq", "FAQ"], ["/docs/risks", "Risks"], ["/security", "Security"], ["/terms", "Terms"], ["/privacy", "Privacy"]].map(([h, t]) => <li key={h}><a href={h}>{t}<Icon name="out" size={16} /></a></li>)}</ul>}
          <footer>{out}</footer>
        </section>
      </div>
    </dialog>
  );
}
