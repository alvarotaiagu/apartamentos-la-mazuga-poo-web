// Pruebas del mundo SIN WebGL (agente Mundo): los datos, el raíl, las paradas, la hora, los pesos y el contrato.
// Usa los mismos módulos que el navegador (three.js, terreno.js → funcionAltura, rail.js, sol.js, luz.js, pueblo.js),
// así que mide el raíl que de verdad se pinta. El conjunto se mide con data/conjunto-huella.json (Catastro) y las
// alturas de data/conjunto.json (Casa); no importa casa-modelo.js (es de Casa y puede estar a medias).
// Además deja las poses de cada parada en ref/raw/mundo-previa/poses.json para scripts/mundo-previa.py.
// Uso: node scripts/mundo-prueba.mjs            (sale con código 1 si algo falla; los AVISO no cuentan como fallo)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const f = p => path.join(R, p);
const lee = p => fs.readFileSync(f(p));
const jsonDe = p => JSON.parse(fs.readFileSync(f(p), 'utf8'));
const texto = p => fs.readFileSync(f(p), 'utf8');
const mod = p => import(pathToFileURL(f(p)).href);
// sol.js lee window.MAZUGA_CONFIG y ?fecha/?hora
globalThis.window = { MAZUGA_CONFIG: {} };
globalThis.location = { search: '' };

const THREE = await mod('js/mundo/vendor/three.module.min.js');
const { funcionAltura, ficherosTerreno } = await mod('js/mundo/terreno.js');
const { crearRail, sRail, pesoFoto, fundidoFoto, PAUSA_FOTO, HERO, pesoHero, centroHero, encaje, aplicarEncaje, pesoCinta, obraEn, dibujoEn } = await mod('js/mundo/rail.js');
const S = await mod('js/mundo/sol.js');
const { luz } = await mod('js/mundo/luz.js');

let fallos = 0, bien = 0, avisos = 0;
const ok = (c, msg) => { if (c) { bien++; console.log('  ok  ' + msg); } else { fallos++; console.log('  MAL ' + msg); } };
const aviso = (c, msg) => { if (c) { bien++; console.log('  ok  ' + msg); } else { avisos++; console.log('  AVISO ' + msg); } };
const n1 = x => (Math.round(x * 10) / 10).toFixed(1);
const dentro = (x, z, pol) => { let c = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, zi] = pol[i], [xj, zj] = pol[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };

// ---------- 1. los datos ----------
console.log('\n1 · datos');
const meta = jsonDe('img/terreno/terreno.json');
const fotoReal = fs.existsSync(f('data/casa-foto.json'));
const foto = jsonDe(fotoReal ? 'data/casa-foto.json' : 'data/casa-foto-provisional.json');
ok(fotoReal, `parada 2 con data/casa-foto.json de Casa${fotoReal ? ` (${foto.foto})` : ' (NO: se usa la provisional)'}`);
for (const chico of [true, false]) for (const [k, n] of Object.entries(ficherosTerreno(meta, chico))) ok(fs.existsSync(f('img/terreno/' + n)), `${chico ? 'móvil' : 'escritorio'} · ${k}: img/terreno/${n}`);
const altos = chico => {
  const F = ficherosTerreno(meta, chico), u = n => new Uint16Array(lee('img/terreno/' + n).buffer.slice(0));
  return funcionAltura(meta, { chico, altG: u(F.altG), altP: u(F.altP), altD: u(F.altD), altT: u(F.altT) });
};
const AE = altos(false), AM = altos(true);
const huella = jsonDe('data/conjunto-huella.json');
const conj = fs.existsSync(f('data/conjunto.json')) ? jsonDe('data/conjunto.json') : {};
const CUMBRE = conj.alturas?.cumbrera?.valor ?? 10;
const EDIF = huella.piezas.filter(q => q.tipo === 'edificio');
for (const b of ['oeste', 'este']) {
  const pz = EDIF.filter(q => q.bloque === b).flatMap(q => q.xz);
  const cx = pz.reduce((a, q) => a + q[0], 0) / pz.length, cz = pz.reduce((a, q) => a + q[1], 0) / pz.length;
  const y = meta.casa.bloques[b].y;
  ok(Math.abs(AE.alturaEn(cx, cz) - y) < .3 && Math.abs(AM.alturaEn(cx, cz) - y) < .3, `bloque ${b} allanado a su cota (${meta.casa.bloques[b].cota} m, y = ${y}): ${n1(AE.alturaEn(cx, cz))} / ${n1(AM.alturaEn(cx, cz))}`);
}
ok(meta.casa.bloques.este.y === 0, 'y = 0 del mundo = la cota del bloque este (la terraza sur de Casa)');
aviso(!meta.casa.piscina || Math.abs(meta.casa.piscina.y) < 1.5,
  `la piscina: el MDT05 la pone a ${meta.casa.piscina ? n1(meta.casa.piscina.y) : '?'} m sobre los bloques (DATOS dice «algo más baja»; ver MUNDO.md)`);
ok(meta.mar && Number.isFinite(meta.mar.y) && fs.existsSync(f('img/terreno/' + meta.mar.textura)), `mar: nivel ${meta.mar?.nivel} (y ${meta.mar?.y}), textura ${meta.mar?.textura}`);
{ // el mar está donde dice la textura: la playa (arena) por encima, el agua de la concha por debajo
  const arena = meta.camino.puntos[0];
  ok(AE.alturaEn(arena[0], arena[1]) > meta.mar.y - .2, `el camino empieza en la arena, por encima del mar (${n1(AE.alturaEn(arena[0], arena[1]) - meta.mar.y)} m)`);
}
const dist = jsonDe('data/distancias.json');
ok(dist.desde && Number.isFinite(dist.desde.lat), 'distancias.json: desde');
ok(Array.isArray(dist.sitios) && dist.sitios.length === 14 && dist.sitios.every(s => s.nombre && s.modo && [s.km, s.minutos, s.lat, s.lon].every(Number.isFinite)),
  `distancias.json: ${dist.sitios.length} sitios (13 en coche + la playa a pie) con nombre, km, minutos, modo, lat, lon`);
const cam = jsonDe('data/mundo-camino.json');
const pie = dist.sitios.find(s => s.modo === 'a pie');
ok(pie && pie.minutos === cam.minutos && Math.round(pie.km * 1000) === cam.metros_mas_corto, `a pie a la playa: ${cam.metros_mas_corto} m, ${cam.minutos} min (OSRM a pie ${cam.metros_osrm_a_pie} m; el viejo camino ${cam.metros_viejo_camino} m)`);
ok(Math.abs(cam.metros_osrm_a_pie - cam.metros_mas_corto) < 40, 'el grafo de OSM y OSRM a pie dicen lo mismo (±40 m)');
ok(meta.camino.vias.some(v => v.osm === 'way/41270011') && meta.camino.vias.some(v => v.osm === 'way/41270012'), 'el camino dibujado es el viejo: la senda de tierra (way/41270011) y sus escaleras (way/41270012)');
ok(meta.edificios.length > 1000 && meta.arboles.n > 3000, `alrededor: ${meta.edificios.length} edificios del Catastro, ${meta.arboles.n} árboles`);
ok(!meta.edificios.some(E => E.a.some(([x, z]) => Math.abs(x) < 25 && Math.abs(z) < 25 && EDIF.some(q => dentro(x, z, q.xz)))), 'el Catastro no repite el conjunto (sus parcelas, fuera)');

// ---------- 2. el raíl: nunca en el suelo, nunca dentro de una casa ni de un árbol ----------
console.log('\n2 · raíl');
const Rl = crearRail(THREE, meta, foto);
const sPorton = Rl.sPorton;
ok(sPorton > 1 && sPorton < 1.9, `el portón en el raíl: s = ${sPorton?.toFixed(3)}`);
const TOPE = CUMBRE + .6;
const edifCerca = meta.edificios.map(E => ({ E, c: E.a.reduce((s, p) => [s[0] + p[0] / E.a.length, s[1] + p[1] / E.a.length], [0, 0]) }));
const arb = (() => { const a = new Int16Array(lee('img/terreno/' + meta.arboles.archivo).buffer.slice(0)); const o = []; for (let i = 0; i + 2 < a.length; i += 3) o.push([a[i] / 2, a[i + 1] / 2, a[i + 2] / 100]); return o; })();
const p = new THREE.Vector3();
let minVuelo = 1e9, minResto = 1e9, sMinResto = 0, minFoto = 1e9, enConj = 0, enEdif = 0, enArbol = 0, bajoMar = 1e9, minCamino = 1e9;
const N = 6000;
for (let i = 0; i <= N; i++) {
  const s = 6 * i / N, t = Rl.tDeS(sRail(s));
  Rl.riel.getPoint(t, p);
  for (const A of [AE, AM]) {
    const h = p.y - A.alturaEn(p.x, p.z);
    if (s < 1) minVuelo = Math.min(minVuelo, h);
    else if (pesoFoto(s) > .5) minFoto = Math.min(minFoto, h);
    else if (s > 1 && s < sPorton) minCamino = Math.min(minCamino, h);
    else if (h < minResto) { minResto = h; sMinResto = s; }
  }
  bajoMar = Math.min(bajoMar, p.y - meta.mar.y);
  if (p.y < TOPE && EDIF.some(q => dentro(p.x, p.z, q.xz))) enConj++;
  for (const { E, c } of edifCerca) if (Math.abs(p.x - c[0]) < 40 && Math.abs(p.z - c[1]) < 40 && p.y < E.y + E.h + 4 && dentro(p.x, p.z, E.a)) { enEdif++; if (enEdif < 4) console.log(`      dentro de un edificio en s = ${s.toFixed(3)} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`); }
  for (const [x, z, k] of arb) if (Math.abs(p.x - x) < 2.2 * k && Math.abs(p.z - z) < 2.2 * k && Math.hypot(p.x - x, p.z - z) < 2.1 * k && p.y < AE.alturaEn(x, z) + 10 * k && p.y > AE.alturaEn(x, z) + 3.5 * k) { enArbol++; if (enArbol < 4) console.log(`      dentro de la copa de un árbol en s = ${s.toFixed(3)} (${x}, ${z})`); }
}
ok(minVuelo > 8, `de la portada a «Cómo llegar» (s 0→1): el punto más bajo va a ${n1(minVuelo)} m del suelo (móvil y escritorio)`);
ok(minCamino > .9, `por el viejo camino (s 1→${sPorton.toFixed(2)}): a ${n1(minCamino)} m del suelo como poco`);
ok(minResto > 1.2, `el resto (fuera de la foto): mínimo ${n1(minResto)} m sobre el suelo (en s = ${sMinResto.toFixed(2)})`);
ok(minFoto > -.05, `en la foto (la cámara de Casa, ${n1(foto.pos[1])} m sobre la terraza): el suelo queda ${n1(minFoto)} m por debajo`);
ok(bajoMar > .5, `nunca bajo el mar (${n1(bajoMar)} m por encima, como poco)`);
ok(enConj === 0, `la cámara nunca entra en un bloque (${enConj} de ${N + 1} muestras)`);
ok(enEdif === 0, `la cámara nunca entra en un edificio del Catastro (${enEdif})`);
aviso(enArbol === 0, `la cámara no atraviesa copas de árboles (${enArbol} muestras dentro)`);

// ---------- 3. las paradas ----------
console.log('\n3 · paradas');
const pose = s => { const t = Rl.tDeS(sRail(s)); const a = new THREE.Vector3(), b = new THREE.Vector3(); Rl.riel.getPoint(t, a); Rl.mirada.getPoint(t, b); return { p: a, m: b }; };
const camDe = (s, W, H, conEncaje = true) => {
  const { p: a, m: b } = pose(s);
  const fovBase = W / H < .8 ? 62 : 50;
  const c = new THREE.PerspectiveCamera(fovBase, W / H, .3, 40000);
  c.position.copy(a); c.lookAt(b); c.updateMatrixWorld();
  if (conEncaje) { aplicarEncaje(c, encaje(s, W, H, fovBase, foto, null), W, H); c.updateMatrixWorld(); } else c.updateProjectionMatrix();
  return c;
};
const proy = (c, q) => { const v = q.clone().project(c); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, z: v.z }; };
// la caja del conjunto: las piezas del Catastro, del suelo de cada bloque a la cumbrera
const esquinas = EDIF.flatMap(q => q.xz.flatMap(([x, z]) => [new THREE.Vector3(x, meta.casa.bloques[q.bloque].y - .3, z), new THREE.Vector3(x, meta.casa.bloques[q.bloque].y + CUMBRE, z)]));
const cajaConj = c => { const px = esquinas.map(q => proy(c, q)); return { x0: Math.min(...px.map(q => q.x)), x1: Math.max(...px.map(q => q.x)), y0: Math.min(...px.map(q => q.y)), y1: Math.max(...px.map(q => q.y)), delante: px.every(q => q.z < 1) }; };
const r = q => (q * 100).toFixed(0) + ' %';
const enCuadro = b => b.delante && b.x0 > .01 && b.x1 < .99 && b.y0 > .01 && b.y1 < .99;
const az = (a, b) => (Math.atan2(b.x - a.x, -(b.z - a.z)) * 180 / Math.PI + 360) % 360;   // rumbo de cuadrícula
const rumboV = (a, b) => (az(a, b) + meta.casa.convergencia + 360) % 360;                   // rumbo verdadero (UTM 30: convergencia ≈ −1,2°)
const P0 = pose(0), P2 = pose(2), P3 = pose(3), P4 = pose(4), P5 = pose(5), P6 = pose(6);
// 0 · portada: el conjunto entero, a la derecha del título (las cajas del título están SIN MEDIR: se pide a Web)
for (const [W, H] of [[1920, 1080], [1600, 900], [1440, 900], [1366, 768], [1280, 720], [1024, 768], [1000, 1000], [390, 845], [360, 740]]) {
  const b = cajaConj(camDe(0, W, H)), vert = W / H < .8;
  ok(enCuadro(b), `0 · ${W}×${H}: el conjunto entero en pantalla (x ${r(b.x0)}–${r(b.x1)}, y ${r(b.y0)}–${r(b.y1)})`);
  aviso(vert ? b.y1 < .56 : b.x0 > .42, `0 · ${W}×${H}: fuera de la zona del título (${vert ? 'arriba, por encima del 56 %' : 'a la derecha del 42 %'}; cajas del título sin medir)`);
}
ok(pesoHero(0) === 1 && pesoHero(HERO.hasta) === 0, `encaje de la portada: entero en s = 0, deshecho en s = ${HERO.hasta}`);
{
  const c = camDe(0, 1600, 900), mar = proy(c, new THREE.Vector3(P0.m.x + (P0.m.x - P0.p.x) * 20, meta.mar.y, P0.m.z + (P0.m.z - P0.p.z) * 20));
  console.log(`      0 · la cámara mira a ${Math.round(rumboV(P0.p, P0.m))}° (verdadero); detrás del conjunto queda ${mar.y < .55 ? 'el mar (por encima de media pantalla)' : 'tierra'}`);
}
// 1 · cómo llegar: la toma alta con la playa, el camino y el conjunto
for (const [W, H] of [[1600, 900], [390, 845]]) {
  const c = camDe(1, W, H, false);
  const pts = meta.camino.puntos.map(([x, z]) => proy(c, new THREE.Vector3(x, AE.alturaEn(x, z), z)));
  const den = pts.filter(q => q.z < 1 && q.x > .02 && q.x < .98 && q.y > .02 && q.y < .98).length / pts.length;
  ok(den > .95, `1 · ${W}×${H}: el camino entero en el cuadro (${r(den)} de sus puntos)`);
  ok(enCuadro(cajaConj(c)), `1 · ${W}×${H}: el conjunto en el cuadro`);
}
ok(pesoCinta(0, sPorton) === 0 && pesoCinta(1, sPorton) === 1 && pesoCinta(sPorton + .05, sPorton) === 0 && /meta\.carretera/.test(texto('js/mundo/escena.js')),
  `el camino (meta.carretera) se dibuja desde «Cómo llegar» hasta el portón (s ${sPorton.toFixed(2)}), nada en la portada`);
ok(obraEn(0, sPorton) === 1 && obraEn(1, sPorton) === 0 && obraEn(1.95, sPorton) === 1 && dibujoEn(sPorton - .1, sPorton) > 0,
  `obra: entera en la portada, 0 en «Cómo llegar», se levanta desde el portón y está entera en la foto`);
ok(P2.p.distanceTo(new THREE.Vector3(...foto.pos)) < .01 && P2.m.distanceTo(new THREE.Vector3(...foto.mira)) < .01, '2 · exactamente la cámara de la foto de Casa');
ok(pose(2.3).p.distanceTo(P2.p) < .01, `2 · quieta en la foto de s = ${PAUSA_FOTO[0]} a ${PAUSA_FOTO[1]}`);
ok(pesoFoto(2) === 1 && pesoFoto(1.4) === 0 && pesoFoto(3) === 0 && fundidoFoto(2.05) === 1, 'encaje con la foto: entero en la parada 2, nada fuera de 1,55–2,7; la foto, del todo en 2,0–2,15');
{ const h3 = P3.p.y - AE.alturaEn(P3.p.x, P3.p.z); ok(h3 > 1.5 && h3 < 4 && P3.p.z > 8 && P3.m.z < P3.p.z, `3 · ante la fachada de los miradores, mirándola (a ${n1(h3)} m del suelo; la hoja tapa el mundo)`); }
{
  const sobre = P4.p.y - AE.alturaEn(P4.p.x, P4.p.z), rv = rumboV(P4.p, P4.m);
  ok(sobre > 30, `4 · el entorno desde arriba (${Math.round(sobre)} m sobre el suelo), mirando a ${Math.round(rv)}° (verdadero)`);
  const c = camDe(4, 1600, 900, false);
  for (const [nombre, x, z] of [['la playa de Poo', -230, -330], ['Celorio', -1900, -700], ['el conjunto', 0, 0]]) { const q = proy(c, new THREE.Vector3(x, 0, z)); aviso(q.z < 1 && q.x > 0 && q.x < 1 && q.y > 0 && q.y < 1, `4 · ${nombre} en el cuadro (${r(q.x)}, ${r(q.y)})`); }
  const cu = (meta.cumbres || []).filter(k => k.se_ve).slice(0, 3);
  for (const k of cu) { const q = proy(c, new THREE.Vector3(k.xz[0], k.ele - meta.casa.cota, k.xz[1])); aviso(q.z < 1 && q.x > 0 && q.x < 1 && q.y > 0 && q.y < 1, `4 · ${k.nombre} (${k.ele} m) en el cuadro (${r(q.x)}, ${r(q.y)})`); }
}
{
  const ag = conj.piscina?.agua;
  if (ag) {
    const cx = ag.reduce((a, q) => a + q[0], 0) / ag.length, cz = ag.reduce((a, q) => a + q[1], 0) / ag.length;
    const q = proy(camDe(5, 1600, 900, false), new THREE.Vector3(cx, AE.alturaEn(cx, cz), cz));
    ok(q.z < 1 && q.x > .1 && q.x < .9 && q.y > .1 && q.y < .95, `5 · la piscina en el cuadro (${r(q.x)}, ${r(q.y)}), cámara a ${n1(P5.p.y - AE.alturaEn(P5.p.x, P5.p.z))} m del suelo`);
  }
}
ok(enCuadro(cajaConj(camDe(6, 1600, 900, false))) || cajaConj(camDe(6, 1600, 900, false)).delante, `6 · de noche, el conjunto delante de la cámara (a ${n1(P6.p.y - AE.alturaEn(P6.p.x, P6.p.z))} m del suelo)`);
for (const s of [1, 2, 4, 6]) { const b = cajaConj(camDe(s, 390, 845, s !== 4 && s !== 6 && s !== 1)); const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; aviso(b.delante && cx > 0 && cx < 1 && cy > 0 && cy < 1, `móvil vertical · s = ${s}: el centro del conjunto en (${r(cx)}, ${r(cy)})`); }

// ---------- 4. la hora ----------
console.log('\n4 · hora (sol real en Poo)');
for (const est of Object.keys(S.ESTACIONES)) {
  const dia = S.diaDe(est);
  const alt = s => S.sol(S.instante(dia, S.minutoDe(s, dia))).alt;
  const { sale, pone } = S.horasDe(dia);
  let crece = true; for (let s = .05; s <= 6; s += .05) if (S.minutoDe(s, dia) < S.minutoDe(s - .05, dia) - 1e-9) crece = false;
  ok(crece, `${est}: la hora nunca vuelve atrás en el recorrido (portada ${S.hhmm(S.minutoDe(0, dia))}, sale ${S.hhmm(sale)}, se pone ${S.hhmm(pone)})`);
  ok(alt(0) > 3 && alt(2) > 6 && alt(5) < 6 && alt(5) > -3 && alt(6) < -8, `${est}: s0 ${n1(alt(0))}°, s2 ${n1(alt(2))}°, s5 ${n1(alt(5))}°, s6 ${n1(alt(6))}° · ${S.rotulo(5, dia, est).dia}`);
}

// ---------- 5. pesos ----------
console.log('\n5 · pesos');
const tam = p => fs.statSync(f(p)).size, gz = p => zlib.gzipSync(lee(p), { level: 9 }).length;
const JS = ['arranque', 'planb', 'sol', 'luz', 'escena', 'terreno', 'rail', 'cielo', 'entorno', 'pueblo', 'mar', 'casa', 'casa-modelo'].map(n => `js/mundo/${n}.js`)
  .concat(['js/mundo/casa/datos.js', 'js/mundo/vendor/three.module.min.js']).filter(p => fs.existsSync(f(p)));
const jsGz = JS.reduce((a, p) => a + gz(p), 0);
const datos = ['data/casa-foto.json', 'data/conjunto.json', 'img/terreno/terreno.json'].filter(p => fs.existsSync(f(p))).reduce((a, p) => a + gz(p), 0);
const peso = {};
for (const [nombre, chico] of [['móvil', true], ['escritorio', false]]) {
  const F = ficherosTerreno(meta, chico);
  const terr = Object.entries(F).reduce((a, [, n]) => a + (n.endsWith('.bin') ? zlib.gzipSync(lee('img/terreno/' + n)).length : tam('img/terreno/' + n)), 0);
  peso[nombre] = jsGz + terr + datos;
  console.log(`  ${nombre}: JS ${(jsGz / 1024).toFixed(0)} KB gz · terreno ${(terr / 1024).toFixed(0)} KB · datos ${(datos / 1024).toFixed(0)} KB gz · total ${(peso[nombre] / 1048576).toFixed(2)} MB (sin las texturas de Casa)`);
}
ok(peso['móvil'] < 3.2 * 1048576, 'móvil por debajo de 3,2 MB (todo el 3D, tras el load)');
ok(peso['escritorio'] < 6 * 1048576, 'escritorio por debajo de 6 MB');

// ---------- 6. contrato ----------
console.log('\n6 · contrato');
const mios = ['arranque', 'planb', 'sol', 'luz', 'escena', 'terreno', 'rail', 'cielo', 'entorno', 'pueblo', 'mar'].map(n => `js/mundo/${n}.js`);
const ajenos = mios.filter(p => /ambrosio|somiedo|la peral|corga|AS-227/i.test(texto(p)));
ok(!ajenos.length, `sin restos de C'Ambrosio en los ficheros de Mundo${ajenos.length ? ': ' + ajenos.join(', ') : ''}`);
const esc = texto('js/mundo/escena.js');
ok(/mazuga:casa-textura/.test(esc), 'escena escucha mazuga:casa-textura');
ok(/mazuga:recorrido/.test(mios.map(texto).join('')) && /MAZUGA_CONFIG/.test(texto('js/mundo/sol.js')), 'eventos mazuga:recorrido y window.MAZUGA_CONFIG');
ok(/const CENTRAR_EN_CLIENTE = false/.test(esc) && !/resalt|flecha|rotulo-bloque/i.test(esc), 'ningún bloque se distingue (bloqueCliente preparado y apagado)');
for (const p of mios) { const t = texto(p); ok(!/transmission|RectAreaLight|UnrealBloom/.test(t), `${p}: sin transmission, RectAreaLight ni bloom`); }
ok(/visibilitychange|IntersectionObserver/.test(esc + texto('js/mundo/arranque.js')), 'pausa con la pestaña oculta o fuera de pantalla');
ok(/ligera/.test(texto('js/mundo/arranque.js')) && /fps/.test(texto('js/mundo/arranque.js') + esc), '?ligera y ?fps');
ok(/IGN|Instituto Geográfico/.test(meta.fuente) && /CC BY 4\.0/.test(meta.fuente), 'cita del IGN (CC BY 4.0) en terreno.json');

// ---------- poses para la vista previa ----------
const salida = f('ref/raw/mundo-previa');
fs.mkdirSync(salida, { recursive: true });
const LISTA = [[0, 16 / 9], [0, 9 / 19.5], [.35, 16 / 9], [.7, 16 / 9], [1, 16 / 9], [1, 9 / 19.5], [1.25, 16 / 9], [sPorton - .08, 16 / 9], [sPorton + .1, 16 / 9], [1.85, 16 / 9], [2, 4 / 3], [3, 16 / 9], [4, 16 / 9], [5, 16 / 9], [6, 16 / 9], [4, 9 / 19.5], [6, 9 / 19.5]];
const dia = S.HOY;
const poses = LISTA.map(([s, aspecto]) => {
  const { p: a, m: b } = pose(s);
  const min = S.minutoDe(s, dia), fe = S.instante(dia, min), so = S.sol(fe), lu = S.luna(fe);
  const foto2 = s === 2;
  const H_ = 900, W_ = H_ * aspecto, e = encaje(s, W_, H_, aspecto < .8 ? 62 : 50, foto, null);
  return {
    s: Math.round(s * 1000) / 1000, aspecto, pos: a.toArray(), mira: b.toArray(), fov: foto2 ? foto.fov : e.fovV, centro: [e.px / W_, e.py / H_], alabeo: foto2 ? foto.alabeo_grados || 0 : 0,
    hora: S.hhmm(min), dia: S.textoDia(dia), sol: so, luna: lu, luz: luz(so.alt), obra: obraEn(s, sPorton), dibujo: dibujoEn(s, sPorton), cinta: pesoCinta(s, sPorton), foto: fundidoFoto(s),
  };
});
fs.writeFileSync(path.join(salida, 'poses.json'), JSON.stringify({ conjunto: { cota: meta.casa.cota, convergencia: meta.casa.convergencia, cumbre: CUMBRE, alero: conj.alturas?.alero?.valor ?? 7, bloques: meta.casa.bloques, piscina: conj.piscina?.agua || null }, foto: { fuente: fotoReal ? 'data/casa-foto.json' : 'data/casa-foto-provisional.json', ...foto }, poses }, null, 1));
console.log(`\nposes de la vista previa: ref/raw/mundo-previa/poses.json (${poses.length})`);
console.log(`\n${bien} bien · ${fallos} mal${avisos ? ` · ${avisos} avisos` : ''}`);
process.exit(fallos ? 1 : 0);
