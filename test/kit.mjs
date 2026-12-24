import { readFileSync } from "node:fs";
import { network } from "hardhat";
import { createPublicClient, createWalletClient, custom, BaseError, ContractFunctionRevertedError, defineChain } from "viem";

export const art = JSON.parse(readFileSync("cache/test.json", "utf8"));
// token errors pass up through the contracts, so every ABI learns them
const tokenErrors = art.SliceToken.abi.filter((x) => x.type === "error" && x.name.startsWith("ERC20"));
for (const c of Object.values(art)) c.abi = [...c.abi.filter((x) => !(x.type === "error" && x.name.startsWith("ERC20"))), ...tokenErrors];
export const MAX = 2n ** 256n - 1n;
export const DAY = 86400;

export async function boot(name) {
  const { provider } = await network.connect(name);
  const chain = defineChain({ id: 31337, name, nativeCurrency: { name: "HYPE", symbol: "HYPE", decimals: 18 }, rpcUrls: { default: { http: [] } } });
  const transport = custom(provider);
  const pub = createPublicClient({ chain, transport, pollingInterval: 5, cacheTime: 0 });
  const accounts = await provider.request({ method: "eth_accounts" });
  const wallet = (account) => createWalletClient({ account, chain, transport });
  const deploy = async (n, args = []) => {
    const hash = await wallet(accounts[0]).deployContract({ ...art[n], args });
    return at(art[n].abi, (await pub.waitForTransactionReceipt({ hash })).contractAddress);
  };
  const at = (abi, address) => ({
    address, abi,
    read: (functionName, ...args) => pub.readContract({ address, abi, functionName, args }),
    // simulate first, so a revert arrives as a named error, then send
    write: async (from, functionName, args = [], value) => {
      const { request, result } = await pub.simulateContract({ account: from, address, abi, functionName, args, value });
      const receipt = await pub.waitForTransactionReceipt({ hash: await wallet(from).writeContract(request) });
      if (receipt.status !== "success") throw new Error(`${functionName} reverted`);
      return { result, receipt };
    },
  });
  const now = async () => Number((await pub.getBlock()).timestamp);
  const warp = async (t) => {
    await provider.request({ method: "evm_setNextBlockTimestamp", params: [`0x${BigInt(t).toString(16)}`] });
    await provider.request({ method: "evm_mine", params: [] });
  };
  return { provider, pub, wallet, accounts, deploy, at, now, warp };
}

export async function fails(promise, name) {
  try { await promise; } catch (e) {
    const r = e instanceof BaseError && e.walk((x) => x instanceof ContractFunctionRevertedError);
    const got = r?.data?.errorName ?? r?.reason ?? e.shortMessage ?? e.message;
    if (got !== name) throw new Error(`expected ${name}, got ${got}`);
    return;
  }
  throw new Error(`expected ${name}, but it went through`);
}
