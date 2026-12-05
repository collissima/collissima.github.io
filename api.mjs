// API del cançoner com a gestor web estàndard (Request -> Response).
// El fa servir tant el servidor local (server.mjs) com Neon Functions (neon/index.mjs).
// store: { all(), get(id), put(song), remove(id) }
import { findLyrics, norm } from './lyrics.mjs';
import { findChords } from './chord-search.mjs';

const json = (code, body) => new Response(JSON.stringify(body), { status: code, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
// Webs que poden cridar l'API des del navegador (la pàgina és a GitHub Pages).
const ORIGINS = ['https://collissima.github.io', 'http://localhost:3210', 'http://localhost:3000'];
function withCors(req, res) {
  const o = req.headers.get('origin');
  if (!o || !ORIGINS.includes(o)) return res;
  const h = new Headers(res.headers);
  h.set('access-control-allow-origin', o);
  h.set('access-control-allow-headers', 'content-type, x-pin');
  h.set('access-control-allow-methods', 'GET, POST, PUT, DELETE, OPTIONS');
  h.set('access-control-max-age', '86400');
  h.append('vary', 'origin');
  return new Response(res.body, { status: res.status, headers: h });
}
const clean = (v, max) => String(v ?? '').slice(0, max).trim();
// Enllaç de Spotify: accepta l'enllaç de compartir (amb ?si=…, intl-xx) o spotify:track:…
// i el deixa net (https://open.spotify.com/track/ID). Buit = sense enllaç; null = no vàlid.
export function spotifyLink(v) {
  const t = clean(v, 500);
  if (!t) return '';
  const m = t.match(/^(?:https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/|spotify:(track|album|playlist):)([A-Za-z0-9]{22})(?:[?#].*)?$/);
  return m ? `https://open.spotify.com/${m[1] || m[2]}/${m[3]}` : null;
}

export function createApi({ store, pin = '', assets, photo }) {
  // Límit d'intents de PIN equivocats per adreça: 10 cada 10 minuts.
  const fails = new Map();
  const ipOf = (req) => (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
  const pinOk = (req) => {
    if (!pin) return true;
    const ip = ipOf(req), now = Date.now();
    const f = (fails.get(ip) || []).filter((t) => now - t < 600000);
    if (f.length >= 10) return 'blocked';
    if (req.headers.get('x-pin') === pin) return true;
    f.push(now); fails.set(ip, f);
    return false;
  };

  return async (req) => withCors(req, req.method === 'OPTIONS' ? new Response(null, { status: 204 }) : await handle(req));

  async function handle(req) {
    const u = new URL(req.url);
    const p = u.pathname;
    try {
      if (!p.startsWith('/api/')) {
        const a = assets[p] || assets['/'];
        return new Response(a.body, { headers: { 'content-type': a.type, 'cache-control': 'no-cache' } });
      }
      const ok = pinOk(req);
      if (ok === 'blocked') return json(429, { error: 'Massa intents. Torna-ho a provar d’aquí a uns minuts.', pin: true });
      if (!ok) { await new Promise((r) => setTimeout(r, 600)); return json(401, { error: 'PIN incorrecte', pin: true }); }

      if (p === '/api/songs' && req.method === 'GET') return json(200, { songs: await store.all() });

      // La foto de la colla només es dona amb el PIN.
      const ph = p === '/api/photo' && (typeof photo === 'function' ? await photo() : photo);
      if (ph) return new Response(ph, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' } });

      if (p === '/api/lyrics' && req.method === 'GET')
        return json(200, { results: await findLyrics(u.searchParams.get('title') || '', u.searchParams.get('artist') || '') });

      if (p === '/api/songs' && req.method === 'POST') {
        const b = await req.json();
        const title = clean(b.title, 200);
        if (!title) return json(400, { error: 'Cal un títol' });
        const songs = await store.all();
        const dup = songs.find((s) => norm(s.title) === norm(title) && norm(s.artist) === norm(b.artist || ''));
        if (dup) return json(409, { error: `Ja hi és: #${dup.num} ${dup.title}`, song: dup });
        const now = new Date().toISOString();
        const song = { id: crypto.randomUUID(), num: Math.max(0, ...songs.map((s) => s.num || 0)) + 1, title, artist: clean(b.artist, 200), text: clean(b.text, 60000), source: clean(b.source, 300), createdAt: now, updatedAt: now };
        const sp = spotifyLink(b.spotify);
        if (sp === null) return json(400, { error: 'L’enllaç de Spotify no és vàlid' });
        if (sp) song.spotify = sp;
        if (!song.text) {
          const r = await findLyrics(song.title, song.artist).catch(() => []);
          if (r[0]) { song.text = r[0].lyrics; song.source = `Lletra: LRCLIB (${r[0].artist} – ${r[0].title})`; }
        }
        await store.put(song);
        return json(201, { song });
      }

      // Importació inicial (només si el cançoner és buit).
      if (p === '/api/import' && req.method === 'POST') {
        if ((await store.all()).length) return json(409, { error: 'El cançoner ja té cançons' });
        const list = await req.json();
        for (const s of list) await store.put(s);
        return json(200, { imported: list.length });
      }

      const mc = p.match(/^\/api\/songs\/([\w-]+)\/chords$/);
      if (mc && req.method === 'POST') {
        const s = await store.get(mc[1]);
        if (!s) return json(404, { error: 'No trobada' });
        const r = await findChords(s.title, s.artist);
        if (!r) return json(200, { found: false, song: s });
        if (!s.plain && s.text && !/\[[A-G]/.test(s.text)) s.plain = s.text;
        s.text = r.text; s.chordSource = `Acords: ${r.site} (${r.artist} – ${r.title})`; s.chordUrl = r.url;
        s.updatedAt = new Date().toISOString();
        await store.put(s);
        return json(200, { found: true, song: s });
      }

      const m = p.match(/^\/api\/songs\/([\w-]+)$/);
      if (m && (req.method === 'PUT' || req.method === 'DELETE')) {
        const s = await store.get(m[1]);
        if (!s) return json(404, { error: 'No trobada' });
        if (req.method === 'DELETE') { await store.remove(s.id); return json(200, { ok: true }); }
        const b = await req.json();
        if ('spotify' in b) {
          const sp = spotifyLink(b.spotify);
          if (sp === null) return json(400, { error: 'L’enllaç de Spotify no és vàlid' });
          if (sp) s.spotify = sp; else delete s.spotify;
        }
        for (const [k, max] of [['title', 200], ['artist', 200], ['text', 60000], ['source', 300], ['chordSource', 300], ['key', 10]])
          if (k in b) s[k] = clean(b[k], max);
        s.updatedAt = new Date().toISOString();
        await store.put(s);
        return json(200, { song: s });
      }
      return json(404, { error: 'No existeix' });
    } catch (e) {
      console.error(e);
      return json(500, { error: String(e.message || e) });
    }
  };
}
