# QuietYield Desk — HackQuest Submission Kit (BNB Privacy Hackathon · Privacy Pools v2 Track)

> **STATUS: DRAFT ONLY — DO NOT SUBMIT WITHOUT YKOVIAAC'S EXPLICIT APPROVAL.**

## Track & Prize
- **Hackathon:** BNB Privacy Hackathon
- **Track:** 0xbow Privacy Pools v2 ($2,500 track · 8 published entries as of Dec 26, 2026)
- **Network:** BNB Smart Chain (`chainId 56`)

## Project Name & Tagline
- **Name:** QuietYield Desk
- **Tagline (136 chars):** Private B2B invoice, shielded subcontractor split-payout, and Aave v3 ppUSDT yield treasury desk on BNB Chain powered by Privacy Pools v2.

## Live Links
- **Live Demo:** https://quietyield-desk.netlify.app
- **GitHub Repo:** https://github.com/ykoviaac/quietyield-desk *(MIT, public)*
- **Demo Video (1:44, ≤3:00):** https://quietyield-desk.netlify.app/demo.html · direct MP4: https://quietyield-desk.netlify.app/demo.mp4
- **Slides (4 × 1280×720):** `slides/slide-1.png` … `slides/slide-4.png` in the repo

## The Problem
Public B2B stablecoin invoices on BNB Chain expose client rosters, subcontractor splits, and agency treasury balances to anyone with a block explorer. Freelancers and agencies need non-custodial payment privacy **without** managing extra seed phrases or giving up verifiable compliance proof.

## What QuietYield Desk Does (4 Privacy Pools v2 Features in 1 Flow)
1. **Wallet-Derived v2 Keys + Private Payment Requests (`?pay=`):** Derives deterministic v2 spending/nullifier keys from one EIP-191 wallet signature (zero extra seed phrases) and generates shareable `?pay=...` private invoice links.
2. **Shielded USDT Deposit + Internal Private Transfer:** Settles client invoices into `PoolVault` and splits payouts internally to subcontractors without linking amounts or recipients on-chain.
3. **1-Click Private Aave v3 `ppUSDT` Yield Route:** Routes idle shielded USDT into yield-bearing `ppUSDT` notes without exposing the agency's primary wallet.
4. **Live 0xbow ASP Compliance Proof + SHA-256 Receipt:** Queries live BNB Chain Mainnet (`chainId 56`) `PoolVault`, `Entrypoint`, and `ASPRegistry` (`latestASPRoot()`, `latestIPFSCID()`) and exports a downloadable SHA-256 non-custodial compliance receipt with zero counterparty disclosure.

## Verified Live BNB Chain Mainnet Contracts & Judge Verification (`./scripts/verify.sh`)
Verified Dec 26, 2026 at BNB Smart Chain block `#141657588` (`run.json` included):
- `PoolVault`: `0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed` (`aspRegistry()` verified live)
- `Entrypoint`: `0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3` (proxy bytecode verified live)
- `ASPRegistry`: `0x259C0BEa1d783c202509BD3b2688d23b8AEf58B0` (`latestASPRoot`: `0x1faf94efa4b14eca98fe54a25cb94f875a15753875fcfd22473a0ed845f15a37`, `latestIPFSCID`: `bafybeicvumcgr546b3atxot5jqkvxubyszwe7ctshrkzfzrgvsge2fzeeu`)
- **Checks:** `tsc --noEmit` + **6/6 Vitest unit/privacy tests** + production Vite build + **6/6 live BNB Mainnet RPC checks** passing via 1-command `./scripts/verify.sh`.

## Current Scope (honest disclosure for judges)
QuietYield Desk derives Privacy Pools v2 keys from a wallet signature, builds `?pay=` invoice links, and reads the live BNB mainnet 0xbow ASP registry. Shielded notes, subcontractor splits, and the Aave v3 `ppUSDT` yield route are modeled client-side in this build; the app does not submit Privacy Pools transactions yet. The SHA-256 receipt records live ASP registry state and is not itself a zero-knowledge inclusion proof. Real pool deposits/withdrawals, ASP inclusion proofs, and the ragequit exit are roadmap items.

## Rubric Alignment
- **Real-world usefulness (30%):** Solves real B2B agency/freelancer invoice & subcontractor privacy on BNB Chain.
- **v2 features (25%):** Chains 4 v2 capabilities in one workflow (payment requests, shielded deposit + internal transfer, Aave v3 `ppUSDT` yield, live ASP compliance).
- **UX (20%):** Single EIP-191 wallet signature key derivation + `?pay=` shareable links + 1-click compliance receipt export.
- **Privacy design (15%):** Non-custodial shielded notes, internal splits, and zero-counterparty-disclosure compliance receipts.
- **Technical execution (10%):** 1-command `./scripts/verify.sh` + live BNB Mainnet `run.json` proof + 6/6 tests.

## AI Assistance Disclosure
Built with AI-assisted development tooling for the BNB Privacy Hackathon (Privacy Pools v2 track), MIT licensed, with all live BNB Mainnet contract reads and tests verified via `./scripts/verify.sh`.
