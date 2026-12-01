#!/usr/bin/env bash
# Prueba supabase/esquema.sql en un PostgreSQL local o de CI.
# Uso: PGHOST=... PGPORT=... PGUSER=... bash tools/probar_sql.sh
set -euo pipefail
cd "$(dirname "$0")/.."
BD=cafehuila_prueba_$$
psql -q -v ON_ERROR_STOP=1 -d postgres -c "create database $BD" >/dev/null
trap 'psql -q -d postgres -c "drop database if exists $BD" >/dev/null 2>&1 || true' EXIT
P="psql -q -v ON_ERROR_STOP=1 -d $BD"
$P -f supabase/pruebas/simular_supabase.sql >/dev/null
$P -f supabase/esquema.sql 2>&1 | grep -v NOTICE || true
$P -f supabase/esquema.sql 2>&1 | grep -v NOTICE || true   # dos veces: debe ser idempotente
salida=$(psql -q -d $BD -f supabase/pruebas/reglas.sql 2>&1)
echo "$salida" | grep -E 'PASA|FALLA|ERROR' || true
pasa=$(echo "$salida" | grep -c '^PASA' || true)
falla=$(echo "$salida" | grep -cE '^FALLA|ERROR' || true)
echo "$pasa pruebas de reglas pasan, $falla fallan"
[ "$falla" -eq 0 ] && [ "$pasa" -ge 40 ]
