// Lògica d'acords compartida pel navegador i el servidor.
const ROOT = '(?:Do|Re|Mi|Fa|Sol|La|Si|[A-G])';
const CH = new RegExp(`^${ROOT}(?:#|b|♯|♭)?(?:maj|min|dim|aug|sus|add|m|M|º|°|\\+)?\\d*(?:\\([^)]*\\))?(?:(?:sus|add|maj|b|#|-)\\d+)*(?:\\/${ROOT}(?:#|b)?)?$`);
export const isChord = (t) => CH.test(t);
const NOISE = /^(\||\|\||-+|x\d+|\(?x\d+\)?|\d+x|\/|\.+|N\.C\.?|%|\*+)$/i;
export function isChordLine(l) {
  const tk = l.trim().split(/\s+/).filter((t) => t && !NOISE.test(t));
  return tk.length > 0 && tk.every(isChord);
}
const isSection = (l) => /^\s*\[[^\]]+\]\s*:?\s*$/.test(l) && !isChord(l.trim().slice(1, -1));

// "Acords a sobre de la lletra" -> "[G]Ara [D]cantem"
export function toInline(raw) {
  const L = raw.replace(/\r/g, '').replace(/\t/g, '    ').replace(/​/g, '').split('\n'), out = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    // Línia amb etiqueta + acords: "[Intro] C G Am"
    const lab = l.match(/^\s*\[([^\]]+)\]\s+(.+)$/);
    if (lab && !isChord(lab[1]) && isChordLine(lab[2])) { out.push(`[${lab[1]}]`); out.push(lab[2].trim().split(/\s+/).filter((t) => !NOISE.test(t)).map((c) => `[${c}]`).join('  ')); continue; }
    if (/\[[^\]]+\]/.test(l) && !isChordLine(l.replace(/[\[\]]/g, ' '))) { out.push(l.replace(/\s+$/, '')); continue; }
    if (l.trim() && isChordLine(l)) {
      const pos = []; l.replace(/\S+/g, (m, c) => { if (!NOISE.test(m)) pos.push([c, m]); });
      const nx = L[i + 1];
      if (nx !== undefined && nx.trim() && !isChordLine(nx) && !isSection(nx)) {
        let s = nx;
        const maxc = pos.at(-1)[0];
        if (s.length < maxc) s = s.padEnd(maxc, ' ');
        for (let k = pos.length - 1; k >= 0; k--) { const [c, m] = pos[k]; s = s.slice(0, c) + `[${m}]` + s.slice(c); }
        out.push(s.replace(/\s+$/, '')); i++;
      } else out.push(pos.map(([, m]) => `[${m}]`).join('  '));
    } else out.push(l.replace(/\s+$/, ''));
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const SH = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'], FL = ['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'];
const LAT = ['Do','Do#','Re','Re#','Mi','Fa','Fa#','Sol','Sol#','La','La#','Si'];
function tNote(n, k) {
  const latin = /^(Do|Re|Mi|Fa|Sol|La|Si)/.test(n);
  const m = n.match(latin ? /^(Do|Re|Mi|Fa|Sol|La|Si)(#|b|♯|♭)?/ : /^([A-G])(#|b|♯|♭)?/);
  const base = latin ? LAT.indexOf(m[1]) : SH.indexOf(m[1]);
  const acc = /#|♯/.test(m[2] || '') ? 1 : /b|♭/.test(m[2] || '') ? -1 : 0;
  const i = ((base + acc + k) % 12 + 24) % 12;
  return (latin ? LAT[i] : (m[2] && /b|♭/.test(m[2]) ? FL : SH)[i]) + n.slice(m[0].length);
}
export const transpose = (c, k) => !k ? c : c.split('/').map((p) => { try { return tNote(p, k); } catch { return p; } }).join('/');
export const chordsIn = (t = '') => [...t.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]).filter(isChord);
export const hasChords = (t) => chordsIn(t).length > 0;
