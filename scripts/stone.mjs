// Draws the rock used on the 3D block: tinted layers, no fault. Original, generated.
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
const S = 1024, hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// wraps every S pixels, so the layers run round the corner of the block without a seam
const noise = (x, cells, seed) => { const p = (x / S) * cells, i = Math.floor(p), f = p - i, u = f * f * (3 - 2 * f); return hash((i % cells) + seed) * (1 - u) + hash(((i + 1) % cells) + seed) * u; };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const sets = { safe: ["#1d3f8f", "#2f5cc4", "#4d7ade", "#7d9fec", "#b9ccf6"], rise: ["#a8371a", "#d8552f", "#ee7a54", "#f6a486", "#fbd3c3"], mid: ["#a8741a", "#d39a2c", "#ebb84e", "#f3cf81", "#faeac4"] };
Object.entries(sets).forEach(([name, cols], k) => {
  const pal = cols.map(hex), seed = 31 * k + 11, buf = Buffer.alloc(S * S * 3), edges = [0];
  while (edges.at(-1) < S) edges.push(edges.at(-1) + 12 + 62 * hash(edges.length * 3.7 + seed) ** 1.7);
  const n = edges.length - 1, tone = edges.map((_, i) => hash(i * 5.3 + seed));
  for (let x = 0; x < S; x++) {
    const w = 60 * noise(x, 3, seed) + 26 * noise(x, 8, seed + 50) + 7 * noise(x, 29, seed + 99);
    for (let y = 0; y < S; y++) {
      const h = (y + w) % S; let i = 0; while (i < n - 1 && edges[i + 1] <= h) i++;
      const f = (h - edges[i]) / (edges[i + 1] - edges[i]), t = Math.min(0.999, tone[i] * 0.86 + 0.07) * (pal.length - 1), a = pal[Math.floor(t)], b = pal[Math.floor(t) + 1], m = t % 1;
      const lift = (1 - f) * 12 - 6 + (hash(x * 1.7 + y * 913.3 + seed) - 0.5) * 16;
      for (let c = 0; c < 3; c++) buf[(y * S + x) * 3 + c] = Math.max(0, Math.min(255, a[c] + (b[c] - a[c]) * m + lift));
    }
  }
  writeFileSync(`cache/s.ppm`, Buffer.concat([Buffer.from(`P6\n${S} ${S}\n255\n`), buf]));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", "cache/s.ppm", "-quality", "74", `web/public/art/stone-${name}.webp`]);
});
rmSync("cache/s.ppm");
