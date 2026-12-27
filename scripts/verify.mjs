// Checks that the contracts on Elysium are exactly the ones in this repo. Read-only.
import { readFileSync } from "node:fs";
import { createPublicClient, encodeDeployData, http } from "viem";
const c = JSON.parse(readFileSync("web/src/contracts.json", "utf8")), d = JSON.parse(readFileSync("web/src/deployment.json", "utf8"));
const pub = createPublicClient({ transport: http("https://rpc.elysium.kinetiq.xyz") });
let ok = (await pub.getChainId()) === 99901;
console.log("chain 99901:", ok);
for (const [name, address, args] of [["Prism", d.prism, []], ["PrismDesk", d.desk, [d.prism]]]) {
  // running the constructor in a call returns the code it would deploy
  const [live, { data: expected }] = await Promise.all([pub.getCode({ address }), pub.call({ data: encodeDeployData({ ...c[name], args }) })]);
  const same = Boolean(live) && live === expected;
  ok &&= same;
  console.log(name, address, same ? "matches this repo" : "DOES NOT MATCH");
}
const [engine, series, offers] = await Promise.all([
  pub.readContract({ address: d.desk, abi: c.PrismDesk.abi, functionName: "prism" }),
  pub.readContract({ address: d.prism, abi: c.Prism.abi, functionName: "count" }),
  pub.readContract({ address: d.desk, abi: c.PrismDesk.abi, functionName: "count" }),
]);
ok &&= engine.toLowerCase() === d.prism.toLowerCase();
console.log("desk points at engine:", engine.toLowerCase() === d.prism.toLowerCase(), "| series", series, "| offers", offers);
process.exit(ok ? 0 : 1);
