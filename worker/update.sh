#!/usr/bin/env bash
# Actualiza un contador ya instalado: agrega las columnas nuevas (si faltan) y vuelve a publicar.
# Uso:  bash update.sh
cd "$(dirname "$0")"
export npm_config_cache="${TMPDIR:-/tmp}/ivan-npm-cache"
W="npx --yes wrangler@4"

echo "1/2 Agregando columnas a la base (si ya existen, el aviso 'duplicate column' es normal)..."
for COL in "city TEXT NOT NULL DEFAULT ''" "camp TEXT NOT NULL DEFAULT ''" "sid TEXT NOT NULL DEFAULT ''"; do
  $W d1 execute ivan-links-stats --remote -y --command "ALTER TABLE hits ADD COLUMN $COL" \
    || echo "   (columna ya existente, sigo)"
done

echo "2/2 Publicando la nueva versión..."
$W deploy
