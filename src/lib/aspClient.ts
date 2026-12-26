import { createPublicClient, http } from "viem";
import { bsc } from "viem/chains";
import {
  ASP_REGISTRY_ABI,
  BNB_CHAIN_ID,
  BNB_RPC_FALLBACK,
  BNB_RPC_PRIMARY,
  POOL_VAULT_ABI,
  PRIVACY_POOLS_V2_BNB,
} from "./contracts";
import type { AspSnapshot } from "./v2Engine";

async function queryFromRpc(rpcUrl: string): Promise<AspSnapshot> {
  const client = createPublicClient({
    chain: bsc,
    transport: http(rpcUrl, { timeout: 10_000 }),
  });

  const [blockNumber, vaultRegistry, latestASPRoot, latestIPFSCID, entrypointCode] =
    await Promise.all([
      client.getBlockNumber(),
      client.readContract({
        address: PRIVACY_POOLS_V2_BNB.PoolVault,
        abi: POOL_VAULT_ABI,
        functionName: "aspRegistry",
      }),
      client.readContract({
        address: PRIVACY_POOLS_V2_BNB.ASPRegistry,
        abi: ASP_REGISTRY_ABI,
        functionName: "latestASPRoot",
      }),
      client.readContract({
        address: PRIVACY_POOLS_V2_BNB.ASPRegistry,
        abi: ASP_REGISTRY_ABI,
        functionName: "latestIPFSCID",
      }),
      client.getBytecode({ address: PRIVACY_POOLS_V2_BNB.Entrypoint }),
    ]);

  return {
    chainId: BNB_CHAIN_ID,
    rpcUrl,
    blockNumber: Number(blockNumber),
    poolVaultAddress: PRIVACY_POOLS_V2_BNB.PoolVault,
    entrypointAddress: PRIVACY_POOLS_V2_BNB.Entrypoint,
    aspRegistryAddress: PRIVACY_POOLS_V2_BNB.ASPRegistry,
    vaultMatchesRegistry:
      vaultRegistry.toLowerCase() === PRIVACY_POOLS_V2_BNB.ASPRegistry.toLowerCase(),
    latestASPRoot,
    latestIPFSCID,
    entrypointCodeBytes: entrypointCode ? (entrypointCode.length - 2) / 2 : 0,
    checkedAt: new Date().toISOString(),
  };
}

export async function fetchLiveAspSnapshot(): Promise<AspSnapshot> {
  try {
    return await queryFromRpc(BNB_RPC_PRIMARY);
  } catch {
    return await queryFromRpc(BNB_RPC_FALLBACK);
  }
}
