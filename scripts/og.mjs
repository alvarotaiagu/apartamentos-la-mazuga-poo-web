/* img/og.jpg (1200×630) a partir de la foto de la fachada del jardín de los dueños, la de más resolución que hay
   (ref/origen/wordpress/P1080702.jpg, 4000×3000), con la misma corrección suave que la galería. Recorte apaisado
   centrado en la casa.   node scripts/og.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/package.json');
const sharp = require('sharp');
const orig = path.join(RAIZ, 'ref/origen/wordpress/P1080702.jpg');
const fuente = fs.existsSync(orig) ? orig : path.join(RAIZ, 'img/fotos/fuera-fachada-sur-1600.jpg');
const m = await sharp(fuente).rotate().metadata();
const W = m.autoOrient?.width ?? m.width, H = m.autoOrient?.height ?? m.height;
const alto = Math.round(W * 630 / 1200);
const top = Math.max(0, Math.min(H - alto, Math.round((H - alto) * .42)));
await sharp(fuente).rotate().extract({ left: 0, top, width: W, height: alto }).resize(1200, 630)
  .normalise({ lower: .5, upper: 99.5 }).sharpen({ sigma: .6, m1: .4, m2: 1.2 })
  .jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(RAIZ, 'img/og.jpg'));
console.log('img/og.jpg desde', path.relative(RAIZ, fuente), `${W}×${H}, recorte y ${top}–${top + alto}`);
