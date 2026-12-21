// Génère supabase/setup-complet.sql : toutes les migrations en un seul fichier
// « relançable » (si une partie existe déjà, elle est mise à jour sans erreur).
// Usage : npm run build:setup-sql
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dir = "supabase/migrations";
const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
const tables = [];

const idempotent = (sql) =>
  sql
    .replace(/^create table public\.(\w+) \(/gm, (_, t) => (tables.push(t), `create table if not exists public.${t} (`))
    .replace(/^create index (\w+) on/gm, "create index if not exists $1 on")
    .replace(/^create unique index (\w+) on/gm, "create unique index if not exists $1 on")
    .replace(/^create trigger (\w+) (before|after) (\w+) on ([\w.]+)/gm, "drop trigger if exists $1 on $4;\ncreate trigger $1 $2 $3 on $4")
    .replace(/^create policy ("[^"]+") on ([\w.]+)/gm, "drop policy if exists $1 on $2;\ncreate policy $1 on $2");

let out = `-- =====================================================================
-- HORMYX : installation complète de la base (fichier généré, ne pas modifier).
-- Copiez TOUT ce fichier dans Supabase → SQL Editor → New query → Run.
-- Vous pouvez le relancer sans risque : ce qui existe déjà est conservé.
-- Source : ${files.join(", ")}
-- =====================================================================
begin;
`;
for (const f of files) {
  out += `\n-- ---------------------------------------------------------------------\n-- ${f}\n-- ---------------------------------------------------------------------\n`;
  out += idempotent(readFileSync(`${dir}/${f}`, "utf8")).trim() + "\n";
}
const checks = [
  ...tables.map((t) => `to_regclass('public.${t}') is not null`),
  "to_regprocedure('public.touch_updated_at()') is not null",
  "to_regprocedure('public.is_subscriber(uuid)') is not null",
  "to_regprocedure('public.consume_scan(uuid,date,integer)') is not null",
  "to_regprocedure('public.consume_coach(uuid,date,integer)') is not null",
  "to_regprocedure('public.bump_funnel(text)') is not null",
  "to_regprocedure('public.admin_stats(integer)') is not null",
];
out += `
commit;

-- Vérification : doit afficher « OK »
select case when ${checks.join("\n  and ")}
  then 'OK : base HORMYX prête (${tables.length} tables)'
  else 'INCOMPLET : relancez tout le fichier'
end as resultat;
`;
writeFileSync("supabase/setup-complet.sql", out);
console.log(`supabase/setup-complet.sql (${tables.length} tables, ${files.length} migrations)`);
