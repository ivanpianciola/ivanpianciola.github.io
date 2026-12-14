# Contador y panel de métricas

Cuenta visitas y clics por link de ivanpianciola.github.io y los muestra en un panel privado.
Corre en Cloudflare Workers con base D1, ambos en el plan gratuito. Sin cookies, sin IP, sin anuncios.

## Instalación rápida

```
git clone https://github.com/ivanpianciola/ivanpianciola.github.io
cd ivanpianciola.github.io/worker
bash deploy.sh
```

El script hace todos los pasos de abajo. Solo te pide iniciar sesión en Cloudflare y pegar la clave del panel.

## Instalación manual (una sola vez, unos 10 minutos)

Necesitás Node.js y una cuenta gratuita de Cloudflare.

```
npm install -g wrangler
cd worker
wrangler login
wrangler d1 create ivan-links-stats
```

1. Copiá el `database_id` que muestra el último comando y pegalo en `wrangler.toml`, reemplazando `PEGAR_ACA_EL_ID`.
2. Creá las tablas y la clave de acceso al panel:

```
wrangler d1 execute ivan-links-stats --remote --file=schema.sql
wrangler secret put ADMIN_TOKEN
wrangler deploy
```

`ADMIN_TOKEN` es la clave que vas a escribir para entrar al panel. Usá una larga y que no uses en otro lado.

3. `wrangler deploy` muestra la URL del Worker, algo como `https://ivan-links-stats.TUSUBDOMINIO.workers.dev`.
   Esa URL es el panel (abrila y escribí la clave). Pegala también, sin barra final, en `STATS_URL` dentro de `index.html` y subí el cambio.
4. Abrí `https://ivanpianciola.github.io/?notrack=1` una vez en cada dispositivo tuyo para que no cuenten tus visitas.

## Qué guarda

Una fila por evento: fecha (hora de San Luis), si fue visita o clic, qué link, origen (Instagram, directo, WhatsApp...) y país aproximado.
Nada que identifique a una persona.

## Límites a tener en cuenta

- Una visita es una sesión de navegador, no una persona única.
- El navegador de Instagram suele ocultar de dónde viene la visita, por eso el Worker lo detecta también por el agente de usuario.
- Cualquiera que conozca la URL del Worker podría mandar eventos falsos. Se valida el origen y el formato, pero no es a prueba de abuso deliberado.
- Plan gratuito de D1: 100.000 escrituras por día, de sobra para esta página.
