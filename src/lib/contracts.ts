import { parseAbi } from "viem";

export const BNB_CHAIN_ID = 56;
export const BNB_RPC_PRIMARY = "https://bsc-dataseed.binance.org";
export const BNB_RPC_FALLBACK = "https://bsc-rpc.publicnode.com";

export const PRIVACY_POOLS_V2_BNB = {
  PoolVault: "0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed" as `0x${string}`,
  Entrypoint: "0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3" as `0x${string}`,
  ASPRegistry: "0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0" as `0x${string}`,
  USDT: "0x55d398326f99059fF775485246999027B3197955" as `0x${string}`,
} as const;

export const POOL_VAULT_ABI = parseAbi([
  "function aspRegistry() view returns (address)",
]);

export const ASP_REGISTRY_ABI = parseAbi([
  "function latestASPRoot() view returns (bytes32)",
  "function latestIPFSCID() view returns (string)",
]);

export const AAVE_V3_PPUSDT_BASE_APY_BPS = 640; // 6.40% reference APY for ppUSDT yield simulation

export function bscScanAddressUrl(addr: string): string {
  return `https://bscscan.com/address/${addr}`;
}
