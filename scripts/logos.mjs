// Draws the logo concepts as plain vector paths on a 128 grid, and the board that compares them.
import { writeFileSync } from "node:fs";
const r = (n) => +n.toFixed(2), P = (pts) => "M" + pts.map(([x, y]) => `${r(x)} ${r(y)}`).join("L") + "Z";
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], add = (a, b) => [a[0] + b[0], a[1] + b[1]];

// 1. Cut Prism: a solid triangular prism, sliced level, the top block lifted off
const cutPrism = () => {
  const A = [45, 22], B = [10, 108], C = [80, 108], e = [38, -14], seam = 4.5;
  const at = (t) => [mix(A, B, t), mix(A, C, t)], [l1, r1] = at(0.46), [l2, r2] = at(0.56);
  const side = (p, q) => { const s = [seam, 0]; return P([add(p, s), add(add(p, e), [0, 0]), add(add(q, e), [0, 0]), add(q, s)]); };
  return [{ d: [P([A, r1, l1]), side(A, r1)], move: [10, -13] }, { d: [P([l2, r2, C, B]), side(r2, C)], move: [-10, 13] }];
};
// 2. Letter P: a triangle for the counter, and the stem sliced off at an angle
const letterP = () => [
  { d: ["M22 12H70A36 36 0 0 1 70 84H52L22 101.3ZM65 29L43.3 66.5H86.7Z"], move: [8, -12] },
  { d: [P([[22, 110.5], [52, 93.2], [52, 118], [22, 118]])], move: [-8, 12] }];
// 3. Payoff: what the two slices are really worth as the basket rises
const payoff = () => {
  const x0 = 10, x1 = 118, base = 112, top = 14, k = 66, gap = 8, X = (y) => x0 + ((base - y) / (base - top)) * (x1 - x0);
  return [{ d: [P([[X(k - gap), k - gap], [x1, top], [x1, k - gap]])], move: [10, -13] }, { d: [P([[x0, base], [X(k), k], [x1, k], [x1, base]])], move: [-10, 13] }];
};
// 4. Basket: six wedges in a hexagon, halves slid along the cut
const basket = () => {
  const c = [64, 64], R = 47, v = (i) => [c[0] + R * Math.cos((i * Math.PI) / 3 - Math.PI / 6), c[1] + R * Math.sin((i * Math.PI) / 3 - Math.PI / 6)];
  const along = [0.866, -0.5], up = [-0.5, -0.866], slide = 7, open = 3.6, seam = 0.1; // the cut runs from lower left to upper right
  const put = (p, sgn) => [p[0] + sgn * (along[0] * slide + up[0] * open), p[1] + sgn * (along[1] * slide + up[1] * open)];
  const wedge = (i) => { const t = [c, v(i), v(i + 1)], m = [0, 1].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3); return P(t.map((q) => put(mix(q, m, seam), -1))); };
  return [{ d: [P([v(3), v(4), v(5), v(0)].map((q) => put(q, 1)))], move: [up[0] * 14, up[1] * 14] }, { d: [0, 1, 2].map(wedge), move: [-up[0] * 14, -up[1] * 14] }];
};
const logos = [
  { id: "1-cut-prism", name: "Cut Prism", parts: cutPrism(), note: "A solid prism, sliced level, with the top block lifted. It says what the product does, and the gap gives the page somewhere to open.", tint: "#c9d3e6" },
  { id: "2-letter-p", name: "Letter P", parts: letterP(), note: "A P with a triangle for its eye. The foot is sliced off at an angle. Easiest to recognise as an app icon.", tint: "#dcd5c8" },
  { id: "3-payoff", name: "Payoff", parts: payoff(), note: "The real chart behind Prism. The base is the safer slice, the triangle above it is the upside slice.", tint: "#c8dcd3" },
  { id: "4-basket", name: "Basket", parts: basket(), note: "Six wedges stand for the tokens in a basket. It is cut through the middle, and the halves slide apart.", tint: "#e3cfc8" },
];
const svg = (l, a = "currentColor", b = a, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" ${extra}>${l.parts.map((p, i) => `<g class="p" style="--x:${r(p.move[0])}px;--y:${r(p.move[1])}px"><path fill="${i ? b : a}" fill-rule="evenodd" d="${p.d.join("")}"/></g>`).join("")}</svg>`;
for (const l of logos) writeFileSync(`brand/${l.id}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="#0c0f14" role="img" aria-label="Prism">${l.parts.map((p) => `<path fill-rule="evenodd" d="${p.d.join("")}"/>`).join("")}</svg>\n`);
writeFileSync("brand/index.html", `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prism logo concepts</title><style>
@font-face{font-family:IS;src:url(fonts/instrument-sans-latin-wght-normal.woff2);font-weight:400 700}
*{box-sizing:border-box}body{margin:0;background:#f3f2ee;color:#0c0f14;font:400 16px/1.5 IS,system-ui,sans-serif}main{max-width:1240px;margin:auto;padding:40px 24px 64px}
.head{display:flex;gap:24px;justify-content:space-between;align-items:end;flex-wrap:wrap;margin-bottom:28px}h1{font-size:2.2rem;line-height:1.1;letter-spacing:-.03em;font-weight:600;margin:0}label{display:grid;gap:4px;width:260px;font-weight:600}input{height:40px;accent-color:#0c0f14}
.g{display:grid;grid-template-columns:1fr 1fr;gap:24px}article{background:#fff;border:1px solid #dcdad3;border-radius:14px;overflow:hidden}.big{display:grid;place-items:center;height:300px;background:var(--t)}.big svg{height:190px;overflow:visible}.p{transform:translate(calc(var(--x)*var(--o,0)),calc(var(--y)*var(--o,0)))}
.row{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid #dcdad3}.row>div{display:flex;align-items:center;gap:12px;padding:20px 24px;min-height:84px}.dark{background:#0c0f14;color:#fff}.w{font-size:1.75rem;font-weight:600;letter-spacing:-.035em}.row svg{height:36px}.sizes{gap:20px!important}.txt{padding:20px 24px 24px;border-top:1px solid #dcdad3}h2{margin:0 0 4px;font-size:1.25rem;letter-spacing:-.02em}p{margin:0;color:#4b5058;max-width:56ch}@media(max-width:760px){.g{grid-template-columns:1fr}}</style>
<main><div class="head"><h1>Prism logo concepts</h1><label>Open the cut<input id="o" type="range" min="0" max="1" step=".01" value="0"></label></div><div class="g">${logos.map((l, i) => `<article><div class="big" style="--t:${l.tint}">${svg(l)}</div><div class="row"><div>${svg(l)}<span class="w">Prism</span></div><div class="dark">${svg(l)}<span class="w">Prism</span></div></div><div class="row"><div class="sizes">${[48, 32, 20, 16].map((s) => svg(l, "currentColor", "currentColor", `style="height:${s}px"`)).join("")}</div><div>${svg(l, "#2c5fe0", "#0c0f14")}${svg(l, "#8b95a3", "#0c0f14")}</div></div><div class="txt"><h2>${i + 1}. ${l.name}</h2><p>${l.note}</p></div></article>`).join("")}</div></main><script>o.oninput=()=>document.body.style.setProperty("--o",o.value)</script></html>`);
