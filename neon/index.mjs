// Entrada per a Neon Functions: la mateixa API, amb les cançons a Postgres.
// Parla amb Postgres per l'API SQL HTTPS de Neon (sense dependències).
// Variables: DATABASE_URL (la posa Neon) i CANCONER_PIN (secret).
import { createApi } from '../api.mjs';
import { html, chordsJs } from './assets.gen.mjs'; // generat per neon/build.mjs

const CS = process.env.DATABASE_URL;
const ENDPOINT = 'https://' + new URL(CS).hostname.replace(/^[^.]+\./, 'api.') + '/sql';
async function sql(query, params = []) {
  const r = await fetch(ENDPOINT, { method: 'POST', headers: { 'Neon-Connection-String': CS, 'content-type': 'application/json' }, body: JSON.stringify({ query, params }) });
  const b = await r.json();
  if (!r.ok) throw new Error(b.message || 'SQL ' + r.status);
  return b.rows;
}
const data = (v) => (typeof v === 'string' ? JSON.parse(v) : v);

const store = {
  all: async () => (await sql('SELECT data FROM songs')).map((r) => data(r.data)),
  get: async (id) => { const r = await sql('SELECT data FROM songs WHERE id = $1', [id]); return r[0] && data(r[0].data); },
  put: (s) => sql('INSERT INTO songs (id, data) VALUES ($1, $2::jsonb) ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data', [s.id, JSON.stringify(s)]),
  remove: (id) => sql('DELETE FROM songs WHERE id = $1', [id]),
};

let photo;
const handle = createApi({
  store,
  pin: process.env.CANCONER_PIN || '',
  photo: async () => {
    if (photo === undefined) { const r = await sql("SELECT b64 FROM files WHERE name = 'colla'"); photo = r[0] ? Buffer.from(r[0].b64, 'base64') : null; }
    return photo;
  },
  assets: {
    '/': { type: 'text/html; charset=utf-8', body: html },
    '/chords.js': { type: 'text/javascript; charset=utf-8', body: chordsJs },
  },
});

export default { fetch: (request) => handle(request) };
