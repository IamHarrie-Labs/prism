// The site against the copy of Elysium that scripts/local.mjs runs.
import { readFileSync } from "node:fs";
process.env.VITE_LOCAL = "1";
process.env.VITE_LOCAL_DEPLOYMENT = readFileSync("cache/local.json", "utf8");
const { createServer } = await import("vite");
const s = await createServer({ root: "web", configFile: "web/vite.config.js" });
await s.listen();
s.printUrls();
