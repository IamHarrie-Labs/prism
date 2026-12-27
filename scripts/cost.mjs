// Asks Elysium what deploying would cost. Read-only: sends nothing.
import { createPublicClient, encodeDeployData, formatEther, http } from "viem";
import c from "../web/src/contracts.json" with { type: "json" };
const pub = createPublicClient({ transport: http("https://rpc.elysium.kinetiq.xyz") });
const from = "0x000000000000000000000000000000000000dEaD", gasPrice = await pub.getGasPrice();
let total = 0n;
for (const [n, args] of [["Prism", []], ["PrismDesk", [from]]]) {
  const gas = await pub.estimateGas({ account: from, data: encodeDeployData({ ...c[n], args }) });
  total += gas; console.log(n, gas.toString(), "gas");
}
console.log("total", formatEther(total * gasPrice), "HYPE at", Number(gasPrice) / 1e9, "gwei");
