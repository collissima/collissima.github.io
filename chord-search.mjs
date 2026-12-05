// Cerca d'acords: Ultimate Guitar primer, després Catorze i, si no, Cifra Club.
// Retorna { text (format [G]lletra), site, title, artist, url } o null.
import { toInline, chordsIn } from './public/chords.js';

const UA = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36', 'Accept-Language': 'ca,es;q=0.8,en;q=0.6' };
const norm = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const GENERIC = /^(popular|populars|cancons populars|tradicional.*|traditional|anonim|desconegut)?$/;
const ENT = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', apos: "'", rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', middot: '·', iexcl: '¡', iquest: '¿', laquo: '«', raquo: '»', ndash: '–', mdash: '—', ordf: 'ª', ordm: 'º', bull: '•', szlig: 'ß', acute: "'", grave: "'" };
const decode1 = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENT[n] ?? accent(n) ?? m);
// Alguns webs (Cifra Club) fan servir &#146; i companyia, que són de Windows-1252: ’ “ ” … en lloc de caràcters de control.
const CP1252 = ['€', '', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '', 'Ž', '', '', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '', 'ž', 'Ÿ'];
const decode = (s) => decode1(decode1(s)).replace(/[\u0080-\u009f]/g, (c) => CP1252[c.charCodeAt(0) - 0x80])
  .replace(/l[•∙]l/g, 'l·l'); // ela geminada escrita amb &bull;
// &aacute; &ntilde; &ccedil; ...
function accent(n) {
  const m = n.match(/^([a-zA-Z])(acute|grave|uml|circ|tilde|cedil)$/);
  if (!m) return null;
  const mark = { acute: '́', grave: '̀', uml: '̈', circ: '̂', tilde: '̃', cedil: '̧' }[m[2]];
  return (m[1] + mark).normalize('NFC');
}

async function get(url) {
  for (let i = 0; i < 3; i++) {
    let wait = 1200;
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(15000) });
      if (r.status === 404) return null;
      if (r.ok) return await r.text();
      if (r.status === 429) wait = 8000 * (i + 1); // massa peticions: espera
    } catch {}
    await new Promise((ok) => setTimeout(ok, wait));
  }
  return null;
}

function matchScore(t, a, ct, ca) {
  t = norm(t); ct = norm(ct); a = norm(a); ca = norm(ca);
  let s = 0;
  if (ct === t) s += 50; else if (ct.startsWith(t) || t.startsWith(ct)) s += 30; else return 0;
  if (a && !GENERIC.test(a)) {
    if (ca === a) s += 40; else if (ca.includes(a) || a.includes(ca)) s += 30;
    else if (a.split(' ').some((w) => w.length > 2 && ca.includes(w))) s += 15;
    else s -= 30;
  }
  return s;
}

// Neteja un full d'acords en text pla: treu tablatures, capçaleres i soroll.
function cleanSheet(txt) {
  const lines = txt.replace(/\r/g, '').replace(/​/g, '').split('\n');
  const out = [];
  for (const l of lines) {
    if (/^\s*[eBGDAEbgdae]?\s*\|[-\d|hpbr\/\\~x ]{6,}/.test(l)) continue;        // tablatura
    if (/^[-=_*]{4,}\s*$/.test(l.trim())) continue;                              // separadors
    if (/https?:\/\/|www\.|e-?mail|@\w+\.|tabbed by|transcri/i.test(l)) continue;
    if (/^\s*(por|by|de)\s*:\s*\S[^\n]{0,40}$/i.test(l)) continue;                // «by: Nom» (amb dos punts: «Des de Sau…» és lletra)
    if (/^\s*(capo|tuning|afinaci|key|tono|tom)\b/i.test(l)) { out.push(`{comment: ${l.trim()}}`); continue; }
    out.push(l);
  }
  return out.join('\n').replace(/^\s*\n+/, '').replace(/\n{3,}/g, '\n\n').trim();
}

// Treu el text que hi ha abans del primer acord (presentacions, webs, títol repetit).
function trimHead(text) {
  const L = text.split('\n');
  let i = L.findIndex((l) => chordsIn(l).length);
  if (i < 0) return text;
  while (i > 0 && (!L[i - 1].trim() || /^\s*\[[^\]]+\]\s*$/.test(L[i - 1]) || /^\{/.test(L[i - 1]))) i--;
  return L.slice(i).join('\n').trim();
}
function plausible(text) {
  const ch = chordsIn(text);
  const lyricLines = text.split('\n').filter((l) => l.replace(/\[[^\]]*\]/g, '').trim().length > 8).length;
  return ch.length >= 6 && lyricLines >= 4;
}

// ---------- Ultimate Guitar ----------
const store = (html) => {
  const m = html && html.match(/class="js-store" data-content="([^"]+)"/);
  return m ? JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')) : null;
};
async function ultimateGuitar(title, artist) {
  const useArtist = artist && !GENERIC.test(norm(artist));
  const bare = title.replace(/\(.*?\)/g, '').trim();
  const qs = [...new Set([`${bare} ${useArtist ? artist.split(/[\/,&]| i | y | and /)[0] : ''}`.trim(), bare])];
  let res = [];
  for (const q of qs) {
    const s = store(await get('https://www.ultimate-guitar.com/search.php?search_type=title&value=' + encodeURIComponent(q)));
    res = res.concat((s?.store?.page?.data?.results || []).filter((r) => r.type === 'Chords' && !r.marketing_type));
    if (res.some((r) => matchScore(title, useArtist ? artist : '', r.song_name, r.artist_name) >= 45)) break;
  }
  const cands = res.map((r) => ({ r, sc: matchScore(title, useArtist ? artist : '', r.song_name, r.artist_name) }))
    .filter((x) => x.sc >= 45)
    .sort((x, y) => y.sc - x.sc || (y.r.votes || 0) * (y.r.rating || 0) - (x.r.votes || 0) * (x.r.rating || 0));
  for (const { r } of cands.slice(0, 3)) {
    const t = store(await get(r.tab_url));
    const content = t?.store?.page?.data?.tab_view?.wiki_tab?.content;
    if (!content) continue;
    const raw = decode(content.replace(/\[tab\]|\[\/tab\]/g, '').replace(/\[ch\]([^[]*)\[\/ch\]/g, '$1'));
    const text = trimHead(toInline(cleanSheet(raw)));
    if (plausible(text)) return { text, site: 'Ultimate Guitar', title: decode(r.song_name), artist: decode(r.artist_name), url: r.tab_url };
  }
  return null;
}

// ---------- Cifra Club ----------
const slug = (s) => norm(s).replace(/\s+/g, '-');
async function cifraClub(title, artist) {
  if (!artist || GENERIC.test(norm(artist))) return null;
  const arts = [artist, artist.split(/[\/,&]| i | y | and /)[0]].map(slug);
  const tits = [title, title.replace(/\(.*?\)/g, '')].map(slug);
  for (const a of new Set(arts)) for (const t of new Set(tits)) {
    const url = `https://www.cifraclub.com/${a}/${t}/`;
    const html = await get(url);
    const m = html && html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/);
    if (!m) continue;
    const raw = decode(m[1].replace(/<span class="tablatura">[\s\S]*?<\/span>\s*<\/span>/g, '').replace(/<[^>]+>/g, ''));
    const text = trimHead(toInline(cleanSheet(raw)));
    if (plausible(text)) return { text, site: 'Cifra Club', title, artist, url };
  }
  return null;
}

// ---------- Catorze (catorze.cat) ----------
// Acords en notació llatina (DO, LAm, FA#…) dins la lletra: els passem a americana (C, Am, F#…).
const LATIN = { DO: 'C', RE: 'D', MI: 'E', FA: 'F', SOL: 'G', LA: 'A', SI: 'B' };
const fromLatin = (c) => c.trim().replace(/^(DO|RE|MI|FA|SOL|LA|SI)/i, (m) => LATIN[m.toUpperCase()]);
const strip = (h) => decode(h.replace(/<[^>]+>/g, ''));
function catorzeSheet(html) {
  const m = html && html.match(/<section id="lletra">([\s\S]*?)<\/section>/);
  if (!m) return '';
  const raw = m[1]
    .replace(/<span class="chord_?"[^>]*>([\s\S]*?)<\/span>/g, (_, c) => `[${c.replace(/<m>([\s\S]*?)<\/m>/g, (__, x) => fromLatin(strip(x))).replace(/<[^>]+>/g, '').replace(/\s+/g, '')}]`)
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p)>/gi, '\n');
  return strip(raw).split('\n').map((l) => l.replace(/[ \u00a0]+/g, ' ').trimEnd()).join('\n');
}
async function catorze(title, artist) {
  const useArtist = artist && !GENERIC.test(norm(artist));
  const bare = title.replace(/\(.*?\)/g, '').trim();
  const first = useArtist ? artist.split(/[\/,&]| i | y | and /)[0].trim() : '';
  const score = (ct, ca) => {
    // Si Catorze la posa com a «Cançons populars», mirem només el títol.
    const sc = matchScore(title, useArtist && !GENERIC.test(norm(ca)) ? artist : '', ct, ca);
    if (sc) return sc;
    // «Serrallonga» dins «Torna, torna, Serrallonga»: només si l'artista és el mateix.
    return useArtist && norm(ca) === norm(artist) && ` ${norm(ct)} `.includes(` ${norm(bare)} `) ? 50 : 0;
  };
  let res = [];
  for (const q of [...new Set([`${bare} ${first}`.trim(), bare])]) {
    const html = await get('https://www.catorze.cat/cercador.html?order_by=relevance&text=' + encodeURIComponent(q));
    for (const [a] of (html || '').matchAll(/<article class="c-item[\s\S]*?<\/article>/g)) {
      const t = a.match(/<a\s+href="(https:\/\/www\.catorze\.cat\/acords\/[^"]+)"[^>]*class="c-item__title-link"[^>]*>([\s\S]*?)<\/a>/);
      if (!t || !/\(acords\)\s*$/i.test(strip(t[2]))) continue;
      const ca = strip((a.match(/class="m-author[^"]*"[^>]*>\s*<a\s[^>]*>([\s\S]*?)<\/a>/) || [])[1] || '').trim();
      const ct = strip(t[2]).replace(/\s*\(acords\)\s*$/i, '').trim();
      res.push({ url: t[1], ct, ca, sc: score(ct, ca) });
    }
    if (res.some((r) => r.sc >= 45)) break;
  }
  const cands = res.filter((r) => r.sc >= 45).sort((x, y) => y.sc - x.sc)
    .filter((r, i, l) => l.findIndex((o) => o.url === r.url) === i);
  for (const r of cands.slice(0, 3)) {
    // La secció «lletra» de Catorze només té la cançó: no cal retallar-ne el començament.
    const text = cleanSheet(catorzeSheet(await get(r.url)));
    if (plausible(text)) return { text, site: 'Catorze', title: r.ct, artist: r.ca, url: r.url };
  }
  return null;
}

export async function findChords(title, artist) {
  return (await ultimateGuitar(title, artist).catch(() => null))
    || (await catorze(title, artist).catch(() => null))
    || (await cifraClub(title, artist).catch(() => null));
}
