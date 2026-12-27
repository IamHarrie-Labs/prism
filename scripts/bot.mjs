// Packs the Telegram bot into three small server functions beside the built site.
import { rolldown } from "rolldown";
for (const name of ["telegram", "event", "daily"]) {
  const b = await rolldown({ input: `bot/${name}.js`, platform: "node" });
  await b.write({ file: `web/dist/api/${name}.mjs`, format: "esm", minify: true, codeSplitting: false }); await b.close();
}
console.log("bot ready in web/dist/api");
