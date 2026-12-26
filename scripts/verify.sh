#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "=== [1/4] TypeScript Typecheck ==="
npm run typecheck

echo ""
echo "=== [2/4] Unit & Privacy Engine Tests ==="
npm test

echo ""
echo "=== [3/4] Production Build ==="
npm run build

echo ""
echo "=== [4/4] Live 0xbow Privacy Pools v2 BNB Chain Verification ==="
node scripts/verify-live.mjs --out run.json

echo ""
echo "=== ALL CHECKS PASSED — Artifact saved to $ROOT_DIR/run.json ==="
