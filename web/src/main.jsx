import { StrictMode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "./style.css";
import { LOCAL, bedrockPrice, deployAll, disconnect, explain, explorer, findDeployment, loadAll, onWalletChange, restore } from "./chain.js";
import { Act } from "./ui.jsx";
import Gate from "./Gate.jsx";
import { Shell } from "./Shell.jsx";
import Home from "./Home.jsx";
import Dashboard from "./Dashboard.jsx";
import Proof from "./Proof.jsx";
import { Footer, Header } from "./Frame.jsx";
import Docs, { docTitle } from "./Docs.jsx";
import Legal, { LEGAL } from "./Legal.jsx";

// Real addresses, so every page can be linked, shared and bookmarked. Older #/ links still arrive.
const fromHash = () => { if (location.hash.startsWith("#/")) history.replaceState(null, "", location.hash.slice(1)); };
fromHash();
const useRoute = () => {
  const [path, set] = useState(location.pathname);
  useEffect(() => {
    const sync = () => set(location.pathname);
    const click = (e) => {
      const a = e.target.closest?.("a[href^='/']");
      if (!a || a.target || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); history.pushState(null, "", a.getAttribute("href")); sync(); scrollTo({ top: 0, behavior: "instant" });
      document.getElementById("main")?.focus({ preventScroll: true });
    };
    const old = () => { fromHash(); sync(); };
    addEventListener("popstate", sync); addEventListener("hashchange", old); document.addEventListener("click", click);
    return () => { removeEventListener("popstate", sync); removeEventListener("hashchange", old); document.removeEventListener("click", click); };
  }, []);
  return path.split("/").filter(Boolean);
};
const go = (to) => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); scrollTo({ top: 0, behavior: "instant" }); };
const TITLES = { "": "Prism: split a basket by risk", app: "Dashboard", series: "Dashboard", new: "New series", pool: "Combine slices", proof: "Proof of reserves", docs: "Docs", security: "Security", terms: "Terms", privacy: "Privacy" };

const VIEW = { markets: "Markets", orders: "Orders" }, GATED = ["app", "series", "new", "pool"];
let sessionDeploy = false;
function App() {
  const [page = "", arg] = useRoute();
  useEffect(() => { document.title = page ? `${page === "docs" ? docTitle(arg) : page === "app" && VIEW[arg] ? VIEW[arg] : TITLES[page] ?? "Page not found"} · Prism` : TITLES[""]; }, [page, arg]);
  const [deployment, setDeployment] = useState(undefined), [account, setAccount] = useState(null), [data, setData] = useState(null), [price, setPrice] = useState(null), [bad, setBad] = useState(null), [ready, setReady] = useState(false), [news, setNews] = useState(null);
  useEffect(() => { const f = (e) => setNews(e.detail); addEventListener("prism-done", f); return () => removeEventListener("prism-done", f); }, []);
  useEffect(() => setNews(null), [page, arg]);
  useEffect(() => { if (!news) return; const t = setTimeout(() => setNews(null), 9000); return () => clearTimeout(t); }, [news]);
  useEffect(() => { findDeployment().then(setDeployment); onWalletChange(setAccount); restore().then((a) => a && setAccount(a)).catch(() => {}).finally(() => setReady(true)); }, []);
  useEffect(() => { const f = () => document.visibilityState === "visible" && bedrockPrice().then(setPrice).catch(() => {}); f(); const t = setInterval(f, 60_000); return () => clearInterval(t); }, []);
  const turn = useRef(0), shown = useRef(0), refresh = useCallback(async () => { if (!deployment) return; const mine = ++turn.current; try { const next = await loadAll(deployment, account); if (mine < shown.current) return; shown.current = mine; // never replace a newer read with an older one
    /* commit now, so a button knows whether it is still on the page */ flushSync(() => { setData(next); setBad(null); }); } catch (e) { if (mine === turn.current) setBad(explain(e)); } }, [deployment, account]);
  useEffect(() => { refresh(); const t = setInterval(() => document.visibilityState === "visible" && refresh(), 20_000); return () => clearInterval(t); }, [refresh]);
  const onConnect = useCallback(() => go("/app"), []), signOut = useCallback(async () => { await disconnect(); go("/"); setAccount(null); }, []);
  const app = useMemo(() => ({ deployment, account, data, price, refresh, act: { account, onConnect }, after: async (p) => { const r = await p; await refresh(); return r; } }), [deployment, account, data, price, refresh, onConnect]);

  const canDeploy = LOCAL || deployment === null || sessionDeploy; // a live site has nothing to deploy
  let view;
  if (page && !ready) view = null;
  else if (!account && (GATED.includes(page) || (page === "deploy" && canDeploy))) view = <Gate onAccount={setAccount} />;
  else if (!page) view = <Home price={price} deployment={deployment} data={data} />;
  else if (page === "docs") view = <Docs slug={arg} deployment={deployment} />;
  else if (LEGAL[page]) view = <Legal page={page} deployment={deployment} />;
  else if (page === "deploy" && canDeploy) view = <Deploy account={account} onConnect={onConnect} deployment={deployment} onDone={(d) => { sessionDeploy = true; setDeployment(d); }} />;
  else if (deployment === undefined) view = <Loading />;
  else if (deployment === null) view = <div className="wrap page"><div className="empty"><h3>Prism isn't on Elysium yet</h3><p>The contracts are built and tested, but nobody has deployed them for this site.</p><div className="row" style={{ justifyContent: "center" }}><a className="btn" href="/deploy">Deploy the contracts</a><a className="btn quiet" href="/">Go home</a></div></div></div>;
  else if (!data) view = bad ? <div className="wrap page"><div className="empty"><h3>Elysium didn't answer</h3><p>{bad}</p><button type="button" onClick={refresh}>Try again</button></div></div> : <Loading />;
  else if (GATED.includes(page) && (page !== "app" || !arg || VIEW[arg])) view = <Dashboard key={page + arg} app={app} id={page === "series" && arg ? Number(arg) : undefined} view={page === "app" ? arg : { new: "new", pool: "combine" }[page]} />;
  else if (page === "proof") view = <Proof app={app} />;
  else view = <div className="wrap page"><div className="empty"><h1>Page not found</h1><p>The address may be mistyped, or the page may have moved.</p><a className="btn" href="/">Go home</a></div></div>;

  const inApp = ["app", "series", "new", "pool", "proof"].includes(page) || (page === "deploy" && canDeploy);
  useLayoutEffect(() => { document.documentElement.classList.toggle("app", Boolean(page)); }, [page]);
  const gated = page && ready && !account && (GATED.includes(page) || page === "deploy"), inside = page && ready && account, body = <>
    {LOCAL && <div className="note" style={{ margin: 0, borderRadius: 0, textAlign: "center" }}>Test copy of Elysium. Nothing here is real money.</div>}
    {inApp && account && <div className="toast" aria-live="polite">{news && <p className="note good" key={news.hash}>{news.good} {news.hash && !LOCAL && <a href={explorer("tx", news.hash)} target="_blank" rel="noreferrer">View transaction</a>}</p>}</div>}
    {inApp && !gated && data && bad && <div className="wrap"><p className="note">Couldn't refresh, so these figures may be old. <button type="button" className="quiet" onClick={refresh}>Try again</button></p></div>}
    <main id="main" tabIndex={-1} style={{ outline: "none" }}>{view}</main></>;
  return (
    <>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main").focus(); }}>Skip to content</a>
      {inside ? <Shell page={page} arg={arg} account={account} deployment={deployment} onSignOut={signOut}>{body}</Shell> : gated || (page && !ready) ? body : <><Header page={page} account={account} />{body}<Footer deployment={deployment} /></>}
    </>
  );
}
const Loading = () => <div className="wrap page" aria-busy="true"><span className="skip">Loading</span>{[0, 1, 2, 3].map((i) => <div className="skel" key={i} />)}</div>;

function Deploy({ account, onConnect, deployment, onDone }) {
  const [made, setMade] = useState(null);
  return (
    <div className="wrap page" style={{ maxWidth: 640 }}>
      <h1>Deploy Prism</h1>
      <p className="lead">Two transactions from your own wallet, paid in HYPE on Elysium. This site never sees your key.</p>
      {deployment && !made && <p className="note">This site already points at an engine: <span className="num" style={{ wordBreak: "break-all" }}>{deployment.prism}</span></p>}
      <div className="card">
        <Act account={account} onConnect={onConnect} done="Both contracts are live." run={async (say) => { const d = await deployAll(account, say); setMade(d); onDone(d); return {}; }}>Deploy both contracts</Act>
        {made && <><p className="label" style={{ marginTop: 16 }}>Put this in web/src/deployment.json, then build the site</p><pre className="note" style={{ overflowX: "auto" }}>{JSON.stringify(made, null, 2)}</pre><a className="btn" href="/new">Open the first series</a></>}
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<StrictMode><App /></StrictMode>);
