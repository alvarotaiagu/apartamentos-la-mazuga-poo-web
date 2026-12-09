// Prueba de js/mundo/casa.js en Node, SIN WebGL (Three.js sin renderer): monta crearCasa con un canvas 2D de mentira,
// mueve poner() por la obra, el dibujo y la noche, y mide: triángulos, mallas (llamadas de dibujo), luces, y cuánto
// casan las plantas de los dos bloques con las del Catastro (data/conjunto-huella.json): distancia de cada vértice
// del Catastro (cajas y alas) al contorno del modelo, en el plano.
// Uso: node scripts/casa-3d-prueba.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const ctx2d = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {}, set fillStyle(v) {} };
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
globalThis.dispatchEvent = () => true; globalThis.CustomEvent = class { constructor(t) { this.type = t; } };
const THREE = await import(pathToFileURL(path.join(RAIZ, 'js/mundo/vendor/three.module.min.js')).href);
const { crearCasa } = await import(pathToFileURL(path.join(RAIZ, 'js/mundo/casa.js')).href);
const { MEDIDAS } = await import(pathToFileURL(path.join(RAIZ, 'js/mundo/casa-modelo.js')).href);
const fallos = [];
const resultado = {};
for (const [nombre, op] of [['escritorio', {}], ['movil', { movil: true }], ['con terreno y cotas', { alturaEn: (x, z) => .02 * z, meta: { casa: { bloques: { este: { y: 0 }, oeste: { y: -.6 } } } } }]]) {
  const c = crearCasa(THREE, op);
  for (const s of [{ obra: 0, dibujo: .85 }, { obra: .5 }, { obra: 1 }, { obra: 1, noche: 1 }, {}]) c.poner(s);
  let tri = 0, mallas = 0, inst = 0, luces = 0, sprites = 0;
  c.grupo.traverse(o => {
    if (o.isPointLight) luces++;
    if (o.isSprite) sprites++;
    if (!o.isMesh) return;
    mallas++;
    const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (o.isInstancedMesh) { inst += o.count; tri += n * o.count; } else tri += n;
  });
  const nan = Object.values(c.mallas).some(m => m.isInstancedMesh && Array.from(m.instanceMatrix.array).some(v => !Number.isFinite(v)));
  if (nan) fallos.push(`${nombre}: matrices con NaN`);
  if (!c.bloque('este') || !c.bloque('oeste')) fallos.push(`${nombre}: bloque() no responde`);
  resultado[nombre] = { triangulos: Math.round(tri), mallas, instancias: inst, lucesPuntuales: luces, halos: sprites };
}
// las plantas contra el Catastro: cada vértice de los núcleos y las alas de las dos parcelas, a qué distancia queda del contorno del modelo
const H = JSON.parse(readFileSync(path.join(RAIZ, 'data/conjunto-huella.json'), 'utf8'));
const C = JSON.parse(readFileSync(path.join(RAIZ, 'data/conjunto.json'), 'utf8'));
const rects = [];
for (const b of ['este', 'oeste']) {
  const { du, dv } = C.bloques[b];
  for (const r of [C.planta.caja, C.planta.alaEste, C.planta.alaOeste]) rects.push([[r.u0 + du, r.v0 + dv], [r.u1 + du, r.v0 + dv], [r.u1 + du, r.v1 + dv], [r.u0 + du, r.v1 + dv]].map(([u, v]) => MEDIDAS.aHuella(u, v)));
}
const distSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
const ds = [], lejos = [];
for (const pz of H.piezas) {
  if (pz.tipo !== 'edificio' || pz.plantas < 2) continue;
  for (const p of pz.xz) { const d = Math.min(...rects.flatMap(r => r.map((a, i) => distSeg(p, a, r[(i + 1) % 4])))); ds.push(d); if (d > .3) lejos.push([pz.id.split(".").pop(), pz.plantas, p, +d.toFixed(2)]); }
}
ds.sort((a, b) => a - b);
// los de más de 0,3 m son líneas INTERIORES del Catastro (el borde del bajo cubierta con altura, a ~1,5 m de las fachadas, y los
// 0,5 m de los salientes): el modelo no las tiene como contorno. Se cuentan aparte.
const cont = ds.filter(d => d <= .3);
resultado.planta_contra_catastro_m = { vertices: ds.length, contorno: cont.length, mediana: +cont[cont.length >> 1].toFixed(3), maxima: +cont[cont.length - 1].toFixed(3), interiores: lejos.length };
console.log(JSON.stringify({ fallos, ...resultado }, null, 1));
process.exit(fallos.length ? 1 : 0);
