#!/usr/bin/env bash
# Teste les migrations et la RLS sur un PostgreSQL local jetable (base hormyx_test).
# Prérequis : PostgreSQL 16 lancé localement, utilisateur système "postgres".
set -euo pipefail
DB=hormyx_test
su postgres -c "dropdb --if-exists $DB && createdb $DB"
run() { su postgres -c "psql -v ON_ERROR_STOP=1 -q -X -d $DB -f $1"; }
run supabase/tests/auth_stub.sql
for f in supabase/migrations/*.sql; do run "$f"; done
run supabase/tests/rls_test.sql

# Fichier d'installation unique (supabase/setup-complet.sql) : base vide, relance, base partielle.
node scripts/build-setup-sql.mjs >/dev/null
for scenario in vide relance partielle; do
  su postgres -c "dropdb --if-exists $DB && createdb $DB"
  run supabase/tests/auth_stub.sql
  if [ "$scenario" = partielle ]; then
    # Cas réel : le 4e fichier lancé seul a créé son tableau, mais rien d'autre n'existe.
    sed -n '/^create table public.weekly_checks/,/^);/p' supabase/migrations/20261221000000_suivi.sql > /tmp/partiel.sql
    run /tmp/partiel.sql
  fi
  run supabase/setup-complet.sql > /tmp/setup-out.txt
  [ "$scenario" = relance ] && run supabase/setup-complet.sql > /tmp/setup-out.txt
  grep -q "OK : base HORMYX prête" /tmp/setup-out.txt || { echo "setup-complet ($scenario) : vérification finale KO"; cat /tmp/setup-out.txt; exit 1; }
  run supabase/tests/rls_test.sql > /dev/null
  echo "setup-complet ($scenario) : OK"
done
