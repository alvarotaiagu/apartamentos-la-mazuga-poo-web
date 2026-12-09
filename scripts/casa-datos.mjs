// data/conjunto.json → js/mundo/casa/datos.js (módulo JS: el 3D y el plan B lo importan sin fetch).
// Uso: node scripts/casa-datos.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const d = JSON.parse(readFileSync(join(raiz, 'data/conjunto.json'), 'utf8'));
writeFileSync(join(raiz, 'js/mundo/casa/datos.js'),
  '/* Generado por scripts/casa-datos.mjs desde data/conjunto.json. No editar a mano. */\nexport const CONJUNTO = ' + JSON.stringify(d) + ';\n');
console.log('js/mundo/casa/datos.js', JSON.stringify(d).length, 'bytes');
