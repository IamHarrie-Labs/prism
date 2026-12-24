// Draws the site's backgrounds: rock layers with one clean fault through them. Original, generated, no stock images.
import { execFileSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
const W = 1400, H = 1000;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash(i + seed) * (1 - u) + hash(i + 1 + seed) * u; };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const art = {
  dusk: ["#1b2333", "#2a3a55", "#46597a", "#7c8ba4", "#b9bdc6", "#e2d9cd"],
  sand: ["#8d5f45", "#b07b59", "#c99b78", "#dbb999", "#e9d3ba", "#f3e6d6"],
  moss: ["#1f3b38", "#335a52", "#55806f", "#86a792", "#b9cbb6", "#e2e6d5"],
  clay: ["#5a2a2b", "#8a4238", "#b5624c", "#d08d70", "#e4b89d", "#f2dfcf"],
  night: ["#07090d", "#0c1017", "#121822", "#1a2230", "#232e40", "#33415a"],
};
Object.entries(art).forEach(([name, cols], k) => {
  const pal = cols.map(hex), buf = Buffer.alloc(W * H * 3), seed = 40 * k + 7;
  const edges = [0]; while (edges.at(-1) < H * 2) edges.push(edges.at(-1) + 14 + 74 * hash(edges.length * 3.3 + seed) ** 1.6);
  const tone = edges.map((_, i) => hash(i * 5.1 + seed) * 0.2 - 0.1);
  const warp = (x) => 120 * noise(x / 520, seed) + 38 * noise(x / 170, seed + 90) + 9 * noise(x / 46, seed + 180);
  for (let x = 0; x < W; x++) {
    const w = warp(x), w2 = warp(x + 260);
    for (let y = 0; y < H; y++) {
      const d = (y - H * 0.56) * 0.866 + (x - W * 0.5) * 0.5, up = d < 0; // the fault, at the logo's angle
      const h = y + (up ? w : w2 + 118) + 0.1 * x;
      let i = 0; while (edges[i + 1] <= h) i++;
      const f = (h - edges[i]) / (edges[i + 1] - edges[i]);
      let t = Math.min(0.999, Math.max(0, 1 - y / H + tone[i] * 1.5)) * (pal.length - 1);
      const a = pal[Math.floor(t)], b = pal[Math.min(pal.length - 1, Math.floor(t) + 1)], m = t - Math.floor(t);
      const g = (hash(x * 1.7 + y * 913.3 + seed) - 0.5) * 15, fine = 5 * noise(h / 3.1, seed + 300) - 2.5;
      const gap = Math.abs(d) < 3 ? -34 : up ? 0 : -26 * Math.exp(-d / 60);
      const lift = (1 - f) * 9 - 4 + g + fine + gap * (name === "night" ? 0.3 : 1);
      for (let c = 0; c < 3; c++) buf[(y * W + x) * 3 + c] = Math.max(0, Math.min(255, a[c] + (b[c] - a[c]) * m + lift * (name === "night" ? 0.45 : 1)));
    }
  }
  writeFileSync(`cache/${name}.ppm`, Buffer.concat([Buffer.from(`P6\n${W} ${H}\n255\n`), buf]));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `cache/${name}.ppm`, "-quality", "72", `web/public/art/${name}.webp`]);
  rmSync(`cache/${name}.ppm`);
});
