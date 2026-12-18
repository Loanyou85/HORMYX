#!/usr/bin/env bash
# Teste le tunnel paiement -> connexion auto -> plan -> app avec un faux backend.
set -euo pipefail
cd "$(dirname "$0")/.."
VITE_SUPABASE_URL=http://localhost:54399 VITE_SUPABASE_ANON_KEY=test-anon npx vite build --outDir dist-e2e --emptyOutDir >/dev/null
node tests/e2e/mock-backend.cjs & MOCK=$!
node tests/e2e/static-server.cjs & STATIC=$!
trap 'kill $MOCK $STATIC 2>/dev/null' EXIT
sleep 1
node tests/e2e/tunnel-paiement.cjs
