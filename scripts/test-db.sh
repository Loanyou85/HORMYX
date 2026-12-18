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
