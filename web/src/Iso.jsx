// Small drawings of the same slabs, for cards. d is the depth of the block's diamond.
const TONES = { safe: ["#b9ccf7", "#3f6de0", "#2450bd"], rise: ["#fbcbb7", "#ee7347", "#c9481f"], stone: ["#fbf9f3", "#e4dfd3", "#c8c1b1"], coin: ["#ffe9ad", "#e6ac38", "#bd8420"] };
export function Slab({ x = 130, y = 150, w = 62, h = 36, tone = "stone", className = "", ghost }) {
  const d = w * 0.56, [top, left, right] = TONES[tone];
  if (ghost) return <path className={className} d={`M${x - w} ${y - h}L${x} ${y - h - d}L${x + w} ${y - h}V${y}L${x} ${y + d}L${x - w} ${y}ZM${x - w} ${y - h}L${x} ${y - h + d}L${x + w} ${y - h}M${x} ${y - h + d}V${y + d}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="5 5" strokeLinejoin="round" />;
  return <g className={className} strokeLinejoin="round" strokeWidth="1">
    <path d={`M${x - w} ${y - h}L${x} ${y - h + d}V${y + d}L${x - w} ${y}Z`} fill={left} stroke={left} /><path d={`M${x + w} ${y - h}L${x} ${y - h + d}V${y + d}L${x + w} ${y}Z`} fill={right} stroke={right} /><path d={`M${x} ${y - h - d}L${x + w} ${y - h}L${x} ${y - h + d}L${x - w} ${y - h}Z`} fill={top} stroke={top} />
  </g>;
}
export const Coins = ({ x, y, n = 3, r = 26, className = "" }) => <g className={className}>{Array.from({ length: n }, (_, i) => { const t = y - i * 11, b = r * 0.5; return <g key={i} className="coin" style={{ "--n": i }}><path d={`M${x - r} ${t}V${t + 8}A${r} ${b} 0 0 0 ${x + r} ${t + 8}V${t}Z`} fill={TONES.coin[2]} /><ellipse cx={x} cy={t} rx={r} ry={b} fill={TONES.coin[1]} /><ellipse cx={x} cy={t} rx={r * 0.7} ry={b * 0.7} fill={TONES.coin[0]} /></g>; })}</g>;
