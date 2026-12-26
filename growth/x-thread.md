> **STATUS: DRAFT ONLY — DO NOT POST WITHOUT YKOVIAAC'S EXPLICIT APPROVAL.**

# QuietYield Desk — X Launch Thread (`@Jumpman3000J`)

Tags: `@BNBCHAIN` · Live demo and repo links are filled in below (X counts each URL as 23 chars).

**1/5** — 224 chars

Public stablecoin invoices on BNB Chain leak your entire client roster, contractor splits, and treasury balance.

We built QuietYield Desk on 0xbow Privacy Pools v2 + @BNBCHAIN to fix B2B payouts in one non-custodial flow. 🧵

**2/5** — 167 chars

1/ Derive deterministic Privacy Pools v2 keys from a single EIP-191 wallet signature (no extra seed phrase) and mint shareable ?pay= private invoice links for clients.

**3/5** — 180 chars

2/ Settle client USDT into PoolVault, split subcontractor payouts internally with zero public amount/recipient linkage, and route idle funds into Aave v3 ppUSDT yield in one click.

**4/5** — 205 chars

3/ Privacy without compliance blind spots: QuietYield Desk reads live BNB Mainnet PoolVault, Entrypoint & ASPRegistry (latestASPRoot + latestIPFSCID) and exports a SHA-256 non-custodial compliance receipt.

**5/5** — 225 chars

Verified against live BNB Mainnet (block #141657588, 6/6 tests + 6/6 live contract checks via 1-command ./scripts/verify.sh) for the BNB Privacy Hackathon Privacy Pools v2 track.

Demo: https://quietyield-desk.netlify.app
Repo: https://github.com/ykoviaac/quietyield-desk
