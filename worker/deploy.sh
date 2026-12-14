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
if ! $W whoami 2>&1 | grep -qi "associated with the email"; then
  echo "   No hay sesión iniciada. Se abre el navegador: tocá Allow y volvé acá."
  $W login
fi

echo "2/5 Base de datos..."
UUID_RE='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
if grep -q PEGAR_ACA_EL_ID wrangler.toml; then
  OUT=$($W d1 create ivan-links-stats </dev/null 2>&1 || true)
  echo "$OUT"
  ID=$(echo "$OUT" | grep -Eo "$UUID_RE" | head -1 || true)
  if [ -z "$ID" ]; then
    echo "   La base quizás ya existe, la busco..."
    INFO=$($W d1 info ivan-links-stats 2>&1 || true)
    echo "$INFO"
    ID=$(echo "$INFO" | grep -Eo "$UUID_RE" | head -1 || true)
  fi
  if [ -z "$ID" ]; then echo "No pude obtener el id de la base. Copiame lo que se ve arriba."; exit 1; fi
  sed -i.bak "s/PEGAR_ACA_EL_ID/$ID/" wrangler.toml && rm -f wrangler.toml.bak
  echo "   Base lista: $ID"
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
