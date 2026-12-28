// Line icons on a 20px grid, and one badge per token. A slice's badge fills the layer it stands for.
const PATHS = {
  home: <><rect x="3" y="3" width="6" height="8" rx="1.500" /><rect x="11" y="3" width="6" height="4.500" rx="1.500" /><rect x="11" y="9.500" width="6" height="7.500" rx="1.500" /><rect x="3" y="13" width="6" height="4" rx="1.500" /></>,
  split: <path d="M10 3v5.500M10 8.500 5 13.500V17M10 8.500l5 5V17" />, borrow: <><path d="M10 3v9M6.500 8.500 10 12l3.500-3.500" /><path d="M3.500 12.500V16a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-3.500" /></>,
  earn: <><path d="M3.500 14.500 8 10l3 3 5.500-6" /><path d="M12.500 6.500h4v4" /></>, upside: <path d="M10 17V4M4.500 9.500 10 4l5.500 5.500" />, lock: <><rect x="4" y="9" width="12" height="8" rx="2" /><path d="M7 9V6.500a3 3 0 0 1 6 0V9" /></>,
  combine: <><circle cx="7.400" cy="7.600" r="4.400" /><circle cx="12.600" cy="12.400" r="4.400" /></>,
  proof: <><path d="M10 2.800 16.400 5v4.600c0 3.700-2.600 6.300-6.400 7.600-3.800-1.300-6.400-3.900-6.400-7.600V5Z" /><path d="M10 2.800v14.400c-3.800-1.300-6.400-3.900-6.400-7.600V5Z" fill="currentColor" /></>, docs: <><path d="M10 5.300C8.400 4 6 3.600 3 3.700v11.600c3-.1 5.400.3 7 1.600 1.600-1.300 4-1.700 7-1.600V3.700c-3-.1-5.400.3-7 1.600Z" /><path d="M10 5.300v11.600" /></>,
  user: <><circle cx="10" cy="7" r="3.500" /><path d="M3.500 17c.6-3.300 3.200-5 6.500-5s5.900 1.700 6.500 5" /></>, signout: <><path d="M8 3.500H5a1.500 1.500 0 0 0-1.500 1.500v10A1.500 1.500 0 0 0 5 16.500h3" /><path d="M8.500 10h8M13.500 7l3 3-3 3" /></>,
  globe: <><circle cx="10" cy="10" r="7" /><path d="M3 10h14M10 3c2.300 2 3.300 4.300 3.300 7s-1 5-3.300 7c-2.300-2-3.300-4.300-3.300-7S7.700 5 10 3Z" /></>, code: <path d="m7 6-4 4 4 4M13 6l4 4-4 4" />, help: <><circle cx="10" cy="10" r="7" /><path d="M8 8.200a2 2 0 1 1 2.900 1.800c-.6.300-.9.700-.9 1.300M10 13.700v.1" /></>,
  copy: <><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" /></>, close: <path d="m5 5 10 10M15 5 5 15" />, back: <path d="M12.500 4.500 7 10l5.500 5.500" />, down: <path d="M10 4v12M5 11l5 5 5-5" />,
  telegram: <><path d="M17 3.500 2.800 9l4.700 1.900L15 5.800l-5.800 6.200 5.300 4Z" /><path d="M7.500 10.900V16l2.300-2.900" /></>,
  plus: <path d="M10 4v12M4 10h12" />, out: <path d="M7 5h8v8M15 5 5 15" />, clock: <><circle cx="10" cy="10" r="7" /><path d="M10 6v4l2.500 2" /></>,
};
export const Icon = ({ name, size = 18 }) => <svg className="icon" viewBox="0 0 20 20" width={size} height={size} aria-hidden="true">{PATHS[name]}</svg>;

const TOP = "M20 9 31 15 20 21 9 15Z", BASE = "M9 20.500 20 26.500 31 20.500V25L20 31 9 25Z";
export const Glyph = ({ kind, size = 36 }) => <svg className="glyph" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true"><circle cx="20" cy="20" r="20" />{
  kind === "coin" ? <path className="line" d="M24.500 15.500c-.8-1.500-2.400-2.200-4.500-2.200-2.700 0-4.500 1.300-4.500 3.300 0 4.700 9.200 2.200 9.200 6.900 0 2.100-1.900 3.400-4.700 3.400-2.300 0-4-.8-4.900-2.500M20 10.500v19" />
  : kind === "gas" ? <path className="full" d="M22 9 12.500 22H19l-1.500 9L27.500 18H21Z" />
  : <><path className={kind === "safe" ? "thin" : "full"} d={TOP} /><path className={kind === "rise" ? "thin" : "full"} d={BASE} /></>}</svg>;
