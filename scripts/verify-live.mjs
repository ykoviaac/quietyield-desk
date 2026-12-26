#!/usr/bin/env node
/**
 * QuietYield Desk — Live 0xbow Privacy Pools v2 BNB Chain Verifier
 * Verifies live BNB Mainnet PoolVault, Entrypoint, ASPRegistry,
 * PoolVault.aspRegistry() linkage, latestASPRoot(), and latestIPFSCID().
 */
import fs from "node:fs";
import path from "node:path";
import { createPublicClient, http, parseAbi } from "viem";
import { bsc } from "viem/chains";

const RPC_URLS = [
  "https://bsc-dataseed.binance.org",
  "https://bsc-rpc.publicnode.com",
];

const CONTRACTS = {
  PoolVault: "0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed",
  Entrypoint: "0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3",
  ASPRegistry: "0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0",
};

const POOL_VAULT_ABI = parseAbi(["function aspRegistry() view returns (address)"]);
const ASP_REGISTRY_ABI = parseAbi([
  "function latestASPRoot() view returns (bytes32)",
  "function latestIPFSCID() view returns (string)",
]);

async function runWithRpc(rpcUrl) {
  const client = createPublicClient({
    chain: bsc,
    transport: http(rpcUrl, { timeout: 10_000 }),
  });
  const [blockNumber, poolCode, entryCode, aspCode, vaultRegistry, latestRoot, latestCid] =
    await Promise.all([
      client.getBlockNumber(),
      client.getBytecode({ address: CONTRACTS.PoolVault }),
      client.getBytecode({ address: CONTRACTS.Entrypoint }),
      client.getBytecode({ address: CONTRACTS.ASPRegistry }),
      client.readContract({
        address: CONTRACTS.PoolVault,
        abi: POOL_VAULT_ABI,
        functionName: "aspRegistry",
      }),
      client.readContract({
        address: CONTRACTS.ASPRegistry,
        abi: ASP_REGISTRY_ABI,
        functionName: "latestASPRoot",
      }),
      client.readContract({
        address: CONTRACTS.ASPRegistry,
        abi: ASP_REGISTRY_ABI,
        functionName: "latestIPFSCID",
      }),
    ]);

  const checks = [
    { name: "PoolVault bytecode live", passed: Boolean(poolCode && poolCode.length > 2), detail: `${(poolCode.length - 2) / 2} bytes` },
    { name: "Entrypoint bytecode live", passed: Boolean(entryCode && entryCode.length > 2), detail: `${(entryCode.length - 2) / 2} bytes` },
    { name: "ASPRegistry bytecode live", passed: Boolean(aspCode && aspCode.length > 2), detail: `${(aspCode.length - 2) / 2} bytes` },
    { name: "PoolVault.aspRegistry() == ASPRegistry", passed: vaultRegistry.toLowerCase() === CONTRACTS.ASPRegistry.toLowerCase(), detail: vaultRegistry },
    { name: "ASPRegistry.latestASPRoot() non-zero", passed: /^0x[0-9a-fA-F]{64}$/.test(latestRoot) && !/^0x0+$/.test(latestRoot), detail: latestRoot },
    { name: "ASPRegistry.latestIPFSCID() active", passed: typeof latestCid === "string" && latestCid.length > 10, detail: latestCid },
  ];

  return { rpcUrl, blockNumber: Number(blockNumber), checks, latestRoot, latestCid };
}

async function main() {
  let result = null;
  for (const rpcUrl of RPC_URLS) {
    try {
      result = await runWithRpc(rpcUrl);
      break;
    } catch {
      // failover to next RPC
    }
  }
  if (!result) {
    console.error("Failed to reach BNB Chain RPC endpoints");
    process.exit(1);
  }

  console.log("\nQuietYield Desk — Live 0xbow Privacy Pools v2 BNB Chain Verifier");
  console.log("================================================================");
  console.log(`RPC: ${result.rpcUrl} | BNB Block: #${result.blockNumber}\n`);
  for (const c of result.checks) {
    console.log(`${c.passed ? "[PASS]" : "[FAIL]"} ${c.name.padEnd(40)} ${c.detail}`);
  }
  const passed = result.checks.filter((c) => c.passed).length;
  console.log(`\nTOTAL: ${passed}/${result.checks.length} live BNB Chain checks PASSED`);

  const outIdx = process.argv.indexOf("--out");
  if (outIdx !== -1 && process.argv[outIdx + 1]) {
    const outPath = path.resolve(process.cwd(), process.argv[outIdx + 1]);
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          project: "quietyield-desk",
          network: "BNB Smart Chain (chainId 56)",
          verifiedAt: new Date().toISOString(),
          rpcUrl: result.rpcUrl,
          blockNumber: result.blockNumber,
          contracts: CONTRACTS,
          latestASPRoot: result.latestRoot,
          latestIPFSCID: result.latestCid,
          summary: { passed, total: result.checks.length, allPassed: passed === result.checks.length },
          checks: result.checks,
        },
        null,
        2
      ) + "\n"
    );
    console.log(`Wrote live verification artifact: ${outPath}`);
  }

  process.exit(passed === result.checks.length ? 0 : 1);
}

main();
