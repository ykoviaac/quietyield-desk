# QuietYield Desk — 0xbow Privacy Pools v2 B2B Treasury on BNB Chain

**QuietYield Desk** is a private B2B invoicing, shielded subcontractor split-payout, and Aave v3 `ppUSDT` yield treasury desk built for BNB Chain freelancers and agencies using **0xbow Privacy Pools v2**.

## Live Links
- **Live App:** https://quietyield-desk.netlify.app
- **Narrated Demo Video (1:44):** https://quietyield-desk.netlify.app/demo.html · direct MP4: https://quietyield-desk.netlify.app/demo.mp4
- **GitHub Repo:** https://github.com/ykoviaac/quietyield-desk (MIT)
- **Slides:** `slides/slide-1.png` … `slides/slide-4.png` (1280×720)

## Current Scope
The desk derives v2 keys from a wallet signature, builds `?pay=` invoice links, and reads the live BNB mainnet 0xbow ASP registry (`PoolVault.aspRegistry()`, `ASPRegistry.latestASPRoot()`, `latestIPFSCID()`). Shielded notes, subcontractor splits, and the Aave v3 `ppUSDT` yield route are modeled client-side in this build; the app does not submit Privacy Pools transactions yet. The exported SHA-256 receipt records the live ASP registry state and is not itself a zero-knowledge inclusion proof. Real pool deposits/withdrawals, ASP inclusion proofs, and the ragequit exit are roadmap items.

## Why QuietYield Desk
Public B2B stablecoin invoices leak client rosters, contractor splits, and agency treasury balances on-chain. QuietYield Desk chains **4 Privacy Pools v2 features** in a single non-custodial flow:

1. **Wallet-Derived v2 Keys + Private Payment Request Links** — Derive deterministic v2 spending/nullifier keys from a single EIP-191 wallet signature (no extra seed phrase) and mint shareable `?pay=...` private invoice links.
2. **Shielded USDT Deposit + Internal Private Transfer** — Settle client invoices into `PoolVault` and split payouts internally with subcontractors with zero public amount or recipient linkage.
3. **1-Click Private Aave v3 `ppUSDT` Yield Route** — Route idle shielded USDT into yield-bearing `ppUSDT` notes without exposing the agency's main wallet.
4. **Live 0xbow ASP Compliance Proof** — Queries live BNB Chain mainnet (`chainId 56`) `PoolVault`, `Entrypoint`, and `ASPRegistry` (`latestASPRoot()`, `latestIPFSCID()`) and exports a SHA-256 non-custodial compliance receipt with zero counterparty disclosure.

## Verified 0xbow Privacy Pools v2 BNB Mainnet Contracts
| Contract | BNB Chain Address | Live Read |
|---|---|---|
| `PoolVault` | `0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed` | `aspRegistry()` |
| `Entrypoint` | `0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3` | Live proxy bytecode |
| `ASPRegistry` | `0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0` | `latestASPRoot()`, `latestIPFSCID()` |

## 1-Command Judge Verification
```bash
npm install
./scripts/verify.sh
```
Runs TypeScript typecheck, Vitest unit/privacy tests, production Vite build, and live BNB Chain RPC verification against the 0xbow Privacy Pools v2 contracts, writing `run.json`.

## Disclosure
Built with AI-assisted development tooling for the BNB Privacy Hackathon (Privacy Pools v2 track). MIT Licensed.
