#!/usr/bin/env bash
# Publica el contador y el panel en tu cuenta de Cloudflare.
# Uso:  bash deploy.sh
# Te va a pedir: iniciar sesión en el navegador y pegar la clave del panel.
set -euo pipefail
cd "$(dirname "$0")"

command -v node >/dev/null || { echo "Falta Node.js. Instalalo desde https://nodejs.org y volvé a correr este script."; exit 1; }
# Caché propia: evita errores de permisos en ~/.npm
export npm_config_cache="${TMPDIR:-/tmp}/ivan-npm-cache"
W="npx --yes wrangler@4"

echo "1/5 Sesión en Cloudflare (si hace falta, se abre el navegador)..."
$W whoami >/dev/null 2>&1 || $W login

echo "2/5 Base de datos..."
if grep -q PEGAR_ACA_EL_ID wrangler.toml; then
  OUT=$($W d1 create ivan-links-stats </dev/null 2>&1 || true)
  ID=$(echo "$OUT" | grep -o '"database_id": *"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/')
  if [ -z "$ID" ]; then
    ID=$($W d1 info ivan-links-stats --json 2>/dev/null | grep -o '"uuid": *"[^"]*"' | head -1 | sed 's/.*"\([^"]*\)"$/\1/' || true)
  fi
  if [ -z "$ID" ]; then echo "No pude obtener el id de la base. Salida de Cloudflare:"; echo "$OUT"; exit 1; fi
  sed -i.bak "s/PEGAR_ACA_EL_ID/$ID/" wrangler.toml && rm -f wrangler.toml.bak
  echo "   Base creada: $ID"
else
  echo "   wrangler.toml ya tiene el id de la base."
fi

echo "3/5 Tablas..."
$W d1 execute ivan-links-stats --remote --file=schema.sql -y

echo "4/5 Publicando el Worker..."
$W deploy

echo "5/5 Clave del panel: pegá la clave que elegiste y apretá Enter (no se ve al pegar)."
$W secret put ADMIN_TOKEN

echo
echo "Listo. La URL de arriba (termina en workers.dev) es tu panel."
echo "Pegala en STATS_URL dentro de index.html, sin barra final."
