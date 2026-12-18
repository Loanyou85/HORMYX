#!/usr/bin/env bash
# Regroupe chaque Edge Function (et le code partagé _shared/) en UN fichier,
# à coller dans le tableau de bord Supabase (Edge Functions > Deploy > Via Editor).
# Usage : npm run bundle:functions   (Deno requis)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=deploy/supabase-functions
mkdir -p "$OUT"
for dir in supabase/functions/*/; do
  name=$(basename "$dir")
  [[ "$name" == _shared ]] && continue
  [[ -f "$dir/index.ts" ]] || continue
  {
    echo "// @ts-nocheck"
    echo "// $name : fichier généré par scripts/bundle-functions.sh depuis supabase/functions/$name. Ne pas modifier ici."
    deno bundle --quiet --external 'npm:*' --platform deno "$dir/index.ts"
  } > "$OUT/$name.ts"
  echo "$OUT/$name.ts"
done
