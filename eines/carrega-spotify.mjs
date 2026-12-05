// Carrega els enllaços de data/spotify.tsv a les cançons que encara no en tenen.
// Ús: CANCONER_PIN=xxxx node eines/carrega-spotify.mjs [URL de l'API]
// Cal que l'API ja accepti el camp `spotify` (api.mjs). No toca les que ja en tenen.
import { readFileSync } from 'node:fs';

const API = process.argv[2] || 'https://br-misty-resonance-bgs5u3cn-canconer.compute.c-9.eu-central-1.aws.neon.tech';
const PIN = process.env.CANCONER_PIN || '';
const headers = { 'content-type': 'application/json', 'x-pin': PIN };

const file = new URL('../data/spotify.tsv', import.meta.url);
const rows = readFileSync(file, 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.split('\t'));

const res = await fetch(API + '/api/songs', { headers });
if (!res.ok) throw new Error(`No puc llegir les cançons: ${res.status}`);
const songs = new Map((await res.json()).songs.map((s) => [s.id, s]));

let fets = 0, saltats = 0;
for (const [num, id, link, nom] of rows) {
  const s = songs.get(id);
  if (!s) { console.log(`#${num} ${nom}: ja no hi és`); continue; }
  if (s.spotify) { saltats++; continue; }
  const r = await fetch(`${API}/api/songs/${id}`, { method: 'PUT', headers, body: JSON.stringify({ spotify: link }) });
  const b = await r.json();
  if (!r.ok) { console.log(`#${num} ${nom}: error ${r.status} ${b.error || ''}`); continue; }
  if (b.song?.spotify !== link) throw new Error(`#${num}: l'API no desa el camp spotify (encara és la versió antiga?)`);
  fets++;
}
console.log(`Enllaços desats: ${fets}. Ja en tenien: ${saltats}.`);
