// Copie src/lib/plan.ts vers les Edge Functions (Deno), pour que le calcul
// du plan soit exactement le même côté navigateur et côté serveur.
// Usage : npm run sync:shared   (vérifié par les tests)
import { readFileSync, writeFileSync } from "node:fs";

export const HEADER = "// FICHIER GÉNÉRÉ par scripts/sync-shared.mjs depuis src/lib/plan.ts : ne pas modifier ici.\n";
const src = readFileSync(new URL("../src/lib/plan.ts", import.meta.url), "utf8");
writeFileSync(new URL("../supabase/functions/_shared/plan.ts", import.meta.url), HEADER + src);
console.log("supabase/functions/_shared/plan.ts mis à jour");
