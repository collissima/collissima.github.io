# El cançoner de la Collíssima

Web privada (amb PIN) on una colla d'amics posa cançons; la lletra i els acords es busquen sols.
Escriu en català a l'usuari. Llegeix `LLEGEIX-ME.md` per a la descripció funcional.

## Estructura
- `public/index.html` — tota la interfície (HTML+CSS+JS, mòdul). `public/chords.js` — alineació/transposició d'acords (compartit amb el servidor).
- `api.mjs` — API com a gestor web (Request → Response); rep un `store`, el PIN, els fitxers i la foto.
- `lyrics.mjs` (LRCLIB) i `chord-search.mjs` (Ultimate Guitar, després Catorze i Cifra Club).
- `server.mjs` — servidor local amb fitxer JSON (`PORT=3210 CANCONER_PIN=... node server.mjs`).
- `neon/index.mjs` — entrada de producció a Neon Functions; Postgres via l'API SQL HTTPS de Neon (sense dependències).

## Producció (Neon)
- Projecte `plain-dawn-03306096` (canconer-collissima), branca `br-misty-resonance-bgs5u3cn`, funció `canconer`.
- Web: https://collissima.github.io (GitHub Pages, repo públic `collissima/collissima.github.io`; es publica sola a cada push a `main` des de `public/`).
- API: https://br-misty-resonance-bgs5u3cn-canconer.compute.c-9.eu-central-1.aws.neon.tech/ (CORS a `api.mjs`).
- La foto de la colla NO va al repo (és públic): només a Neon (`files`) i a `privat/` local.
- Dades: taula `songs (id text pk, data jsonb)` i `files (name, type, b64)` (la foto `colla`). **Les dades bones són a Neon**; no les sobreescriguis amb `data/`.
- Secret `CANCONER_PIN` a la funció (no el posis al repositori).

## Publicar un canvi
1. `cd neon && npm install && node build.mjs` → `neon/dist/function.zip` i `function.zip.b64`.
2. Eina Neon `deploy_function` (project_id, branch_id, slug `canconer`, runtime `nodejs24`) amb `zip` = contingut de `function.zip.b64`. No cal tornar a passar `environment`: el PIN es manté.
3. Comprova amb `get_function` que l'estat és `completed` i prova la URL (sense PIN → 401; amb PIN → cançons).
El zip ha de ser petit (~20 KB): no afegeixis dependències ni imatges al paquet.
