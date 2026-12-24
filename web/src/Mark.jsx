// The Prism mark in two halves, so the page can pull it apart along its own cut.
export const TOP = "M27.56 80.88L27.56 33.88L68.26 10.38L108.97 33.88Z";
export const BASE = "M62.45 70.62L99.08 49.47L99.08 91.77ZM61.09 72.97L97.73 94.12L61.09 115.27ZM58.38 72.97L58.38 115.27L21.75 94.12Z";
export const Mark = ({ size = 28, className = "" }) => (
  <svg className={`mark ${className}`} viewBox="16 4 100 118" height={size} aria-hidden="true" fill="currentColor"><path className="mark-top" d={TOP} /><path className="mark-base" d={BASE} /></svg>
);
