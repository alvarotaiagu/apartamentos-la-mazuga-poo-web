/* ------------------------------------------------------------------
   El conjunto de La Mazuga en 3D: las piezas de casa-modelo.js como mallas
   instanciadas (una por material, nunca una por piedra), los tejados de teja
   curva y chapa como una malla propia y los árboles del jardín instanciados.
   - Sin texturas de foto: todo va a color medido (las fotos de EuroWeb solo
     sirven para medir, decisión 6; las de MrPlan no tienen ninguna fachada de
     frente que valga de textura). El evento `mazuga:casa-textura` queda
     reservado por si algún día se añaden.
   - «La obra» (0–1) va en el sombreador: cada pieza tiene su momento (aT) y
     cae a su sitio creciendo; no se recalcula ninguna matriz.
   - Antes de la obra, el dibujo a línea; de noche, solo huecos reales.
   - Ningún bloque se distingue de otro (decisión 2): mismas piezas, mismo color,
     sin rótulo. `bloque(nombre)` solo da su sitio, por si algún día hace falta.
   Firma: crearCasa(THREE, { alturaEn, movil, ligera, meta }) → { grupo, mallas, poner, bloque }.
   `grupo` está en el marco de data/conjunto-huella.json (x este, y arriba, z sur), con y = 0 en el
   suelo de la terraza sur del bloque este; Mundo lo pone en (0, 0, 0) sin girar.
   meta (terreno.json): meta.casa.bloques.{este,oeste}.y = cota de cada bloque sobre ese y = 0.
   alturaEn(x, z): suelo del mundo; el patio, el jardín, la piscina y los muros la siguen.
   ------------------------------------------------------------------ */
import { modelo, MEDIDAS } from './casa-modelo.js';

const MATERIALES = {
  sillar: { roughness: .92 }, llaga: { roughness: .97 }, revoco: { roughness: .95 }, cornisa: { roughness: .88 },
  carpinteria: { roughness: .7 }, puerta: { roughness: .7 }, madera: { roughness: .62 },
  vidrio: { roughness: .2, metalness: .15 }, vidrioLuz: { roughness: .2, metalness: .15 }, vidrioRecepcion: { roughness: .15, metalness: .2 },
  hierro: { roughness: .6, metalness: .5 }, chapa: { roughness: .45, metalness: .55 }, placa: { roughness: .25, metalness: .4 },
  bajante: { roughness: .7, metalness: .2 }, interior: { roughness: 1 }, losa: { roughness: .88 }, cesped: { roughness: 1 },
  seto: { roughness: .95 }, piedra: { roughness: .95 }, tela: { roughness: .9 }, agua: { roughness: .08, metalness: .1 }, teja: { roughness: .8 },
};
const SIN_SOMBRA = new Set(['vidrio', 'vidrioLuz', 'vidrioRecepcion', 'interior', 'losa', 'cesped', 'agua', 'llaga']);

/** La obra en el sombreador (instanciadas: crece desde el centro de la pieza; sueltas: desde aC). */
function obraVertex(sh, instanciada) {
  sh.vertexShader = 'attribute float aT;\nuniform float uObra;\n' + (instanciada ? '' : 'attribute vec3 aC;\n') + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float kO = clamp((uObra - aT) / .05, 0.0, 1.0);
  kO = kO * kO * (3.0 - 2.0 * kO);
  ${instanciada ? `float syO = max(length(instanceMatrix[1].xyz), .001);
  transformed *= max(kO, .0001);
  transformed.y += (1.0 - kO) * 1.3 / syO;` : `transformed = aC + (transformed - aC) * max(kO, .0001);
  transformed.y += (1.0 - kO) * 1.3;`}`);
}
function conObra(mat, uObra, { instanciada = true } = {}) {
  mat.onBeforeCompile = sh => { sh.uniforms.uObra = uObra; obraVertex(sh, instanciada); };
  mat.customProgramCacheKey = () => `mazuga-obra-${instanciada ? 'i' : 's'}-${mat.type}`;
  return mat;
}

export function crearCasa(THREE, { alturaEn, movil = false, ligera = false, meta = null } = {}) {
  const reducida = movil || ligera;
  const mb = meta?.casa?.bloques || {};
  const cotas = { este: Number(mb.este?.y) || 0, oeste: Number(mb.oeste?.y) || 0 };
  const suelo = typeof alturaEn === 'function' ? (x, z) => alturaEn(x, z) : null;
  const { piezas, luces, tejado, arboles, lineas } = modelo(2003, { ligera: reducida, muestrasTeja: reducida ? 3 : 4, cotas, suelo });

  const grupo = new THREE.Group();
  grupo.name = 'casa-mazuga';
  const local = new THREE.Group();            // marco L (u, y, v) → huella
  local.rotation.y = MEDIDAS.marco.giroY;
  grupo.add(local);

  const uObra = { value: 0 };
  const caja = new THREE.BoxGeometry(1, 1, 1);
  const porTipo = {};
  for (const p of piezas) (porTipo[p.k] ||= []).push(p);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), col = new THREE.Color(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const mallas = {};
  for (const [k, lista] of Object.entries(porTipo)) {
    const mat = conObra(new THREE.MeshStandardMaterial({ color: 0xffffff, ...(MATERIALES[k] || { roughness: .9 }) }), uObra);
    const geo = caja.clone();
    const malla = new THREE.InstancedMesh(geo, mat, lista.length);
    const aT = new Float32Array(lista.length);
    lista.forEach((p, i) => {
      e.set(p.r[0], p.r[1], p.r[2] || 0); q.setFromEuler(e);
      m4.compose(v3.set(...p.p), q, s3.set(...p.s));
      malla.setMatrixAt(i, m4);
      malla.setColorAt(i, col.setHex(p.c ?? 0x888888, THREE.SRGBColorSpace));
      aT[i] = p.t;
    });
    geo.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 1));
    malla.castShadow = !SIN_SOMBRA.has(k);
    malla.receiveShadow = k !== 'vidrio' && k !== 'vidrioLuz';
    malla.customDepthMaterial = conObra(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uObra);
    malla.frustumCulled = false;
    malla.name = 'casa-' + k;
    local.add(malla);
    mallas[k] = malla;
  }

  // ---------- los tejados ----------
  {
    const g = new THREE.BufferGeometry();
    const lin = new Float32Array(tejado.col.length);
    for (let i = 0; i < lin.length; i += 3) { col.setRGB(tejado.col[i], tejado.col[i + 1], tejado.col[i + 2], THREE.SRGBColorSpace); lin[i] = col.r; lin[i + 1] = col.g; lin[i + 2] = col.b; }
    g.setAttribute('position', new THREE.BufferAttribute(tejado.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(lin, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(tejado.t, 1));
    g.setAttribute('aC', new THREE.BufferAttribute(tejado.c, 3));
    g.computeVertexNormals();
    const mat = conObra(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide }), uObra, { instanciada: false });
    const t = new THREE.Mesh(g, mat);
    t.castShadow = t.receiveShadow = true;
    t.customDepthMaterial = conObra(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), uObra, { instanciada: false });
    t.frustumCulled = false; t.name = 'casa-tejado';
    local.add(t);
    mallas.tejado = t;
  }

  // ---------- los árboles del jardín (copa y tronco instanciados) ----------
  if (arboles.length) {
    const copa = new THREE.IcosahedronGeometry(1, reducida ? 1 : 2), tronco = new THREE.CylinderGeometry(.5, .7, 1, 7);
    const mC = conObra(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .95, flatShading: true }), uObra);
    const mT = conObra(new THREE.MeshStandardMaterial({ color: 0x5b4a3a, roughness: .95 }), uObra);
    const iC = new THREE.InstancedMesh(copa, mC, arboles.length), iT = new THREE.InstancedMesh(tronco, mT, arboles.length);
    const tC = new Float32Array(arboles.length), tT = new Float32Array(arboles.length);
    arboles.forEach((a, i) => {
      const ht = a.alto * (a.tipo === 'frondoso' ? .38 : .3), rc = a.copa, hc = Math.min(rc * 1.15, (a.alto - ht) / 2);
      const gr = .16 + a.alto * .015;
      m4.compose(v3.set(a.p[0], a.p[1] + ht / 2, a.p[2]), q.identity(), s3.set(gr, ht, gr)); iT.setMatrixAt(i, m4);
      m4.compose(v3.set(a.p[0], a.p[1] + a.alto - hc, a.p[2]), q.identity(), s3.set(rc, hc, rc)); iC.setMatrixAt(i, m4);
      iC.setColorAt(i, col.setHex(a.c, THREE.SRGBColorSpace));
      tC[i] = a.t + .03; tT[i] = a.t;
    });
    copa.setAttribute('aT', new THREE.InstancedBufferAttribute(tC, 1));
    tronco.setAttribute('aT', new THREE.InstancedBufferAttribute(tT, 1));
    for (const [m, n] of [[iC, 'copas'], [iT, 'troncos']]) {
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'casa-' + n;
      m.customDepthMaterial = conObra(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), uObra);
      local.add(m); mallas[n] = m;
    }
  }

  // ---------- el dibujo a línea (antes de la obra) ----------
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(lineas.flat(), 3));
  const tinta = new THREE.LineBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
  const dibujo = new THREE.LineSegments(gl, tinta);
  dibujo.renderOrder = 2; dibujo.frustumCulled = false; dibujo.visible = false;
  local.add(dibujo);

  // ---------- de noche: solo los huecos reales encendidos, la puerta norte y la recepción ----------
  const brillo = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,200,130,1)'); g.addColorStop(.35, 'rgba(255,170,90,.45)'); g.addColorStop(1, 'rgba(255,150,70,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const halos = [], focos = [];
  const matHalo = new THREE.SpriteMaterial({ map: brillo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, fog: false, toneMapped: false });
  let nLuces = 0;
  for (const l of luces) {
    if (!l.encendida) continue;
    const s = new THREE.Sprite(matHalo);
    const n = l.n || [0, 0], f = l.interior ? 0 : .35;
    s.position.set(l.p[0] + n[0] * f, l.p[1], l.p[2] + n[1] * f);
    s.scale.setScalar(l.interior ? 5 : l.aplique ? (l.foco ? .7 : 1.1) : Math.max(l.w, l.h) * 2);
    s.visible = false;
    local.add(s); halos.push(s);
    // luces de verdad, pocas: la puerta norte de cada bloque y el interior de la recepción
    if ((l.grupo === 'aplique' || l.grupo === 'recepcion') && nLuces < (reducida ? 2 : 4)) {
      const pl = new THREE.PointLight(0xffb36b, 0, l.interior ? 14 : 9, 2);
      pl.position.set(...l.p); local.add(pl); focos.push(pl); nLuces++;
    }
  }
  const luzVidrio = ['vidrioLuz', 'vidrioRecepcion'].map(k => mallas[k]?.material).filter(Boolean);
  for (const m of luzVidrio) { m.emissive = new THREE.Color(0xffa95e); m.emissiveIntensity = 0; }

  return {
    grupo, mallas,
    /** obra 0–1, dibujo 0–1 (opacidad del trazo), noche 0–1 */
    poner({ obra = 1, dibujo: d = 0, noche = 0 } = {}) {
      uObra.value = obra;
      if (mallas.interior) mallas.interior.visible = obra > .3;
      tinta.opacity = d;
      dibujo.visible = d > .01;
      const encendido = noche * Math.min(1, Math.max(0, (obra - .9) / .08));
      for (const m of luzVidrio) m.emissiveIntensity = encendido * 1.6;
      matHalo.opacity = encendido * .8;
      for (const h of halos) h.visible = encendido > .01;
      for (const a of focos) a.intensity = encendido * 6;
    },
    /** sitio de un bloque en la huella ('este' | 'oeste'): { centro: [x, y, z], radio }. Hoy no lo usa nadie (decisión 2). */
    bloque(nombre) {
      const B = MEDIDAS.bloques[nombre]; if (!B) return null;
      const [u, y, v] = MEDIDAS.centro, [x, z] = MEDIDAS.aHuella(u + B.du, v + B.dv);
      return { centro: [x, y + cotas[nombre], z], radio: 11 };
    },
  };
}
