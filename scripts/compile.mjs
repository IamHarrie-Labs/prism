// Compiles the contracts with a pinned solc and writes ABI and bytecode for the tests and the app.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import solc from "solc";

const sources = Object.fromEntries(readdirSync("contracts").map((f) => [`contracts/${f}`, { content: readFileSync(`contracts/${f}`, "utf8").replaceAll("\r\n", "\n") }]));
const input = {
  language: "Solidity",
  sources,
  settings: { optimizer: { enabled: true, runs: 800 }, viaIR: true, evmVersion: "cancun", outputSelection: { "*": { "*": ["abi", "evm.bytecode.object", "evm.deployedBytecode.object"] } } },
};
const out = JSON.parse(solc.compile(JSON.stringify(input), { import: (p) => ({ contents: readFileSync(`node_modules/${p}`, "utf8") }) }));
const problems = (out.errors ?? []).filter((e) => e.severity === "error" || !e.sourceLocation?.file.startsWith("@"));
for (const e of problems) console.log(e.formattedMessage);
if (problems.some((e) => e.severity === "error")) process.exit(1);
const pick = (file, name) => {
  const c = out.contracts[`contracts/${file}.sol`][name];
  console.log(name.padEnd(12), c.evm.deployedBytecode.object.length / 2, "bytes");
  return { abi: c.abi, bytecode: `0x${c.evm.bytecode.object}` };
};
mkdirSync("cache", { recursive: true });
const app = { SliceToken: pick("SliceToken", "SliceToken"), Prism: pick("Prism", "Prism"), PrismDesk: pick("PrismDesk", "PrismDesk") };
writeFileSync("web/src/contracts.json", JSON.stringify(app));
writeFileSync("cache/test.json", JSON.stringify({ ...app, TestToken: pick("TestTokens", "TestToken"), TaxToken: pick("TestTokens", "TaxToken"), EvilToken: pick("TestTokens", "EvilToken") }));
writeFileSync("cache/standard-input.json", JSON.stringify(input));
