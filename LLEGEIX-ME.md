# El cançoner de la Collíssima

Una web on afegeixes una cançó (títol + artista) i **la lletra i els acords es busquen sols**:
la lletra a LRCLIB i els acords a Ultimate Guitar (i, si no hi són, a Catorze i a Cifra Club).
Si no es troben, pots enganxar acords de qualsevol web i es **converteixen sols** a acords
alineats, transposables i amagables.

Fitxers: `server.mjs` (servidor), `chord-search.mjs` (cerca d'acords),
`public/index.html` (web) i `public/chords.js` (alineació i transposició d'acords).

## Arrencar

Cal Node.js 20 o més nou. No hi ha dependències: no cal `npm install`.

```
node server.mjs
```

Obre http://localhost:3000 (o un altre port amb `PORT=3210`).

## Què fa

- Llista numerada amb cerca per número, títol, artista o lletra.
- **+ Afegeix cançó** → títol i artista → en desar busca la lletra automàticament.
  Amb «Busca la lletra» pots triar entre diverses versions.
- En desar una cançó nova es busquen també els acords.
- A la portada, «Busca acords (N)» i «Busca lletres (N)» omplen totes les que falten d'un cop.
  Si Ultimate Guitar respon «massa peticions», espera uns minuts i torna-ho a provar.
- Fitxa: transposició ±, mostra/amaga acords, llista d'acords usats, mida de lletra,
  desplaçament automàtic per tocar sense mans, imprimir.
- Edita: enganxa acords de Catorze / Cifra Club / Ultimate Guitar / on sigui i s'alineen sols
  (format `[G]Ara [D]cantem`). Accepta notació americana (C, Am…) i llatina (Do, Lam…).
- «Imprimeix el cançoner» → índex + totes les cançons, una per pàgina (desa com a PDF).

## Dades

Tot és a `data/songs.json` (fes-ne còpia). La primera arrencada importa les 49 cançons
de l'antic projecte (`data/repertori-original.json`) mantenint-ne els números.

## PIN de la colla

Si defineixes `CANCONER_PIN=1234`, cal el PIN per veure o tocar qualsevol cosa
(el comprova el servidor; sense PIN no surt cap lletra). Cada dispositiu el recorda.
Massa intents equivocats bloquegen aquella adreça 10 minuts.

## Versió a internet (Neon Functions)

`neon/index.mjs` és la mateixa app amb les cançons a Postgres. Per compilar-la:
`cd neon && npm install && node build.mjs` → `neon/dist/function.zip`.

## Publicar-ho a internet

És un sol procés Node que escriu a un fitxer, així que va a qualsevol servei que
executi Node amb disc persistent (Render amb disc, Railway, Fly.io, un VPS, una Raspberry…).
Comanda d'inici: `node server.mjs`. El port es llegeix de `PORT`.
