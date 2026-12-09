// Prueba de «La casa por dentro» (js/dentro.js) en Node, SIN WebGL: un DOM mínimo, un renderer falso
// (globalThis.__MAZUGA_RENDERER__) y window.MAZUGA de mentira. Comprueba que monta, que hay un rótulo por
// apartamento, que al elegir uno salen los de sus estancias y que tocar una abre SU foto. Después vuelca los
// triángulos de la escena (con la cámara y los rótulos) para pintarlos por software: scripts/casa-dentro-prueba.py.
// Uso: node scripts/casa-dentro-prueba.mjs <salida.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const salida = process.argv[2] || path.join(RAIZ, 'ref/casa-prueba/dentro-escena.json');

// ---------- DOM mínimo ----------
class Lista { constructor() { this.s = new Set(); } add(c) { this.s.add(c); } remove(c) { this.s.delete(c); } toggle(c, v) { (v ?? !this.s.has(c)) ? this.s.add(c) : this.s.delete(c); } contains(c) { return this.s.has(c); } }
class El {
  constructor(tag) { this.tag = tag; this.hijos = []; this.style = {}; this.dataset = {}; this.classList = new Lista(); this.atr = {}; this.oyentes = {}; this.hidden = false; this.textContent = ''; }
  set className(v) { this.classList = new Lista(); for (const c of String(v).split(/\s+/).filter(Boolean)) this.classList.add(c); }
  setAttribute(k, v) { this.atr[k] = String(v); } getAttribute(k) { return this.atr[k]; }
  addEventListener(t, f) { (this.oyentes[t] ||= []).push(f); }
  click() { for (const f of this.oyentes.click || []) f({}); }
  append(...h) { this.hijos.push(...h); } prepend(...h) { this.hijos.unshift(...h); }
  remove() {} setPointerCapture() {} focus() {}
  getContext() { return { getExtension: () => null }; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; }
  querySelector(q) { return q === '[data-dentro]' ? lienzo : q === '.dentro-rotulos' ? rotulos : null; }
}
const figura = new El('figure'); figura.hidden = true;
figura.getBoundingClientRect = () => ({ top: 80, left: 0, width: 1280, height: 720 });
const lienzo = new El('div'); lienzo.clientWidth = 1280; lienzo.clientHeight = 720;
const rotulos = new El('div');
globalThis.document = {
  getElementById: id => (id === 'dentro' ? figura : null),
  createElement: t => new El(t),
  addEventListener() {}, hidden: false,
};
globalThis.window = globalThis;
globalThis.location = { search: '' };
Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true });
globalThis.matchMedia = () => ({ matches: false });
globalThis.innerWidth = 1280; globalThis.innerHeight = 900; globalThis.devicePixelRatio = 1;
globalThis.addEventListener = () => {};
globalThis.IntersectionObserver = class { constructor(f) { this.f = f; } observe() { queueMicrotask(() => this.f([{ isIntersecting: true }])); } disconnect() {} };
globalThis.ResizeObserver = class { observe() {} };
let marcos = 0;
globalThis.requestAnimationFrame = f => { if (++marcos < 400) setTimeout(() => f(performance.now() + 16 * marcos), 0); return marcos; };
globalThis.fetch = async u => { const f = path.join(RAIZ, String(u).split('?')[0]); return { ok: true, status: 200, json: async () => JSON.parse(readFileSync(f, 'utf8')) }; };
const llamadas = [];
globalThis.MAZUGA = { abrirFoto: (n, desde) => { llamadas.push(['abrirFoto', n, desde?.textContent]); return true; }, verApartamento: n => llamadas.push(['verApartamento', n]) };
let pintados = 0;
globalThis.__MAZUGA_RENDERER__ = class { constructor() { this.shadowMap = {}; } setPixelRatio() {} setSize() {} render() { pintados++; } compile() {} };

// ---------- montar ----------
await import(pathToFileURL(path.join(RAIZ, 'js/dentro.js')).href);
for (let i = 0; i < 1200 && !globalThis.__MAZUGA_DENTRO__; i++) await new Promise(r => setTimeout(r, 25));
const S = globalThis.__MAZUGA_DENTRO__;
const fallos = [];
const ok = (c, m) => { if (!c) fallos.push(m); };
ok(S, 'no ha montado');
ok(figura.classList.contains('con-3d') && !figura.hidden, 'la figura no queda visible con con-3d');
const D = JSON.parse(readFileSync(path.join(RAIZ, 'data/casa-abierta.json'), 'utf8'));
const botonesApto = rotulos.hijos.filter(b => b.classList.contains('dentro-rotulo--apto'));
const rotEst = rotulos.hijos.filter(b => b.classList.contains('dentro-rotulo--estancia'));
ok(botonesApto.length === 6, `rótulos de apartamento: ${botonesApto.length} (esperaba 6)`);
ok(rotEst.every(b => b.hidden), 'hay rótulos de estancia a la vista sin elegir apartamento');
ok(D.inventado === true, 'casa-abierta.json sin «inventado»: true');
// elegir el nº 3 desde su rótulo
botonesApto[2].click();
await new Promise(r => setTimeout(r, 200));
const vis3 = rotEst.filter(b => !b.hidden);
ok(vis3.length === D.apartamentos[2].estancias.length, `estancias del nº 3 a la vista: ${vis3.length}`);
ok(llamadas.some(l => l[0] === 'verApartamento' && l[1] === 3), 'no pide la pestaña del nº 3');
ok(botonesApto[2].getAttribute('aria-pressed') === 'true', 'el rótulo del nº 3 no queda pulsado');
const salon = vis3.find(b => b.tag === 'button' && /mirador/.test(b.textContent));
salon?.click();
ok(llamadas.some(l => l[0] === 'abrirFoto' && l[1] === 'a3-comedor'), 'tocar el salón del nº 3 no abre a3-comedor');
const sinFoto = rotEst.filter(b => b.tag === 'span').length, conFoto = rotEst.filter(b => b.tag === 'button').length;

// ---------- volcar la escena para pintarla ----------
const { THREE, escena, camara } = S;
function volcar(nombre) {
  S.cuadro(); escena.updateMatrixWorld(true); camara.updateMatrixWorld(true);
  const tris = [], cols = [], v = new THREE.Vector3();
  escena.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    let p = o; while (p) { if (!p.visible) return; p = p.parent; }
    const m = o.material; if (!m || m.transparent || m.isShadowMaterial) return;
    const g = o.geometry, pos = g.attributes.position, idx = g.index;
    const c = m.color.clone().convertLinearToSRGB(), e = m.emissive ? m.emissive.clone().convertLinearToSRGB().multiplyScalar(m.emissiveIntensity || 0) : new THREE.Color(0, 0, 0);
    const col = [Math.min(1, c.r + e.r), Math.min(1, c.g + e.g), Math.min(1, c.b + e.b)].map(x => +(x * 255).toFixed(0));
    const n = idx ? idx.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const t = [];
      for (let j = 0; j < 3; j++) { v.fromBufferAttribute(pos, idx ? idx.getX(i + j) : i + j).applyMatrix4(o.matrixWorld); t.push([+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4)]); }
      tris.push(t); cols.push(col);
    }
  });
  const dir = new THREE.Vector3(); camara.getWorldDirection(dir);
  const rot = rotulos.hijos.filter(b => !b.hidden && b.style.visibility !== 'hidden' && b.style.transform).map(b => {
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(b.style.transform); return { x: +m[1], y: +m[2], texto: b.textContent, pulsado: b.classList.contains('es-resaltada') };
  });
  return { nombre, tris, cols, cam: { pos: camara.position.toArray(), mira: camara.position.clone().add(dir).toArray(), fov: camara.fov, ancho: 1280, alto: 720 }, rotulos: rot };
}
const vistas = [];
S.elegir(null); S.fijarGiro(-18 * Math.PI / 180);
S.fijarAbrir(0); vistas.push(volcar('cerrada (al llegar)'));
S.fijarAbrir(1); vistas.push(volcar('abierta'));
S.elegir(3); vistas.push(volcar('abierta con el nº 3 elegido'));
S.elegir(6); S.fijarGiro(45 * Math.PI / 180); vistas.push(volcar('girada, con el nº 6 elegido'));
writeFileSync(salida, JSON.stringify({ vistas }));
const triangulos = vistas[1].tris.length;
const cifras = { fallos, apartamentos: botonesApto.length, estanciasConFoto: conFoto, estanciasSinFoto: sinFoto, pintados, triangulos, llamadas };
console.log(JSON.stringify(cifras, null, 1));
process.exit(fallos.length ? 1 : 0);
