// Writes the exact source of the live contracts as one file for an explorer, and proves it rebuilds the live code. Sends nothing.
import { readFileSync, writeFileSync } from "node:fs";
import solc from "solc";
const live = JSON.parse(readFileSync("web/src/contracts.json", "utf8")), sources = {};
const add = (p) => { if (sources[p]) return; const s = readFileSync(p.startsWith("@") ? `node_modules/${p}` : p, "utf8"); sources[p] = { content: s }; for (const m of s.matchAll(/^\s*import\s[^;]*?["']([^"']+)["'];/gm)) add(m[1].startsWith(".") ? new URL(m[1], `file:///${p}`).pathname.slice(1).replace("%40", "@") : m[1]); };
add("contracts/Prism.sol"); add("contracts/PrismDesk.sol");
const input = { language: "Solidity", sources, settings: { optimizer: { enabled: true, runs: 800 }, viaIR: true, evmVersion: "cancun", outputSelection: { "*": { "*": ["abi", "evm.bytecode", "evm.deployedBytecode", "metadata"] } } } };
const out = JSON.parse(solc.compile(JSON.stringify(input)));
for (const e of out.errors ?? []) if (e.severity === "error") throw new Error(e.formattedMessage);
for (const n of ["Prism", "PrismDesk"]) console.log(n, `0x${out.contracts[`contracts/${n}.sol`][n].evm.bytecode.object}` === live[n].bytecode ? "identical to deployed build" : "DIFFERENT");
writeFileSync("cache/explorer-input.json", JSON.stringify(input));
console.log(solc.version(), Object.keys(sources).join("\n"));
