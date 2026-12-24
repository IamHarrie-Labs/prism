// Draws the pictures in this folder. They are already committed, so you only need this to change one.
//   npm i --no-save roughjs @fontsource/caveat playwright-core
//   CHROME=<path to a Chrome or Edge binary> node docs/diagrams/draw.mjs
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), need = createRequire(join(process.env.DEPS ?? process.cwd(), "x.js"));
const { chromium } = need("playwright-core");
const rough = readFileSync(join(dirname(need.resolve("roughjs/bundled/rough.js")), "rough.js"), "utf8");
const font = (w) => readFileSync(join(dirname(need.resolve("@fontsource/caveat/package.json")), `files/caveat-latin-${w}-normal.woff2`)).toString("base64");

function tools(W, H) {
  const NS = "http://www.w3.org/2000/svg", svg = document.querySelector("svg"), rc = rough.svg(svg);
  svg.setAttribute("width", W); svg.setAttribute("height", H);
  const INK = "#0c0f14", SAFE = "#2c5fe0", RISE = "#f0673f", MID = "#edb23a", PLAIN = "#cfccc2";
  let seed = 7;
  const opt = (o) => ({ stroke: INK, strokeWidth: 2.4, roughness: 1.3, bowing: 1, seed: seed++, ...o });
  const text = (x, y, s, { size = 32, bold = false, fill = INK, anchor = "middle" } = {}) => {
    const t = document.createElementNS(NS, "text");
    for (const [k, v] of Object.entries({ x, y, "font-size": size, "font-weight": bold ? 700 : 500, fill, "text-anchor": anchor })) t.setAttribute(k, v);
    t.textContent = s; svg.append(t);
  };
  const box = (x, y, w, h, lines, { fill = PLAIN, bold = false, size = 32, solid = false, stroke = INK } = {}) => {
    svg.append(rc.rectangle(x, y, w, h, opt({ stroke, fill, fillStyle: solid ? "solid" : "hachure", hachureGap: 9, fillWeight: 1.6 })));
    if (!solid && lines.length) { const r = document.createElementNS(NS, "rect"), tw = Math.min(w - 16, Math.max(...lines.map((l) => l.length)) * size * 0.42 + 20), th = lines.length * size * 1.15 + 8; for (const [k, v] of Object.entries({ x: x + (w - tw) / 2, y: y + (h - th) / 2, width: tw, height: th, rx: 10, fill: "#faf9f6", opacity: 0.86 })) r.setAttribute(k, v); svg.append(r); }
    lines.forEach((l, i) => text(x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * size * 1.15 + size * 0.32, l, { size, bold: bold || (i === 0 && lines.length > 1) }));
  };
  const zone = (x, y, w, h, name) => { svg.append(rc.rectangle(x, y, w, h, opt({ stroke: "#8d8f8f", fill: "#ebe9e1", fillStyle: "solid", strokeWidth: 2 }))); text(x + w / 2, y + 46, name, { size: 38, bold: true }); };
  const line = (pts, o) => svg.append(rc.linearPath(pts, opt({ roughness: 0.9, ...o })));
  const arrow = (a, b, { both = false, ...o } = {}) => {
    line([a, b], o);
    const head = ([x1, y1], [x2, y2]) => { const t = Math.atan2(y2 - y1, x2 - x1); for (const d of [0.42, -0.42]) line([[x2 - 22 * Math.cos(t + d), y2 - 22 * Math.sin(t + d)], [x2, y2]], { roughness: 0.6, ...o }); };
    head(a, b); if (both) head(b, a);
  };
  return { box, zone, text, arrow, line, INK, SAFE, RISE, MID, PLAIN };
}

const drawings = {
  architecture: [1900, 1020, () => {
    const { box, zone, text, arrow, SAFE, RISE, MID, PLAIN } = tools(1900, 1020);
    zone(700, 60, 560, 900, "Prism contracts on Elysium");
    zone(1430, 60, 410, 900, "Montra");
    box(60, 150, 400, 130, ["The site", "static React, no server"], { fill: PLAIN });
    box(60, 440, 400, 130, ["Your wallet", "signs every move"], { fill: MID });
    box(60, 730, 400, 130, ["Any other contract", "or script"], { fill: PLAIN });
    box(770, 170, 420, 150, ["PrismDesk", "open offers, borrowing"], { fill: MID });
    box(770, 460, 420, 170, ["Prism engine", "locks, splits, auctions, pays"], { fill: "#9aa0aa", bold: true });
    box(770, 770, 195, 120, ["SAFER"], { fill: SAFE, bold: true, size: 36 });
    box(995, 770, 195, 120, ["RISE"], { fill: RISE, bold: true, size: 36 });
    box(1480, 170, 310, 120, ["Montra API", "BEDROCK price"], { fill: PLAIN });
    box(1480, 460, 310, 150, ["BEDROCK", "a basket of tokens"], { fill: MID });
    box(1480, 770, 310, 120, ["Composite factory", "makes new baskets"], { fill: PLAIN });
    arrow([260, 280], [260, 440]); text(280, 370, "asks to sign", { size: 28, anchor: "start" });
    arrow([460, 470], [770, 270]); text(480, 340, "post, fill, borrow", { size: 28, anchor: "start" });
    arrow([460, 520], [770, 540]); text(615, 580, "split, buy, collect", { size: 28 });
    arrow([460, 790], [770, 590]); text(480, 660, "no permission", { size: 28, anchor: "start" }); text(480, 690, "needed", { size: 28, anchor: "start" });
    arrow([980, 320], [980, 460]); text(1000, 400, "split", { size: 28, anchor: "start" });
    arrow([900, 630], [868, 770]); arrow([1060, 630], [1092, 770]); text(980, 715, "mints", { size: 28 });
    arrow([1480, 540], [1190, 540]); text(1335, 520, "gets locked", { size: 28 });
    arrow([1190, 830], [1480, 830]); text(1335, 810, "slices can", { size: 28 }); text(1335, 862, "go inside", { size: 28 });
   
    text(1635, 345, "The site shows this price.", { size: 27 }); text(1635, 377, "The contracts never read it.", { size: 27 });
  }],
  payout: [1700, 900, () => {
    const { box, text, line, SAFE, RISE, INK } = tools(1700, 900), base = 760, k = 40;
    text(850, 66, "One basket, fixed price $8", { size: 46, bold: true });
    [[14, "ends at $14"], [9, "ends at $9"], [5, "ends at $5"]].forEach(([v, name], i) => {
      const x = 190 + i * 510, safe = Math.min(v, 8), up = v - safe;
      box(x, base - safe * k, 250, safe * k, v < 8 ? ["SAFER", "the basket,", "worth $5"] : ["SAFER", "$8"], { fill: SAFE, size: 36 });
      if (up > 1) box(x, base - v * k, 250, up * k, ["RISE", `$${up}`], { fill: RISE, size: 36 });
      else if (up) { box(x, base - v * k, 250, up * k, [], { fill: RISE }); text(x + 268, base - v * k + 32, "RISE $1", { size: 34, bold: true, anchor: "start" }); }
      else text(x + 125, base - safe * k - 24, "RISE $0", { size: 34, bold: true });
      text(x + 125, base + 56, name, { size: 38, bold: true });
    });
    line([[90, base - 8 * k], [1640, base - 8 * k]], { strokeLineDash: [12, 12], strokeWidth: 2 }); text(84, base - 8 * k + 10, "$8", { size: 34, anchor: "end" });
    line([[90, base], [1640, base]], { stroke: INK });
    text(850, 872, "Buyers pay the full value in the first two. Nobody pays $8 for a $5 basket, so SAFER receives it.", { size: 31 });
  }],
  life: [1900, 760, () => {
    const { box, text, arrow, line, SAFE, RISE, MID } = tools(1900, 760);
    text(950, 62, "The life of a series", { size: 46, bold: true });
    box(60, 150, 330, 150, ["Someone opens it", "token, price, date"]);
    box(500, 150, 480, 150, ["Open", "split, rejoin, buy early"], { fill: MID });
    box(1090, 150, 330, 150, ["Closing auction", "24 hours"], { fill: RISE });
    box(1530, 150, 310, 150, ["Settled", "everyone collects"], { fill: SAFE });
    arrow([390, 225], [500, 225]); arrow([980, 225], [1090, 225]); arrow([1420, 225], [1530, 225]);
    text(1035, 130, "end date", { size: 32, bold: true }); line([[1035, 145], [1035, 330]], { strokeLineDash: [10, 10], strokeWidth: 2 });
    box(500, 450, 220, 170, ["RISE pays $8", "and takes", "the basket"], { fill: RISE, size: 30 });
    box(760, 450, 220, 170, ["Both slices", "go back in,", "basket out"], { size: 30 });
    box(1090, 450, 330, 170, ["Price falls to $8", "SAFER keeps $8,", "RISE the rest"], { fill: RISE, size: 30 });
    box(1530, 450, 310, 170, ["Unsold baskets", "go to SAFER"], { fill: SAFE, size: 30 });
    arrow([660, 300], [610, 450]); arrow([820, 300], [870, 450]); arrow([1255, 300], [1255, 450]); arrow([1685, 300], [1685, 450]);
    text(950, 712, "The terms are fixed when the series opens. Nobody can edit them later, including whoever opened it.", { size: 31 });
  }],
  auction: [1700, 900, () => {
    const { text, line, box, arrow, RISE, SAFE, INK } = tools(1700, 900), X = (h) => 200 + h * 57, Y = (p) => 760 - p * 9.6;
    text(850, 62, "The closing auction for a basket fixed at $8", { size: 46, bold: true });
    line([[200, 120], [200, 760], [1600, 760]]);
    for (const p of [64, 32, 16, 8]) text(180, Y(p) + 10, `$${p}`, { size: 34, anchor: "end" });
    [[0, "opens"], [8, "8 hours"], [16, "16 hours"], [24, "24 hours"]].forEach(([h, n]) => text(X(h), 806, n, { size: 34 }));
    line([[200, Y(8)], [X(24), Y(8)]], { stroke: SAFE, strokeWidth: 4 });
    line([[X(0), Y(64)], [X(8), Y(32)], [X(16), Y(16)], [X(24), Y(8)]], { stroke: RISE, strokeWidth: 6, roughness: 0.6 });
    for (const [h, p] of [[8, 32], [16, 16]]) line([[X(h), Y(p)], [X(h), 760]], { strokeLineDash: [8, 10], strokeWidth: 1.6 });
    box(1090, 190, 480, 170, ["Buy any amount,", "any time in the 24 hours"], { size: 34 });
    arrow([1090, 330], [X(11.4), Y(26) - 8], { stroke: INK });
    text(690, 725, "It never goes below $8. SAFER keeps this part.", { size: 31, anchor: "start", fill: SAFE });
    text(850, 868, "Halves every 8 hours, in a straight line between the marks.", { size: 32 });
  }],
};

const browser = await chromium.launch({ executablePath: process.env.CHROME });
const page = await browser.newPage({ deviceScaleFactor: 1.5 });
for (const [name, [W, H, draw]] of Object.entries(drawings)) {
  await page.setViewportSize({ width: W, height: H });
  await page.setContent(`<style>${[500, 700].map((w) => `@font-face{font-family:Caveat;font-weight:${w};src:url(data:font/woff2;base64,${font(w)})}`).join("")}body{margin:0;background:#faf9f6}svg{display:block}text{font-family:Caveat}</style><svg xmlns="http://www.w3.org/2000/svg"></svg><script>${rough}</script>`);
  await page.evaluate(async () => { await document.fonts.load("500 30px Caveat"); await document.fonts.load("700 30px Caveat"); });
  await page.evaluate(`(() => { ${tools}; (${draw})(); })()`);
  await page.screenshot({ path: join(here, `${name}.png`) });
  console.log(name);
}
await browser.close();
