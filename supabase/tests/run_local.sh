#!/usr/bin/env bash
# Recria um banco local, aplica stub + migrations e roda os testes.
# Uso: supabase/tests/run_local.sh   (requer psql e um Postgres 15+ local)
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
DB="${DB:-avcollectr_test}"
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$DIR/00_supabase_stub.sql"
for f in "$DIR"/../migrations/*.sql; do
  echo "→ $(basename "$f")"
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
psql -v ON_ERROR_STOP=1 -d "$DB" -f "$DIR/10_business_rules_test.sql"
