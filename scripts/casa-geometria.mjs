// Vuelca el conjunto (casa-modelo.js) en polígonos del marco de la huella, para la vista previa por
// software (scripts/casa-prueba.py). Sin Three.js ni navegador.
// Uso: node scripts/casa-geometria.mjs [--ligera] [--cota-oeste=1.2] > salida.json
import { modelo, MEDIDAS } from '../js/mundo/casa-modelo.js';
const ligera = process.argv.includes('--ligera');
const co = process.argv.find(a => a.startsWith('--cota-oeste='));
const m = modelo(2003, { ligera, muestrasTeja: ligera ? 3 : 4, cotas: { este: 0, oeste: co ? Number(co.split('=')[1]) : 0 } });
const { piezas, tejado, arboles } = m;
const aH = ([u, y, v]) => { const [x, z] = MEDIDAS.aHuella(u, v); return [+x.toFixed(4), +y.toFixed(4), +z.toFixed(4)]; };
const caras = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
const quads = [], cols = [], kinds = [];
const caja = (p, s, r, c, k) => {
  const [rx, ry, rz = 0] = r, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const v = [];
  for (let i = 0; i < 8; i++) {
    let x = ((i & 1) ? .5 : -.5) * s[0], y = ((i & 2) ? .5 : -.5) * s[1], z = ((i & 4) ? .5 : -.5) * s[2];
    [x, y] = [x * cz - y * sz, x * sz + y * cz];          // giro Z
    [y, z] = [y * cx - z * sx, y * sx + z * cx];          // giro X
    [x, z] = [x * cy + z * sy, -x * sy + z * cy];         // giro Y (orden YXZ de Three: primero Z, luego X, luego Y)
    v.push(aH([p[0] + x, p[1] + y, p[2] + z]));
  }
  const cen = [0, 1, 2].map(j => v.reduce((a, q) => a + q[j], 0) / 8);
  for (const f of caras) {
    // vueltas hacia fuera: la normal (v1 − v0) × (v2 − v0) apunta al lado contrario del centro de la caja
    let q = f.map(i => v[i]);
    const a = q[1].map((x, j) => x - q[0][j]), b = q[2].map((x, j) => x - q[0][j]);
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const fc = [0, 1, 2].map(j => q.reduce((s, p) => s + p[j], 0) / 4 - cen[j]);
    if (n[0] * fc[0] + n[1] * fc[1] + n[2] * fc[2] < 0) q = q.reverse();
    quads.push(q); cols.push(c ?? 0x888888); kinds.push(k);
  }
};
for (const p of piezas) caja(p.p, p.s, p.r, p.c, p.k);
// los árboles, como dos cajas (tronco y copa): solo para las vistas
for (const a of arboles) {
  const ht = a.alto * (a.tipo === 'frondoso' ? .38 : .3), hc = Math.min(a.copa * 1.15, (a.alto - ht) / 2);
  caja([a.p[0], a.p[1] + ht / 2, a.p[2]], [.3, ht, .3], [0, 0, 0], 0x5b4a3a, 'arbol');
  caja([a.p[0], a.p[1] + a.alto - hc, a.p[2]], [a.copa * 1.6, hc * 2, a.copa * 1.6], [0, .4, 0], a.c, 'arbol');
}
const tris = [], tcol = [];
for (let i = 0; i < tejado.pos.length; i += 9) {
  tris.push([0, 1, 2].map(j => aH([tejado.pos[i + 3 * j], tejado.pos[i + 3 * j + 1], tejado.pos[i + 3 * j + 2]])));
  tcol.push([0, 1, 2].map(j => [tejado.col[i + 3 * j], tejado.col[i + 3 * j + 1], tejado.col[i + 3 * j + 2]].map(x => +x.toFixed(3))));
}
process.stdout.write(JSON.stringify({ quads, cols, kinds, tris, tcol, n: { piezas: piezas.length, tejado: tejado.pos.length / 9 } }));
