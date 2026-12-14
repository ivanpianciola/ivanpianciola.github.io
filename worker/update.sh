#!/usr/bin/env bash
# Actualiza un contador ya instalado: agrega la columna de ciudad (si falta) y vuelve a publicar.
# Uso:  bash update.sh
cd "$(dirname "$0")"
export npm_config_cache="${TMPDIR:-/tmp}/ivan-npm-cache"
W="npx --yes wrangler@4"

echo "1/2 Agregando la columna de ciudad a la base..."
$W d1 execute ivan-links-stats --remote -y --command "ALTER TABLE hits ADD COLUMN city TEXT NOT NULL DEFAULT ''" \
  || echo "   (si dice 'duplicate column', ya estaba agregada: está bien)"

echo "2/2 Publicando la nueva versión..."
$W deploy
