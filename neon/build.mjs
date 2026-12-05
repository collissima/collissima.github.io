// Compila la funció de Neon: node neon/build.mjs  ->  neon/dist/function.zip
// Requereix: npm install (a la carpeta neon/) per tenir esbuild i pg.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const read = (f) => fs.readFile(path.join(ROOT, 'public', f), 'utf8');
await fs.writeFile(path.join(HERE, 'assets.gen.mjs'),
  `export const html = ${JSON.stringify(await read('index.html'))};\nexport const chordsJs = ${JSON.stringify(await read('chords.js'))};\n`);

await fs.mkdir(path.join(HERE, 'dist'), { recursive: true });
await build({
  entryPoints: [path.join(HERE, 'index.mjs')],
  bundle: true, platform: 'node', target: 'node24', format: 'esm',
  outfile: path.join(HERE, 'dist', 'index.mjs'),
  banner: { js: "import{createRequire as ___cr}from'module';import{fileURLToPath as ___f}from'url';import{dirname as ___d}from'path';const require=___cr(import.meta.url);const __filename=___f(import.meta.url);const __dirname=___d(__filename);" },
  minify: true,
});
const zip = path.join(HERE, 'dist', 'function.zip');
await fs.rm(zip, { force: true });
if (process.platform === 'win32')
  execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${path.join(HERE, 'dist', 'index.mjs')}' -DestinationPath '${zip}'`]);
else execFileSync('zip', ['-j', zip, path.join(HERE, 'dist', 'index.mjs')]);
await fs.writeFile(zip + '.b64', (await fs.readFile(zip)).toString('base64'));
console.log('OK', zip, (await fs.stat(zip)).size, 'bytes');
