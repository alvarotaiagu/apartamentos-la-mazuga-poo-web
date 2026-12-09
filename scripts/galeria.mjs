// Monta en index.html el emblema del pie, la galería por apartamento y estancia (entre <!-- fotos:N --> y <!-- /fotos:N -->, N = 1…6 y 0 para
// «Fuera») y la foto de la fachada de la parada 2 (entre <!-- FACHADA --> y <!-- /FACHADA -->), desde data/fotos.json.
// Ninguna ruta ni tamaño de foto se escribe a mano.   node scripts/galeria.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/fotos.json'), 'utf8'));
const html = path.join(RAIZ, 'index.html');
let h = fs.readFileSync(html, 'utf8');
const lineas0 = h.split('\n').length;
const esc = t => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const srcset = (f, ext) => f.anchos.map(a => `img/fotos/${f.nombre}-${a.w}.${ext} ${a.w}w`).join(', ');
function picture(f, sizes, { alt = f.alt, lazy = true } = {}) {
  const g = f.anchos[f.anchos.length - 1];
  return `<picture><source type="image/avif" srcset="${srcset(f, 'avif')}" sizes="${sizes}"><source type="image/webp" srcset="${srcset(f, 'webp')}" sizes="${sizes}">` +
    `<img src="img/fotos/${f.nombre}-${g.w}.jpg" srcset="${srcset(f, 'jpg')}" sizes="${sizes}" width="${g.w}" height="${g.h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async"></picture>`;
}
function poner(a, b, dentro) {
  const i = h.indexOf(a), j = h.indexOf(b);
  if (i < 0 || j < i) throw new Error('faltan las marcas ' + a);
  h = h.slice(0, i + a.length) + dentro + h.slice(j);
}
const NOMBRE = { salon: 'Salón y comedor', cocina: 'Cocina', dormitorios: 'Dormitorios', bano: 'Baño', pasillo: 'Pasillo', balcon: 'Balcón',
  jardin: 'Jardín', terrazas: 'Terrazas', piscina: 'Piscina', recepcion: 'Recepción' };
const PLURAL = { bano: 'Baños' };
// filas de hasta tres fotos; todas a la misma altura (cada figura crece en proporción a su aspecto, --r)
const filas = (xs, n = 3) => { const r = []; for (let i = 0; i < xs.length; i += n) r.push(xs.slice(i, i + n)); return r; };
let total = 0;
for (const apto of [0, 1, 2, 3, 4, 5, 6]) {
  const fotos = F.galeria.filter(f => f.apto === apto);
  const estancias = [...new Set(fotos.map(f => f.estancia))];
  let dentro = '\n';
  for (const e of estancias) {
    const de = fotos.filter(f => f.estancia === e);
    const tit = de.length > 1 && PLURAL[e] ? PLURAL[e] : NOMBRE[e] || e;
    dentro += `            <section class="estancia" data-estancia="${e}" aria-label="${esc(tit)}"><h4>${esc(tit)}</h4>\n`;
    for (const fila of filas(de)) {
      const suma = fila.reduce((s, f) => s + f.ancho / f.alto, 0);
      const figs = fila.map(f => {
        const r = f.ancho / f.alto, parte = r / Math.max(suma, 2.4);   // una foto sola no pasa de ~40 % del ancho
        const sizes = `(min-width: 1000px) ${Math.round(parte * 66)}vw, ${Math.round(Math.min(1, r / suma) * 94)}vw`;
        total++;
        return `<figure class="foto" style="--r:${r.toFixed(4)}"><button class="foto-abrir" type="button" data-foto="${f.nombre}" aria-label="Ampliar: ${esc(f.alt)}">${picture(f, sizes)}<svg class="ico foto-lupa" aria-hidden="true" focusable="false"><use href="#i-ampliar"/></svg></button></figure>`;
      }).join('');
      dentro += `              <div class="fotos" data-n="${fila.length}">${figs}</div>\n`;
    }
    dentro += '            </section>\n';
  }
  poner(`<!-- fotos:${apto} -->`, `<!-- /fotos:${apto} -->`, dentro + '          ');
}
// la fachada (parada 2): mismo hueco que la cámara del 3D; el pie lo da la sección #foto.
// Sin src hasta que main.js la pide (cerca de la parada 2): una foto fija a opacidad 0 se bajaría al cargar y quitaría
// ancho de banda al LCP. data-ancho/alto: el 3D la encaja antes de que cargue.
const fa = F.fachada;
const diferida = picture(fa, '(min-aspect-ratio: 4/3) 100vw, (min-aspect-ratio: 1/1) 133lvh, 100vw', { alt: '', lazy: false })
  .replace(/ (srcset|src)="/g, ' data-$1="')
  .replace('<img ', `<img data-ancho="${fa.ancho}" data-alto="${fa.alto}" `);
poner('<!-- FACHADA -->', '<!-- /FACHADA -->', '\n' + diferida + '\n');
// el emblema del pie (el objeto completo): copia de img/logo-emblema.svg, cada capa con su clase para armarse
const em = fs.readFileSync(path.join(RAIZ, 'img/logo-emblema.svg'), 'utf8')
  .replace(/<\?xml[^>]*>\s*/, '').replace(/<title>[\s\S]*?<\/title>\s*/, '')
  .replace(/ role="img" aria-label="[^"]*"/, ' class="emblema" aria-hidden="true" focusable="false"');
poner('<!-- EMBLEMA -->', '<!-- /EMBLEMA -->', '\n' + em.trim() + '\n');
fs.writeFileSync(html, h);
console.log('galería:', total, 'fotos en 7 grupos · fachada', fa.ancho + '×' + fa.alto, '· líneas', lineas0, '→', h.split('\n').length);
