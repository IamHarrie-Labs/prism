import { useEffect, useRef, useState } from "react";

export const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// A paragraph whose letters light up as --p goes from 0 to 1. Each part is [text, tone].
export function ScrollText({ parts }) {
  const text = parts.map(([t]) => t).join(" ");
  let n = 0;
  return (
    <p className="scroll-text" style={{ "--total": text.length }}>
      <span className="unseen">{text}</span>
      <span aria-hidden="true">{parts.map(([t, tone], k) => <span key={k} className={tone}>{t.split(" ").map((word, j) => { n++; return <span key={j}><span className="word">{[...word].map((c, i) => <span key={i} className="ch" style={{ "--i": n++ }}>{c}</span>)}</span>{" "}</span>; })}</span>)}</span>
    </p>
  );
}

// Writes how far a tall section has scrolled, 0 to 1, into --p on that section.
export function useScrub() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (calm()) return;
    let queued = 0;
    const run = () => { queued = 0; const r = el.getBoundingClientRect(), room = r.height - innerHeight; el.style.setProperty("--p", Math.min(1, Math.max(0, room > 0 ? -r.top / room : 0)).toFixed(4)); };
    const on = () => { queued ||= requestAnimationFrame(run); };
    run(); addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); cancelAnimationFrame(queued); };
  }, []);
  return ref;
}

// Sharpens a section as it arrives. Without motion, or without the observer, it is simply there.
export function Reveal({ as: T = "div", className = "", children, ...rest }) {
  const ref = useRef(null), [state, setState] = useState("");
  useEffect(() => {
    if (calm() || !("IntersectionObserver" in window) || ref.current.getBoundingClientRect().top < innerHeight) return;
    setState("wait");
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setState("in"); io.disconnect(); } }, { rootMargin: "0px 0px 6% 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, []);
  return <T ref={ref} className={`reveal ${state} ${className}`} {...rest}>{children}</T>;
}
