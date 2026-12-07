#!/bin/sh
# Roda uma vez, na criação do volume. Cria o papel do app sem poderes de administração
# e o torna dono do banco e do schema public (migrações precisam de DDL, nada além disso).
set -e

: "${POSTGRES_APP_PASSWORD:?defina POSTGRES_APP_PASSWORD}"

# A senha entra como variável do psql (:'senha'), citada pelo próprio psql.
psql -v ON_ERROR_STOP=1 -v senha="$POSTGRES_APP_PASSWORD" -v banco="$POSTGRES_DB" \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<'SQL'
CREATE ROLE pentagon_app LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB PASSWORD :'senha';
ALTER DATABASE :"banco" OWNER TO pentagon_app;
ALTER SCHEMA public OWNER TO pentagon_app;
SQL
