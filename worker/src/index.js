import panel from './panel.html';

// Solo se aceptan eventos que vengan de tu sitio.
const ALLOWED_ORIGIN = 'https://ivanpianciola.github.io';
const BOOKINGS_ID = 'bookings-whatsapp';
const TZ_OFFSET_MS = -3 * 3600 * 1000; // San Luis, Argentina

const dayOf = (t) => new Date(t + TZ_OFFSET_MS).toISOString().slice(0, 10);

function classifySource(ua, ref) {
  if (/Instagram/i.test(ua)) return 'instagram'; // el navegador de Instagram suele ocultar el referrer
  if (/FBAN|FBAV/i.test(ua)) return 'facebook';
  if (!ref) return 'directo';
  let host = '';
  try { host = new URL(ref).hostname.replace(/^www\./, '').replace(/^m\./, ''); } catch (e) { return 'otro'; }
  if (host === 'ivanpianciola.github.io') return 'directo';
  if (/instagram\.com$/.test(host)) return 'instagram';
  if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(host)) return 'whatsapp';
  if (/(youtube\.com|youtu\.be)$/.test(host)) return 'youtube';
  if (/(facebook\.com|fb\.com|messenger\.com)$/.test(host)) return 'facebook';
  if (/(^|\.)(t\.co|twitter\.com|x\.com)$/.test(host)) return 'x';
  if (/google\./.test(host)) return 'google';
  return 'otro';
}

function cors(req) {
  const origin = req.headers.get('origin');
  return origin === ALLOWED_ORIGIN
    ? { 'access-control-allow-origin': origin, vary: 'origin' }
    : {};
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function recordHit(req, env) {
  const origin = req.headers.get('origin');
  if (origin && origin !== ALLOWED_ORIGIN) return new Response(null, { status: 403 });

  const text = await req.text();
  if (text.length > 512) return new Response(null, { status: 413 });

  let body;
  try { body = JSON.parse(text); } catch (e) { return new Response(null, { status: 400, headers: cors(req) }); }

  const kind = body.k;
  const id = String(body.id || '');
  if (!['view', 'click'].includes(kind) || !/^[a-z0-9-]{1,40}$/.test(id)) {
    return new Response(null, { status: 400, headers: cors(req) });
  }

  const ua = req.headers.get('user-agent') || '';
  if (/bot|crawl|spider|headless|preview/i.test(ua)) return new Response(null, { status: 204, headers: cors(req) });

  const now = Date.now();
  const src = kind === 'view' ? classifySource(ua, String(body.ref || '').slice(0, 300)) : '-';
  const country = (req.cf && req.cf.country) || '??';
  const city = ((req.cf && req.cf.city) || '').slice(0, 60);
  const camp = /^[a-z0-9_-]{1,40}$/.test(String(body.camp || '')) ? String(body.camp) : '';
  const sid = /^[a-z0-9]{6,32}$/.test(String(body.sid || '')) ? String(body.sid) : '';

  await env.DB
    .prepare('INSERT INTO hits (ts, day, kind, id, src, country, city, camp, sid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(now, dayOf(now), kind, id, src, country, city, camp, sid)
    .run();

  return new Response(null, { status: 204, headers: cors(req) });
}

async function readStats(req, env, url) {
  const auth = req.headers.get('authorization') || '';
  if (!env.ADMIN_TOKEN || !safeEqual(auth, 'Bearer ' + env.ADMIN_TOKEN)) {
    return json({ error: 'unauthorized' }, 401);
  }

  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get('days') || '30', 10) || 30));
  const now = Date.now();
  const from = dayOf(now - (days - 1) * 86400000);
  const prevFrom = dayOf(now - (2 * days - 1) * 86400000);

  const [daily, links, sources, countries, cities, camps, sess, heat, prev] = await env.DB.batch([
    env.DB.prepare(
      `SELECT day, kind, (id = ?1) AS b, COUNT(*) AS n FROM hits WHERE day >= ?2 GROUP BY day, kind, b`
    ).bind(BOOKINGS_ID, from),
    env.DB.prepare(
      `SELECT id, COUNT(*) AS n FROM hits WHERE day >= ?1 AND kind = 'click' GROUP BY id ORDER BY n DESC`
    ).bind(from),
    env.DB.prepare(
      `SELECT src, COUNT(*) AS n FROM hits WHERE day >= ?1 AND kind = 'view' GROUP BY src ORDER BY n DESC`
    ).bind(from),
    env.DB.prepare(
      `SELECT country, COUNT(*) AS n FROM hits WHERE day >= ?1 AND kind = 'view' GROUP BY country ORDER BY n DESC LIMIT 8`
    ).bind(from),
    env.DB.prepare(
      `SELECT city, country, COUNT(*) AS n FROM hits WHERE day >= ?1 AND kind = 'view' AND city != '' GROUP BY city, country ORDER BY n DESC LIMIT 10`
    ).bind(from),
    env.DB.prepare(
      `SELECT camp,
              SUM(kind = 'view') AS views,
              SUM(kind = 'click') AS clicks,
              SUM(kind = 'click' AND id = ?1) AS bookings
         FROM hits WHERE day >= ?2 AND camp != '' GROUP BY camp ORDER BY views DESC, clicks DESC LIMIT 15`
    ).bind(BOOKINGS_ID, from),
    env.DB.prepare(
      `SELECT COUNT(DISTINCT sid) AS sessions,
              COUNT(DISTINCT CASE WHEN kind = 'click' THEN sid END) AS clicked
         FROM hits WHERE day >= ?1 AND sid != ''`
    ).bind(from),
    env.DB.prepare(
      `SELECT CAST(strftime('%w', ts / 1000 - 10800, 'unixepoch') AS INTEGER) AS dow,
              CAST(strftime('%H', ts / 1000 - 10800, 'unixepoch') AS INTEGER) AS h,
              COUNT(*) AS n
         FROM hits WHERE day >= ?1 AND kind = 'view' GROUP BY dow, h`
    ).bind(from),
    env.DB.prepare(
      `SELECT kind, (id = ?1) AS b, COUNT(*) AS n FROM hits WHERE day >= ?2 AND day < ?3 GROUP BY kind, b`
    ).bind(BOOKINGS_ID, prevFrom, from),
  ]);

  return json({
    days,
    from,
    today: dayOf(now),
    daily: daily.results,
    links: links.results,
    sources: sources.results,
    countries: countries.results,
    cities: cities.results,
    camps: camps.results,
    sessions: sess.results[0] || { sessions: 0, clicked: 0 },
    heat: heat.results,
    prev: prev.results,
  });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (url.pathname === '/hit') {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
      if (req.method === 'POST') return recordHit(req, env);
      return new Response(null, { status: 405 });
    }
    if (url.pathname === '/api/stats' && req.method === 'GET') return readStats(req, env, url);

    if (url.pathname === '/' && req.method === 'GET') {
      return new Response(panel, {
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'x-robots-tag': 'noindex, nofollow',
          'content-security-policy':
            "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'",
        },
      });
    }
    return new Response('Not found', { status: 404 });
  },
};
