#!/bin/sh
set -e

# Aplica migrações e confere os seeds antes de subir. Desligue com MIGRAR_NO_INICIO=false.
if [ "${MIGRAR_NO_INICIO:-true}" = "true" ]; then
  node migrar.mjs
fi

exec "$@"
