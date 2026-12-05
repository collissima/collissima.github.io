// El cançoner de la Collíssima — servidor local sense dependències (Node 20+).
// Desa les cançons a data/songs.json. PIN opcional: CANCONER_PIN=1234 node server.mjs
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi } from './api.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ROOT, 'data', 'songs.json');
const SEED = path.join(ROOT, 'data', 'repertori-original.json');
const PORT = Number(process.env.PORT || 3000);

let songs = [];
try { songs = JSON.parse(await fs.readFile(DATA, 'utf8')); }
catch {
  try {
    const seed = JSON.parse(await fs.readFile(SEED, 'utf8'));
    songs = (seed.songs || []).map((s) => ({ id: s.id, num: s.catalogNumber, title: s.title, artist: s.artist || '', text: s.chordText || '', source: s.chordText ? (s.sourceLicense || 'Importada') : '', createdAt: s.createdAt, updatedAt: s.updatedAt }));
  } catch {}
}
let saving = Promise.resolve();
const save = () => (saving = saving.then(async () => { await fs.writeFile(DATA + '.tmp', JSON.stringify(songs, null, 1)); await fs.rename(DATA + '.tmp', DATA); }));
await save();

const store = {
  all: async () => songs,
  get: async (id) => songs.find((s) => s.id === id),
  put: async (s) => { const i = songs.findIndex((x) => x.id === s.id); if (i < 0) songs.push(s); else songs[i] = s; await save(); },
  remove: async (id) => { songs = songs.filter((s) => s.id !== id); await save(); },
};
const assets = {
  '/': { type: 'text/html; charset=utf-8', body: await fs.readFile(path.join(ROOT, 'public', 'index.html')) },
  '/chords.js': { type: 'text/javascript; charset=utf-8', body: await fs.readFile(path.join(ROOT, 'public', 'chords.js')) },
};
const photo = await fs.readFile(path.join(ROOT, 'privat', 'colla.jpg')).catch(() => null);
const handle = createApi({ store, pin: process.env.CANCONER_PIN || '', assets, photo });

http.createServer(async (req, res) => {
  const chunks = []; for await (const c of req) chunks.push(c);
  const r = await handle(new Request(`http://${req.headers.host}${req.url}`, {
    method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
  }));
  res.writeHead(r.status, Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(PORT, () => console.log(`Cançoner a http://localhost:${PORT}  (${songs.length} cançons)`));
