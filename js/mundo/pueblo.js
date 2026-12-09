/* ------------------------------------------------------------------
   Poo, Celorio y Llanes del Catastro (INSPIRE, wfsBU): cada parte de edificio es un
   volumen sencillo con su huella real, sus plantas (2,85 m cada una) y un
   tejado a dos aguas con la cumbrera en el lado largo de su rectángulo
   mínimo. El color del tejado está medido en la ortofoto (teja, pizarra o
   chapa); los muros, piedra o revoco según el edificio.
   Datos: img/terreno/terreno.json → edificios[] = { a: huella [[x,z]…],
   y: base, h: alero, c: color del tejado, t: tipo, e: ángulo de la cumbrera
   (rad, en x/z), p: pendiente }.
   El conjunto de La Mazuga no está aquí (lo pone casa.js: sus tres
   parcelas se quitan en scripts/terreno.py).
   Sin nieve: a 15 m sobre el mar no cuaja (solo en las cumbres del Cuera,
   que pinta terreno.js).
   ------------------------------------------------------------------ */
// las casas de la costa de Llanes: revoco blanco, crema u ocre claro, alguna de piedra vista
const MUROS = ['#ebe6dc', '#e2dacb', '#d9cdb5', '#efe9df', '#c9b99c', '#d6c2a2', '#a89a86', '#e6dfd0'];

function azar(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** recorta un polígono [[u,v]…] por el semiplano lado·(v − v0) ≥ 0 (Sutherland–Hodgman) */
function recorta(P, v0, lado) {
  const out = [], n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], da = lado * (a[1] - v0), db = lado * (b[1] - v0);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const f = da / (da - db); out.push([a[0] + (b[0] - a[0]) * f, v0, true]); }
  }
  return out;
}

export function crearPueblo(THREE, { meta, movil }) {
  const lista = meta.edificios || [];
  const r = azar(5898);
  const pos = [[], []], col = [[], []];            // [0] cerca de la casa (da sombra), [1] el resto
  const tPos = [[], []], tCol = [[], []];
  const c = new THREE.Color(), cm = new THREE.Color();
  const lejosMax = movil ? 4500 : 1e9;
  let n = 0, tri = 0;
  for (const E of lista) {
    const [cx, cz] = E.a.reduce((s, p) => [s[0] + p[0] / E.a.length, s[1] + p[1] / E.a.length], [0, 0]);
    const d = Math.hypot(cx, cz);
    if (d > lejosMax) continue;
    const k = d < 260 ? 0 : 1;
    n++;
    // marco de la cumbrera: u a lo largo, v de través
    const ca = Math.cos(E.e), sa = Math.sin(E.e);
    let P = E.a.map(([x, z]) => [(x - cx) * ca + (z - cz) * sa, -(x - cx) * sa + (z - cz) * ca]);
    // sentido antihorario en (u, v)
    let area = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area < 0) P = P.reverse();
    const vs = P.map(p => p[1]), v0 = (Math.min(...vs) + Math.max(...vs)) / 2, hw = (Math.max(...vs) - Math.min(...vs)) / 2;
    // E.y es la base (relativa a la cota de la casa) y E.h el alero sobre esa base: sin sumar E.y,
    // los edificios de Pola (690 m más abajo) salían como torres de 700 m
    // la cumbrera sube como mucho 4,5 m sobre el alero: una nave ancha (47 m) a dos aguas con la pendiente de una casa
    // salía con 14 m de tejado; las grandes tienen el tejado más tendido
    const pend = Math.min(E.p, 4.5 / Math.max(hw, .1));
    const alto = (v) => E.y + E.h + pend * Math.max(0, hw - Math.abs(v - v0));
    const aMundo = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca];
    const muro = c.set(MUROS[Math.floor(r() * MUROS.length)]).offsetHSL(0, 0, (r() - .5) * .06);
    const teja = cm.set(E.c);
    const base = E.y - .6;
    for (const lado of [1, -1]) {
      const H = recorta(P, v0, lado);
      if (H.length < 3) continue;
      // muros: cada arista que no sea la propia cumbrera
      for (let i = 0; i < H.length; i++) {
        const a = H[i], b = H[(i + 1) % H.length];
        if (a[2] && b[2]) continue;
        const [ax, az] = aMundo(a[0], a[1]), [bx, bz] = aMundo(b[0], b[1]);
        const ya = alto(a[1]), yb = alto(b[1]);
        pos[k].push(ax, base, az, bx, base, bz, bx, yb, bz, ax, base, az, bx, yb, bz, ax, ya, az);
        for (let j = 0; j < 6; j++) col[k].push(muro.r, muro.g, muro.b);
        tri += 2;
      }
      // faldón: plano (la altura es lineal en v dentro de cada mitad), triangulado por orejas
      const idx = THREE.ShapeUtils.triangulateShape(H.map(p => new THREE.Vector2(p[0], p[1])), []);
      for (const t of idx) {
        const pts = t.map(i => { const [x, z] = aMundo(H[i][0], H[i][1]); return [x, alto(H[i][1]) + .02, z]; });
        // normal hacia arriba
        const ux = pts[1][0] - pts[0][0], uz = pts[1][2] - pts[0][2], wx = pts[2][0] - pts[0][0], wz = pts[2][2] - pts[0][2];
        if (uz * wx - ux * wz < 0) pts.reverse();
        for (const p of pts) { tPos[k].push(...p); const o = (r() - .5) * .03; tCol[k].push(teja.r + o, teja.g + o, teja.b + o); }
        tri++;
      }
    }
  }

  const uNieve = { value: 0 };
  const matMuro = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
  const matTejado = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide });
  matTejado.onBeforeCompile = sh => {
    sh.uniforms.uNieve = uNieve;
    sh.vertexShader = 'varying float vArriba;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vArriba = normal.y;');
    sh.fragmentShader = 'uniform float uNieve;\nvarying float vArriba;\n' + sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .98), uNieve * smoothstep(.55, .8, abs(vArriba)));');
  };
  matTejado.customProgramCacheKey = () => 'pueblo-tejado';
  const grupo = new THREE.Group();
  grupo.name = 'pueblos-catastro';
  const malla = (p, cc, mat, sombra) => {
    if (!p.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    // Color.set('#hex') ya los dejó en lineal
    g.setAttribute('color', new THREE.Float32BufferAttribute(cc, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = sombra; m.receiveShadow = sombra;
    grupo.add(m);
  };
  for (const k of [0, 1]) { malla(pos[k], col[k], matMuro, k === 0); malla(tPos[k], tCol[k], matTejado, k === 0); }
  return {
    grupo,
    estacion() { uNieve.value = 0; },
    cuenta: { edificios: n, triangulos: tri },
  };
}
