-- Una fila por evento. No se guarda IP, ni cookies, ni identificadores de persona.
CREATE TABLE IF NOT EXISTS hits (
  ts      INTEGER NOT NULL,  -- milisegundos Unix
  day     TEXT    NOT NULL,  -- AAAA-MM-DD en hora de San Luis (UTC-3)
  kind    TEXT    NOT NULL,  -- 'view' o 'click'
  id      TEXT    NOT NULL,  -- 'home' o el id del link (data-track)
  src     TEXT    NOT NULL,  -- origen de la visita (instagram, directo...) o '-' en clics
  country TEXT    NOT NULL,  -- pais aproximado segun Cloudflare
  city    TEXT    NOT NULL DEFAULT '', -- ciudad aproximada segun Cloudflare
  camp    TEXT    NOT NULL DEFAULT '', -- etiqueta de la publicacion (?s=...) si la hubo
  sid     TEXT    NOT NULL DEFAULT ''  -- id aleatorio de la sesion (vive solo mientras la pestana esta abierta)
);
CREATE INDEX IF NOT EXISTS idx_hits_day ON hits (day, kind);
