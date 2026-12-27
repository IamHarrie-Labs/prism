import { useEffect, useState } from "react";
import { LOCAL, chain, connect, explain, wallets } from "./chain.js";
import { Icon } from "./Glyph.jsx";
import { Mark } from "./Mark.jsx";

// The door to the app: nothing behind it renders until a wallet is connected.
export default function Gate({ onAccount }) {
  const [list, setList] = useState(wallets), [busy, setBusy] = useState(null), [bad, setBad] = useState(null), phone = matchMedia("(pointer: coarse)").matches;
  useEffect(() => { const f = () => setList(wallets()); f(); addEventListener("prism-wallets", f); return () => removeEventListener("prism-wallets", f); }, []);
  const pick = async (w) => { setBad(null); setBusy(w.id); try { onAccount(await connect(w.id)); } catch (e) { setBad(explain(e)); setBusy(null); } };
  return (
    <div className="gate">
      <a className="gate-back" href="/"><Icon name="back" />Home</a>
      <section>
        <Mark size={52} /><h1>Connect to Prism</h1><p className="soft">{chain.name} network</p>
        {list.length ? <ul className="wallet-list">{list.map((w) => <li key={w.id}><button type="button" className="quiet" disabled={Boolean(busy)} onClick={() => pick(w)}>{w.icon?.startsWith("data:image/") ? <img src={w.icon} alt="" width="30" height="30" /> : <span className="no-icon" aria-hidden="true"><Icon name="lock" size={16} /></span>}{w.name}<small>{busy === w.id ? "Check your wallet" : <Icon name="out" size={16} />}</small></button></li>)}</ul>
          : phone ? <a className="btn wide" href={`https://metamask.app.link/dapp/${location.host}${location.pathname}`}>Open in MetaMask</a>
          : <><p className="soft">No wallet found in this browser.</p><div className="wallet-row"><a className="btn" href="https://metamask.io/download/" target="_blank" rel="noreferrer">Get MetaMask</a><a className="btn quiet" href="https://rabby.io/" target="_blank" rel="noreferrer">Get Rabby</a></div></>}
        <a className="btn quiet wide" href="/try">Try without a wallet</a>
        {bad && <p className="note bad" role="alert">{bad}</p>}
        <p className="hint">{LOCAL ? "Test copy. Nothing here is real money." : <>By connecting you accept the <a href="/terms">Terms</a> and <a href="/docs/risks">Risks</a>.</>}</p>
      </section>
    </div>
  );
}
