// Cerca de lletres a LRCLIB (lrclib.net), una base de dades oberta de lletres.
export const norm = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/\(.*?\)|\[.*?\]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const GENERIC = /^(popular|tradicional|traditional|anonim|desconegut)?$/;

const cache = new Map();
async function lrc(params) {
  const url = 'https://lrclib.net/api/search?' + new URLSearchParams(params);
  if (cache.has(url)) return cache.get(url);
  let err;
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'canconer/1.0' }, signal: AbortSignal.timeout(15000) });
      if (!r.ok) throw new Error('LRCLIB ' + r.status);
      const data = await r.json();
      cache.set(url, data);
      return data;
    } catch (e) { err = e; await new Promise((ok) => setTimeout(ok, 800 * (i + 1))); }
  }
  throw err;
}

export async function findLyrics(title, artist) {
  const t = norm(title), a = norm(artist);
  const useArtist = a && !GENERIC.test(a);
  const seen = new Map();
  const tries = [];
  if (useArtist) tries.push({ track_name: title, artist_name: artist.split(/[\/,&]| i | y | and /)[0].trim() });
  tries.push({ track_name: title });
  const bare = title.replace(/\(.*?\)/g, '').trim();
  if (bare !== title) tries.push(useArtist ? { track_name: bare, artist_name: artist } : { track_name: bare });
  tries.push({ q: `${title} ${useArtist ? artist : ''}`.trim() });
  for (const p of tries) {
    try { for (const x of await lrc(p)) if (x.plainLyrics && !seen.has(x.id)) seen.set(x.id, x); } catch {}
    if (seen.size >= 5) break;
  }
  return [...seen.values()].map((x) => {
    const xt = norm(x.trackName), xa = norm(x.artistName);
    let s = 0;
    if (xt === t) s += 50; else if (xt.includes(t) || t.includes(xt)) s += 25;
    if (useArtist) { if (xa === a) s += 40; else if (xa.includes(a) || a.includes(xa)) s += 25; else if (a.split(' ').some((w) => w.length > 2 && xa.includes(w))) s += 10; }
    if (/live|en directe|en vivo|remix|karaoke/i.test(x.trackName + ' ' + (x.albumName || ''))) s -= 8;
    return { score: s, title: x.trackName, artist: x.artistName, album: x.albumName, lyrics: x.plainLyrics.trim() };
  }).filter((x) => x.score >= 25).sort((x, y) => y.score - x.score).slice(0, 8);
}
