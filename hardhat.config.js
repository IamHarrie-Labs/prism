export default {
  solidity: "0.8.28",
  chainDescriptors: { 99901: { name: "Elysium", chainType: "generic", hardforkHistory: { prague: { blockNumber: 0 } } } },
  networks: {
    local: { type: "edr-simulated", chainType: "generic", hardfork: "prague", accounts: { count: 6 } },
    fork: {
      type: "edr-simulated",
      chainType: "generic",
      hardfork: "prague",
      chainId: 31337,
      accounts: { count: 6 },
      forking: { url: process.env.ELYSIUM_RPC_URL || "https://rpc.elysium.kinetiq.xyz" },
    },
  },
};
