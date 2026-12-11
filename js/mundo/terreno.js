/* ------------------------------------------------------------------
   La costa de Poo de Llanes: carga el relieve y las ortofotos del IGN que
   deja scripts/terreno.py en img/terreno/ y monta cuatro mallas, de gruesa
   a fina:
     - la caja entera (10,4 × 12,8 km: del mar a la vertiente sur del
       Cuera, de Barru a Llanes),
     - la franja de costa (de Celorio a Llanes, a 12 m; 24 en el móvil),
       con su ortofoto en dos mitades (norte y sur),
     - el parche de Poo (1.400 m a 4 m: la playa, la ría y el pueblo; los
       dos bloques del conjunto allanados, cada uno a su cota),
     - el patio (160 m a 1 m; la ortofoto más fina, sin los tejados).
   Cada malla se hunde 40 m donde la cubre la siguiente (no se pelean).
   El fondo del mar y de la ría va por debajo del nivel medio (lo tapa el
   agua de mar.js). Para cambiar de sitio no se toca este fichero: se
   regeneran los datos.

   Mundo: origen en el de data/conjunto-huella.json (UTM 30), x este, z sur,
   y = cota − cota del conjunto (sin exagerar). Las alturas van en Uint16
   como (cota + meta.despl) × 10.
   Estación: tinte de la ortofoto (que es de verano) y, en invierno, la nieve
   de un día típico en las cumbres del Cuera (por encima de ~950 m).
   Relieve MDT05 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0).
   ------------------------------------------------------------------ */
const pedir = (url, tipo) => fetch(url, { priority: 'low' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return tipo === 'json' ? r.json() : r.arrayBuffer(); });

// El color según la estación, sobre la ortofoto de verano; en invierno, nieve desde unos 950 m (llena por encima de
// 1.200: solo las cumbres del Cuera), menos en las pendientes fuertes y en el bosque cerrado (asoman).
export const GLSL_ESTACION = `
  vec3 cE = diffuseColor.rgb;
  float lumE = dot(cE, vec3(.299, .587, .114));
  float verdeE = clamp((cE.g - max(cE.r, cE.b)) * 7.0 + .15, 0.0, 1.0);
  vec3 primE = mix(cE, cE * vec3(.92, 1.14, .82), verdeE);
  vec3 verE = mix(cE, cE * vec3(1.05, 1.0, .84), verdeE * .6);
  vec3 otoE = mix(cE, mix(vec3(lumE * 1.45, lumE * 1.0, lumE * .42), vec3(lumE * 1.5, lumE * .62, lumE * .38), .35), verdeE * .7);
  vec3 invE = mix(cE, vec3(lumE * 1.04, lumE * .97, lumE * .9), verdeE * .75);
  diffuseColor.rgb = primE * uEst.x + verE * uEst.y + otoE * uEst.z + invE * uEst.w;
  float cotaN = vMundoY + uCota;
  float pendN = smoothstep(.62, .86, vNormalMundo.y);
  float bosqueN = smoothstep(.16, .08, lumE) * .55;
  float nieve = uEst.w * uNieve * smoothstep(950.0, 1200.0, cotaN) * pendN * (1.0 - bosqueN);
  nieve *= .82 + .18 * fract(sin(dot(floor(vMundoXZ * .35), vec2(12.99, 78.23))) * 43758.5);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .95, .98), clamp(nieve, 0.0, 1.0));
`;

function materialValle(THREE, map, comun, clave) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, comun);
    sh.vertexShader = 'varying vec2 vMundoXZ;\nvarying float vMundoY;\nvarying vec3 vNormalMundo;\n' + sh.vertexShader
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vec4 wpM = modelMatrix * vec4(transformed, 1.0);\n  vMundoXZ = wpM.xz; vMundoY = wpM.y;\n  vNormalMundo = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = `uniform vec4 uEst; uniform float uCota; uniform float uNieve;
varying vec2 vMundoXZ; varying float vMundoY; varying vec3 vNormalMundo;
` + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + GLSL_ESTACION);
  };
  m.customProgramCacheKey = () => 'valle-' + clave;
  return m;
}

/** una rejilla de alturas como malla: rectángulo [x0, z0]–[x1, z1] (mundo), nx × nz vértices, fila 0 = norte.
    huecos: rectángulos donde se hunde 40 m; borde: [norte, sur, oeste, este] metros que se hunde cada lado */
function rejilla(THREE, alt, nx, nz, x0, z0, x1, z1, yDe, huecos, borde = [0, 0, 0, 0]) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx - 1, nz - 1);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), z = p.getZ(k), i = k % nx, j = Math.floor(k / nx);
    let y = yDe(alt[k] / 10);
    for (const h of huecos) if (x > h[0] && x < h[2] && z > h[1] && z < h[3]) { y -= 40; break; }
    if (j === 0) y -= borde[0]; else if (j === nz - 1) y -= borde[1];
    if (i === 0) y -= borde[2]; else if (i === nx - 1) y -= borde[3];
    p.setY(k, y);
  }
  g.computeVertexNormals();
  return g;
}

const bilineal = (arr, w, h, fx, fy) => {
  fx = Math.min(w - 1.001, Math.max(0, fx)); fy = Math.min(h - 1.001, Math.max(0, fy));
  const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
  const p = (ii, jj) => arr[jj * w + ii] / 10;
  return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b;
};

/** La función de alturas (sin Three.js; la usan también las pruebas): la malla más fina que cubre el punto. */
export function funcionAltura(meta, { chico, altG, altP, altD, altT }) {
  const [cx, cz] = meta.casa.xz, cota = meta.casa.cota, EX = meta.exageracion;
  const [nx, nz] = chico ? meta.mallas[0] : meta.mallas[1];
  const P = meta.pasillo, [pnx, pnz] = chico ? P.mallas[0] : P.mallas[1];
  const D = meta.detalle, T = meta.patio;
  const DESPL = meta.despl || 0, yDe = h => (h - DESPL - cota) * EX;
  const gx0 = -cx - meta.ancho / 2, gz0 = -cz - meta.alto / 2;
  return {
    yDe, gx0, gz0,
    alturaEn(x, z) {
      let h;
      if (Math.abs(x) < T.lado / 2 && Math.abs(z) < T.lado / 2) h = bilineal(altT, T.n, T.n, (x / T.lado + .5) * (T.n - 1), (z / T.lado + .5) * (T.n - 1));
      else if (Math.abs(x) < D.lado / 2 && Math.abs(z) < D.lado / 2) h = bilineal(altD, D.n, D.n, (x / D.lado + .5) * (D.n - 1), (z / D.lado + .5) * (D.n - 1));
      else if (x > P.x0 && x < P.x1 && z > P.z0 && z < P.z1) h = bilineal(altP, pnx, pnz, (x - P.x0) / (P.x1 - P.x0) * (pnx - 1), (z - P.z0) / (P.z1 - P.z0) * (pnz - 1));
      else h = bilineal(altG, nx, nz, (x - gx0) / meta.ancho * (nx - 1), (z - gz0) / meta.alto * (nz - 1));
      return yDe(h);
    },
  };
}

/** Los ficheros que pide cargarTerreno (también para las pruebas y el cálculo de pesos). */
export function ficherosTerreno(meta, chico) {
  const [nx, nz] = chico ? meta.mallas[0] : meta.mallas[1];
  const P = meta.pasillo, [pnx, pnz] = chico ? P.mallas[0] : P.mallas[1], kp = chico ? 'm' : 'e';
  return {
    altG: `alturas-${nx}x${nz}.bin`, altP: `pasillo-alturas-${pnx}x${pnz}.bin`, altD: 'detalle-alturas.bin', altT: 'patio-alturas.bin',
    orto: `orto-${chico ? 2048 : 3072}.webp`, orP0: `pasillo-orto-${kp}-0.webp`, orP1: `pasillo-orto-${kp}-1.webp`,
    ortoD: `detalle-orto-${chico ? 1024 : 2048}.webp`, ortoT: `patio-orto-${chico ? 512 : 1024}.webp`, arboles: 'arboles.bin',
    agua: (meta.mar && meta.mar.textura) || 'agua-1024.png',
  };
}

// Lo que pesa cada fichero al bajar (kB; [móvil o ligera, ordenador]; img/terreno a 2026-12-10, terreno.json comprimido
// como lo sirve GitHub Pages). Solo marca el ritmo de la barra «Cargando la costa en 3D · N %»: si se regeneran los datos
// y cambian los tamaños, la barra corre algo distinto y nada más. Las claves son las de ficherosTerreno.
const PESO_KB = {
  meta: [314, 314], altG: [252, 494], altP: [69, 276], altD: [246, 246], altT: [52, 52], arboles: [51, 51],
  orto: [654, 1349], orP0: [104, 389], orP1: [171, 523], ortoD: [183, 675], ortoT: [36, 88], agua: [47, 47],
};

/**
 * alProgreso(f): f de 0 a 1, la parte de los ficheros del terreno ya bajada (por peso); 1 cuando están todos.
 * @returns {Promise<{meta, grupo, alturaEn:(x,z)=>number, comun, EX, materiales, mallas, arboles: Int16Array}>}
 */
export async function cargarTerreno(THREE, { base, movil, ligera, version, renderer, alProgreso }) {
  const v = version ? '?v=' + version : '';
  const chico = movil || ligera;
  const k = chico ? 0 : 1;
  const total = Object.values(PESO_KB).reduce((s, p) => s + p[k], 0);
  let bajado = 0;
  const cuenta = clave => x => { bajado += PESO_KB[clave][k]; if (alProgreso) alProgreso(Math.min(1, bajado / total)); return x; };
  const meta = await pedir(base + 'terreno.json' + v, 'json').then(cuenta('meta'));
  const EX = meta.exageracion;
  const F = ficherosTerreno(meta, chico);
  const [nx, nz] = chico ? meta.mallas[0] : meta.mallas[1];
  const P = meta.pasillo, [pnx, pnz] = chico ? P.mallas[0] : P.mallas[1];
  const D = meta.detalle, T = meta.patio;

  const cargador = new THREE.TextureLoader();
  const bin = clave => pedir(base + F[clave] + v).then(cuenta(clave));
  const tex = clave => new Promise((ok, mal) => cargador.load(base + F[clave] + v, ok, undefined, mal)).then(cuenta(clave));
  const [bufG, bufP, bufD, bufT, bufA, orto, orP0, orP1, ortoD, ortoT, agua] = await Promise.all([
    bin('altG'), bin('altP'), bin('altD'), bin('altT'), bin('arboles'),
    tex('orto'), tex('orP0'), tex('orP1'), tex('ortoD'), tex('ortoT'), tex('agua'),
  ]);
  agua.colorSpace = THREE.NoColorSpace;
  const altG = new Uint16Array(bufG), altP = new Uint16Array(bufP), altD = new Uint16Array(bufD), altT = new Uint16Array(bufT);
  for (const t of [orto, orP0, orP1, ortoD, ortoT]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(chico ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  }

  const comun = {
    uEst: { value: new THREE.Vector4(0, 0, 1, 0) },
    uCota: { value: meta.casa.cota },
    uNieve: { value: 1 },
  };
  const { alturaEn, yDe, gx0, gz0 } = funcionAltura(meta, { chico, altG, altP, altD, altT });

  // los huecos: cada malla se hunde donde la cubre la siguiente, con margen para que la fina tape la costura
  const hP = [P.x0 + 60, P.z0 + 60, P.x1 - 60, P.z1 - 60];
  const hD = [-D.lado / 2 + 30, -D.lado / 2 + 30, D.lado / 2 - 30, D.lado / 2 - 30];
  const hT = [-T.lado / 2 + 8, -T.lado / 2 + 8, T.lado / 2 - 8, T.lado / 2 - 8];
  const mallas = [], materiales = [];
  const pon = (geo, map, clave, prioridad, sombra) => {
    const m = materialValle(THREE, map, comun, clave);
    if (prioridad) { m.polygonOffset = true; m.polygonOffsetFactor = -prioridad; m.polygonOffsetUnits = -prioridad; }
    const malla = new THREE.Mesh(geo, m);
    malla.matrixAutoUpdate = false;
    malla.receiveShadow = !!sombra;
    mallas.push(malla); materiales.push(m);
    return malla;
  };
  pon(rejilla(THREE, altG, nx, nz, gx0, gz0, gx0 + meta.ancho, gz0 + meta.alto, yDe, [hP, hD]), orto, 'g', 0);
  // el pasillo, en dos mitades con su ortofoto cada una; el corte cae en una fila de vértices y en la mitad exacta
  // de la imagen (terreno.py hace que el pasillo mida un múltiplo de 48 m), así que las uv por defecto valen
  const corte = (pnz - 1) / 2;
  for (const [desde, hasta, mapa, borde] of [[0, corte, orP0, [3, 0, 3, 3]], [corte, pnz - 1, orP1, [0, 3, 3, 3]]]) {
    const za = P.z0 + (P.z1 - P.z0) * desde / (pnz - 1), zb = P.z0 + (P.z1 - P.z0) * hasta / (pnz - 1);
    pon(rejilla(THREE, altP.subarray(desde * pnx, (hasta + 1) * pnx), pnx, hasta - desde + 1, P.x0, za, P.x1, zb, yDe, [hD], borde), mapa, 'p', 1);
  }
  pon(rejilla(THREE, altD, D.n, D.n, -D.lado / 2, -D.lado / 2, D.lado / 2, D.lado / 2, yDe, [hT], [4, 4, 4, 4]), ortoD, 'd', 2, true);
  pon(rejilla(THREE, altT, T.n, T.n, -T.lado / 2, -T.lado / 2, T.lado / 2, T.lado / 2, yDe, [], [1.5, 1.5, 1.5, 1.5]), ortoT, 't', 3, true);

  const grupo = new THREE.Group();
  mallas.forEach(m => grupo.add(m));
  return { meta, grupo, alturaEn, comun, EX, materiales, mallas, arboles: new Int16Array(bufA), chico, agua };
}
