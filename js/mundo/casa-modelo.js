/* ------------------------------------------------------------------
   El conjunto de La Mazuga, pieza a pieza. Sin Three.js: genera la lista
   de piezas (cajas) de los dos bloques gemelos, la recepción, el patio,
   la piscina y el jardín, la malla de los tejados (teja curva y chapa) y
   los árboles, para que el 3D lo levante (casa.js), la prueba por software
   lo pinte (scripts/casa-geometria.mjs) y el plan B dibuje la fachada sur.

   TODO lo medible sale de data/conjunto.json (vía ./casa/datos.js, que
   genera scripts/casa-datos.mjs). Con fotos o medidas nuevas se cambian
   esos datos, no este código.

   Coordenadas LOCALES («marco L», las de conjunto.json): x = u (a lo largo
   de las caras largas, hacia 119,8°), y arriba desde la terraza sur del
   bloque este, z = v (hacia el jardín, 209,8°). crearCasa las pasa a la
   huella con un giro en y (MEDIDAS.marco.giroY). Cada pieza: {k, p, s, r, c, t, b, cara, f2}
     k material · p centro · s tamaño · r [rx, ry, rz] (orden YXZ) · c color 0xRRGGBB (sRGB)
     t cuándo se coloca en «la obra» (0–1) · b bloque ('este' | 'oeste' | null)
     cara 'S' y f2 [u0, y0, u1, y1]: las de la fachada sur del bloque este (alzado del plan B)
   ------------------------------------------------------------------ */
import { CONJUNTO as C } from './casa/datos.js';

function azar(semilla) {
  let s = semilla >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hex = h => parseInt(String(h).slice(1), 16);
const lista = v => (Array.isArray(v) ? v : [v]).map(hex);
const A = C.alturas, PL = C.planta, CAJ = PL.caja, CO = C.colores;
const ZOC = A.zocalo.valor, ALERO = A.alero.valor, ALERO_ALA = A.aleroAla.valor, HIL = A.hilada.valor;
const CORN = A.cornisa, VA = A.vueloAlero.valor, VH = A.vueloHastial.valor;
const MURO = PL.muro;
const VC = (CAJ.v0 + CAJ.v1) / 2;                                  // eje de la cumbrera
const SEMI = (CAJ.v1 - CAJ.v0) / 2;
// plano de la teja: sobre la cara del muro a ALERO + cornisa + 0,13; sube hasta la cumbrera (+0,21 del caballete)
const TECHO0 = ALERO + CORN.alto + .13;
const PEND = (A.cumbrera.valor + .21 - TECHO0) / SEMI;
const techo = v => TECHO0 + PEND * Math.min(v - CAJ.v0, CAJ.v1 - v);
const TECHO_ALA0 = ALERO_ALA + CORN.alto + .13;
const ALA_SEMI = (PL.alaEste.v1 - PL.alaEste.v0) / 2;
const PEND_ALA = (A.cumbreraAla.valor - .04 - TECHO_ALA0) / ALA_SEMI;
const ESPEJO = u => 2 * C.fachadaSur.centro - u;                   // el ala oeste es la simétrica del ala este

const aHuella = (u, v) => [u * C.marco.U[0] + v * C.marco.V[0], u * C.marco.U[1] + v * C.marco.V[1]];
const aLocal = (x, z) => [x * C.marco.U[0] + z * C.marco.U[1], x * C.marco.V[0] + z * C.marco.V[1]];

export const MEDIDAS = {
  marco: C.marco,
  bloques: C.bloques,
  caja: CAJ, alero: ALERO, cumbre: techo(VC), zocalo: ZOC,
  centro: [13.68, 4.0, -6.2],                                      // centro del bloque este (marco L)
  pendiente: PEND, techo,
  bloqueCliente: C.bloqueCliente,
  aHuella, aLocal,
};

// rectángulo menos huecos → rectángulos  (r y h: [a0, y0, a1, y1])
function menos(r, huecos) {
  let out = [r];
  for (const h of huecos) {
    const sig = [];
    for (const [a, b, c, d] of out) {
      if (h[0] >= c || h[2] <= a || h[1] >= d || h[3] <= b) { sig.push([a, b, c, d]); continue; }
      if (h[1] > b) sig.push([a, b, c, h[1]]);
      if (h[3] < d) sig.push([a, h[3], c, d]);
      const y0 = Math.max(b, h[1]), y1 = Math.min(d, h[3]);
      if (h[0] > a) sig.push([a, y0, h[0], y1]);
      if (h[2] < c) sig.push([h[2], y0, c, y1]);
    }
    out = sig.filter(([a, b, c, d]) => c - a > .004 && d - b > .004);
  }
  return out;
}
/** tramos dentro de un polígono [[x, z]…] de la recta z = cte (regla par-impar) */
function cortes(poli, z) {
  const xs = [];
  for (let i = 0; i < poli.length; i++) {
    const [x0, z0] = poli[i], [x1, z1] = poli[(i + 1) % poli.length];
    if ((z0 <= z && z1 > z) || (z1 <= z && z0 > z)) xs.push(x0 + (z - z0) / (z1 - z0) * (x1 - x0));
  }
  xs.sort((a, b) => a - b);
  const out = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}
const dentroDe = (poli, x, z) => cortes(poli, z).some(([a, b]) => x >= a && x <= b);
const tObra = y => .16 + .42 * Math.min(1, Math.max(0, y / 10));
const mezcla = (c1, c2, k) => {
  const m = s => Math.round(((c1 >> s) & 255) * (1 - k) + ((c2 >> s) & 255) * k);
  return (m(16) << 16) | (m(8) << 8) | m(0);
};

/**
 * Opciones:
 *  ligera: móvil y ?ligera (sillares y losas mayores, teja con menos muestras)
 *  cotas: { este, oeste } altura de cada bloque sobre el y = 0 del mundo (Mundo allana cada uno a la suya)
 *  suelo(x, z): altura del terreno en la huella (alturaEn de Mundo); lo del jardín y el patio la sigue
 * Devuelve { piezas, luces, tejado, arboles, lineas, cotaPiscina }.
 */
export function modelo(semilla = 2003, { ligera = false, muestrasTeja = ligera ? 3 : 4, cotas = {}, suelo = null } = {}) {
  const r = azar(semilla);
  const COTA = { este: cotas.este ?? 0, oeste: cotas.oeste ?? 0 };
  const piezas = [], luces = [], lineas = [], arboles = [];
  const de = a => a[Math.floor(r() * a.length)];
  const varia = (c, k) => {
    const f = 1 + (r() - .5) * 2 * k;
    return (Math.min(255, Math.round(((c >> 16) & 255) * f)) << 16) | (Math.min(255, Math.round(((c >> 8) & 255) * f)) << 8) | Math.min(255, Math.round((c & 255) * f));
  };
  const REV = hex(CO.revoco.hex), SIL = lista(CO.sillar.hex), CORNC = hex(CO.cornisa.hex), MAD = hex(CO.madera.hex);
  const CARP = hex(CO.carpinteria.hex), VID = hex(CO.vidrio.hex), VIS = hex(CO.visillo.hex), CHM = hex(CO.chapaMirador.hex);
  const BAJ = hex(CO.bajante.hex), HIE = hex(CO.hierro.hex), LLAGA = 0x6a6e70, BLANCO = 0xe6e2d9;
  // la sillería: los tonos medidos, acercados a su media (en la foto las piezas casi no se distinguen unas de otras)
  const SIL_M = SIL.reduce((m, c) => mezcla(m, c, 1 / 2), SIL[0]), piedraSil = () => varia(mezcla(de(SIL), SIL_M, .55), .03);

  // suelo en el marco L (relativo al y = 0 del mundo)
  const sueloL = suelo ? (u, v) => { const [x, z] = aHuella(u, v); const y = suelo(x, z); return Number.isFinite(y) ? y : 0; } : () => 0;

  let bloque = null, dU = 0, dV = 0, encendidas = new Set(), base = 0;
  /** extra.y: altura propia de la pieza (si no, la cota del bloque) */
  const pon = (k, p, s, t, extra = {}) => {
    if (s[0] < .003 || s[1] < .003 || s[2] < .003) return;
    const u = p[0] + dU, v = p[2] + dV, y0 = extra.suelo ? sueloL(u, v) : base;
    piezas.push({ k, p: [u, p[1] + y0, v], s, r: extra.r || [0, 0, 0], c: extra.c ?? null, t: Math.min(1, Math.max(0, t)), b: bloque, cara: extra.cara || null, f2: extra.f2 || null });
  };
  const luz = (p, w, h, extra = {}) => luces.push({ p: [p[0] + dU, p[1] + base, p[2] + dV], w, h, b: bloque, ...extra });
  const linea = (a, b) => lineas.push([a[0] + dU, a[1] + base, a[2] + dV], [b[0] + dU, b[1] + base, b[2] + dV]);

  /* ---------- caras: eje 'u' (la cara va a lo largo de u, en v = val) o 'v'; sg = hacia fuera (+1 / -1) ---------- */
  const cara = (eje, val, sg, nombre) => ({ eje, val, sg, nombre });
  /** caja sobre una cara: a0..a1 a lo largo, y0..y1, f0..f1 hacia fuera (f < 0 dentro del muro) */
  function caja(cr, a0, a1, y0, y1, f0, f1, k, c, t, extra = {}) {
    const fa = cr.val + cr.sg * f0, fb = cr.val + cr.sg * f1;
    const w0 = Math.min(fa, fb), w1 = Math.max(fa, fb);
    const p = cr.eje === 'u' ? [(a0 + a1) / 2, (y0 + y1) / 2, (w0 + w1) / 2] : [(w0 + w1) / 2, (y0 + y1) / 2, (a0 + a1) / 2];
    const s = cr.eje === 'u' ? [Math.abs(a1 - a0), y1 - y0, w1 - w0] : [w1 - w0, y1 - y0, Math.abs(a1 - a0)];
    const f2 = cr.nombre === 'S' && bloque === 'este' && f1 > -.2 ? [Math.min(a0, a1), y0, Math.max(a0, a1), y1] : null;
    pon(k, p, s, t, { c, ...extra, cara: f2 ? 'S' : null, f2 });
  }

  /** sillería a hiladas en un rectángulo de la cara, sin pisar los huecos (la llaga de detrás, tampoco) */
  function silleria(cr, a0, a1, y0, y1, huecos, tB, alto = HIL) {
    const hs = huecos.map(h => [h.a0, h.y0, h.a1, h.y1]);
    for (const [p0, q0, p1, q1] of menos([a0, y0, a1, y1], hs)) caja(cr, p0, p1, q0, q1, -MURO, -.012, 'llaga', LLAGA, tB - .01);
    const escala = ligera ? 1.6 : 1, [pMin, pMax] = C.sillar.zocaloLargo;
    const n = Math.max(1, Math.round((y1 - y0) / (alto * (ligera ? 1.5 : 1)))), hh = (y1 - y0) / n;
    for (let i = 0; i < n; i++) {
      const yb = y0 + i * hh;
      let a = a0 - (i % 2 ? .5 : 0) * (pMin + pMax) / 2 * r();
      while (a < a1 - .01) {
        const w = (pMin + (pMax - pMin) * r()) * escala;
        const s0 = Math.max(a0, a), s1 = Math.min(a1, a + w);
        a += w;
        if (s1 - s0 < .05) continue;
        for (const [p0, q0, p1, q1] of menos([s0 + .006, yb + .006, s1 - .006, yb + hh - .006], hs)) {
          caja(cr, p0, p1, q0, q1, -.1, .018 + r() * .012, 'sillar', piedraSil(), tB + .03 * (yb - y0) / Math.max(1, y1 - y0) + r() * .02);
        }
      }
    }
  }

  /** muro de una cara: revoco por encima del zócalo y sillería por debajo; huecos [{a0, a1, y0, y1}] */
  function muro(cr, a0, a1, y0, y1, huecos, { zocalo = ZOC, tB = .2 } = {}) {
    const hs = huecos.map(h => [h.a0, h.y0, h.a1, h.y1]);
    if (y1 > zocalo) {
      for (const [p0, q0, p1, q1] of menos([a0, Math.max(y0, zocalo), a1, y1], hs)) caja(cr, p0, p1, q0, q1, -MURO, 0, 'revoco', varia(REV, C.colores.revocoVaria / 3), tObra(q0) + r() * .02);
    }
    if (y0 < zocalo) silleria(cr, a0, a1, y0, Math.min(y1, zocalo), huecos, tB);
  }

  /** esquinales alternos en una esquina: o [u, v], dA y dB direcciones a lo largo de las dos caras (desde la esquina) */
  function esquina(o, dA, dB, y0, y1, t0) {
    const n = Math.max(1, Math.round((y1 - y0) / HIL)), hh = (y1 - y0) / n, LG = C.sillar.esquinalLargo, CT = C.sillar.esquinalCorto, R = C.sillar.resalte;
    for (let i = 0; i < n; i++) {
      const [la, lb] = i % 2 ? [CT, LG] : [LG, CT];
      const p0 = [o[0] - R * (dA[0] + dB[0]), o[1] - R * (dA[1] + dB[1])], p1 = [o[0] + la * dA[0] + lb * dB[0], o[1] + la * dA[1] + lb * dB[1]];
      const y = y0 + i * hh;
      const u0 = Math.min(p0[0], p1[0]), u1 = Math.max(p0[0], p1[0]), v0 = Math.min(p0[1], p1[1]), v1 = Math.max(p0[1], p1[1]);
      pon('sillar', [(u0 + u1) / 2, y + hh / 2, (v0 + v1) / 2], [u1 - u0 - .008, hh - .012, v1 - v0 - .008], t0 + .3 * (y / 10) + r() * .015, { c: piedraSil() });
    }
  }

  /** ventana, puerta de cristal o de balcón en una cara */
  function hueco(cr, h, { enSilleria = false } = {}) {
    const { a0, a1, y0, y1 } = h, t = tObra(y0) + .08;
    const k = h.luz && encendidas.has(h.luz) ? 'vidrioLuz' : 'vidrio';
    const fr = .07, fV = -.13, fF0 = -.17, fF1 = -.09;
    caja(cr, a0, a1, y1 - fr, y1, fF0, fF1, 'carpinteria', CARP, t);
    caja(cr, a0, a0 + fr, y0, y1, fF0, fF1, 'carpinteria', CARP, t);
    caja(cr, a1 - fr, a1, y0, y1, fF0, fF1, 'carpinteria', CARP, t);
    caja(cr, a0, a1, y0, y0 + fr, fF0, fF1, 'carpinteria', CARP, t);
    const hojas = h.hojas || 1;
    for (let i = 1; i < hojas; i++) { const a = a0 + (a1 - a0) * i / hojas; caja(cr, a - .03, a + .03, y0, y1, fF0, fF1, 'carpinteria', CARP, t); }
    if (h.tipo === 'puertaVidrio') caja(cr, a0, a1, y1 - .5, y1 - .44, fF0, fF1, 'carpinteria', CARP, t);   // montante
    if (h.tipo === 'ventana' && (y1 - y0) > .9 && !h.sinTravesano) caja(cr, a0, a1, y1 - (y1 - y0) * .38, y1 - (y1 - y0) * .38 + .045, fF0, fF1, 'carpinteria', CARP, t);
    caja(cr, a0 + fr, a1 - fr, y0 + fr, y1 - fr, fV - .01, fV + .01, k, varia(r() < .7 ? mezcla(VID, VIS, .35) : VID, .04), t + .01);
    if (h.luz) { const am = (a0 + a1) / 2, ym = (y0 + y1) / 2, f = .05; luz(cr.eje === 'u' ? [am, ym, cr.val + cr.sg * f] : [cr.val + cr.sg * f, ym, am], a1 - a0, y1 - y0, { n: cr.eje === 'u' ? [0, cr.sg] : [cr.sg, 0], encendida: k === 'vidrioLuz', grupo: h.luz }); }
    if (h.tipo === 'ventana') caja(cr, a0 - .06, a1 + .06, y0 - .07, y0, -.14, .06, 'cornisa', CORNC, t - .02);
    if (enSilleria && h.recercado) {
      const w = .14, re = .035;
      caja(cr, a0 - w, a1 + w, y1, y1 + w, -.05, re, 'sillar', varia(SIL[1], .03), t - .03);
      caja(cr, a0 - w, a0, y0 - .07, y1, -.05, re, 'sillar', varia(SIL[1], .03), t - .03);
      caja(cr, a1, a1 + w, y0 - .07, y1, -.05, re, 'sillar', varia(SIL[1], .03), t - .03);
    }
    if (h.tipo === 'balcon') {
      const B = C.fachadaSur.balconcillo, am = (a0 + a1) / 2, b0 = am - B.ancho / 2, b1 = am + B.ancho / 2, yt = y0 + B.alto;
      caja(cr, b0 - .05, b1 + .05, y0 - .08, y0, 0, B.vuelo + .05, 'cornisa', CORNC, t - .01);
      caja(cr, b0, b1, yt - .04, yt, B.vuelo - .03, B.vuelo + .01, 'hierro', HIE, t + .02);
      caja(cr, b0, b1, y0 + .08, y0 + .11, B.vuelo - .03, B.vuelo + .01, 'hierro', HIE, t + .02);
      const nb = Math.round(B.ancho / (ligera ? .2 : .11));
      for (let i = 0; i <= nb; i++) { const a = b0 + (b1 - b0) * i / nb; caja(cr, a - .009, a + .009, y0, yt, B.vuelo - .02, B.vuelo, 'hierro', HIE, t + .02); }
      for (const a of [b0, b1]) caja(cr, a - .015, a + .015, y0, yt, 0, B.vuelo, 'hierro', HIE, t + .02);
    }
  }

  /** mirador de madera acristalado sobre una cara */
  function mirador(cr, m, conLosa = true) {
    const { u0: a0, u1: a1, y0, y1, vuelo: V } = m, t = tObra(y0) + .1, zm = m.zocaloMadera;
    const k = m.luz && encendidas.has(m.luz) ? 'vidrioLuz' : 'vidrio';
    const L = conLosa ? C.fachadaSur.losaMirador : { alto: .2, vuelo: V + .08 };
    caja(cr, a0 - .06, a1 + .06, y0 - L.alto, y0, 0, L.vuelo, 'cornisa', CORNC, t - .02);
    const P = .09, fe = V, fi = V - .08;
    for (const a of [a0, a1 - P]) caja(cr, a, a + P, y0, y1, fi - .02, fe, 'madera', MAD, t);
    const filasY = [y0, y0 + zm]; for (let i = 1; i < m.filas; i++) filasY.push(y0 + zm + (y1 - y0 - zm) * i / m.filas); filasY.push(y1 - .07);
    for (const y of filasY) caja(cr, a0, a1, y, y + .07, fi, fe, 'madera', MAD, t);
    for (let i = 1; i < m.columnas; i++) { const a = a0 + (a1 - a0) * i / m.columnas; caja(cr, a - .035, a + .035, y0, y1, fi, fe, 'madera', MAD, t); }
    caja(cr, a0 + P, a1 - P, y0 + .07, y0 + zm, fi - .02, fi + .04, 'madera', varia(MAD, .06), t);
    caja(cr, a0 + P, a1 - P, y0 + zm + .07, y1 - .07, fi - .03, fi - .01, k, mezcla(VID, VIS, .3), t + .01);
    for (const a of [a0, a1 - P]) {                                                                  // los dos costados
      const s0 = a === a0 ? a0 : a1 - .07, s1 = s0 + .07;
      for (const y of filasY) caja(cr, s0, s1, y, y + .07, 0, fe, 'madera', MAD, t);
      caja(cr, s0, s1, y0 + .07, y0 + zm, .02, fi, 'madera', varia(MAD, .06), t);
      caja(cr, s0 + .02, s1 - .02, y0 + zm + .07, y1 - .07, .02, fi, k, mezcla(VID, VIS, .3), t + .01);
      caja(cr, s0, s1, y0, y1, fi / 2 - .035, fi / 2 + .035, 'madera', MAD, t);
    }
    // tejadillo de chapa
    const sube = .28, ang = Math.atan2(sube, V + .12), largo = Math.hypot(sube, V + .12);
    const rx = cr.eje === 'u' ? [ang * cr.sg, 0, 0] : [0, 0, -ang * cr.sg];
    caja(cr, a0 - .1, a1 + .1, y1 + sube / 2 - .02, y1 + sube / 2 + .02, (V + .12) / 2 - largo / 2, (V + .12) / 2 + largo / 2, 'chapa', CHM, t + .05, { r: rx });
    caja(cr, a0 - .1, a1 + .1, y1 - .02, y1 + .06, 0, V + .12, 'madera', MAD, t + .04);
    if (m.luz) { const am = (a0 + a1) / 2, f = V + .05, ym = (y0 + y1) / 2; luz(cr.eje === 'u' ? [am, ym, cr.val + cr.sg * f] : [cr.val + cr.sg * f, ym, am], a1 - a0, y1 - y0, { n: cr.eje === 'u' ? [0, cr.sg] : [cr.sg, 0], encendida: k === 'vidrioLuz', grupo: m.luz }); }
  }

  /* ---------- mobiliario suelto ---------- */
  function sombrilla(u, v, lado, cuadrada, ex = {}) {
    const t = .93 + r() * .03, y = 2.25;
    pon('madera', [u, y / 2, v], [.05, y, .05], t, { ...ex, c: 0x9a7a52 });
    const n = cuadrada ? 4 : 6;
    for (let i = 0; i < n; i++) {
      const a = i * 2 * Math.PI / n, w = cuadrada ? lado : lado * .55;
      pon('tela', [u + Math.sin(a) * lado / 4, y - .17, v + Math.cos(a) * lado / 4], [w, .03, lado / 2 * 1.03], t, { ...ex, c: 0xf2efe6, r: [.3, a, 0] });
    }
    pon('hierro', [u, .03, v], [.4, .06, .4], t, { ...ex, c: 0x6a6a68 });
  }
  function mesa(u, v) {
    const t = .9;
    pon('vidrio', [u, .74, v], [.95, .02, .95], t, { c: 0x9fb2b4 });
    for (const [a, b] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) pon('hierro', [u + a, .37, v + b], [.03, .74, .03], t, { c: HIE });
    for (const [a, b] of [[0, -.75], [0, .75], [-.75, 0], [.75, 0]]) { pon('hierro', [u + a, .45, v + b], [.45, .04, .45], t, { c: 0x3a3a3a }); pon('tela', [u + a, .5, v + b], [.42, .05, .42], t, { c: 0xe8e8e8 }); }
  }

  /* ================= un bloque ================= */
  function unBloque(nombre) {
    bloque = nombre; const B = C.bloques[nombre]; dU = B.du; dV = B.dv; base = COTA[nombre];
    encendidas = new Set(nombre === 'este' ? ['apto1', 'apto3', 'apto4', 'apto6', 'escalera'] : ['apto2', 'apto3', 'apto5', 'escalera']);
    const { u0, u1, v0, v1 } = CAJ;
    const S = cara('u', v1, 1, 'S'), N = cara('u', v0, -1, 'N'), E = cara('v', u1, 1, 'E'), O = cara('v', u0, -1, 'O');
    const FS = C.fachadaSur, FN = C.fachadaNorte, AE = PL.alaEste, AO = PL.alaOeste, PN = PL.panelNorte;
    const hu = h => ({ ...h, a0: h.u0 ?? h.a0 ?? h.v0, a1: h.u1 ?? h.a1 ?? h.v1 });

    // ---- fachada sur ----
    const huecosS = [...FS.huecos.map(hu), ...FS.miradores.map(m => ({ a0: m.u0 + .09, a1: m.u1 - .09, y0: m.y0 + .07, y1: m.y1 - .07 }))];
    muro(S, u0, u1, 0, ALERO, huecosS);
    for (const h of FS.huecos) hueco(S, hu(h), { enSilleria: h.y1 < ZOC });
    for (const m of FS.miradores) mirador(S, m);

    // ---- fachada norte: dos tramos de muro y el paño de sillería que vuela ----
    const huecosN = FN.huecos.map(hu);
    muro(N, u0, PN.u0, 0, ALERO, huecosN.filter(h => h.a1 <= PN.u0));
    muro(N, PN.u1, u1, 0, ALERO, huecosN.filter(h => h.a0 >= PN.u1));
    for (const h of FN.huecos) hueco(N, hu(h), { enSilleria: h.y1 < ZOC });
    {
      const NP = cara('u', PN.v0, -1, 'NP'), P = FN.panel, pu = P.puerta, t = .3;
      const hp = [{ a0: pu.u0, a1: pu.u1, y0: 0, y1: pu.y1 }, { a0: P.mirador.u0 + .09, a1: P.mirador.u1 - .09, y0: P.mirador.y0 + .07, y1: P.mirador.y1 - .07 }];
      silleria(NP, PN.u0, PN.u1, 0, ALERO, hp, .18);
      for (const [uu, sg] of [[PN.u0, -1], [PN.u1, 1]]) silleria(cara('v', uu, sg, 'NPL'), PN.v0, v0, 0, ALERO, [], .18);
      // la puerta de madera (dos hojas y un fijo), metida 0,36 m
      caja(NP, pu.u0, pu.u1, 0, pu.y1, -.42, -.36, 'puerta', CARP, t);
      for (const a of [pu.u0 + .55, pu.u0 + 1.3]) caja(NP, a - .02, a + .02, 0, pu.y1 - .05, -.36, -.33, 'carpinteria', mezcla(CARP, 0, .3), t);
      caja(NP, pu.u0, pu.u1, pu.y1 - .5, pu.y1 - .45, -.36, -.33, 'carpinteria', mezcla(CARP, 0, .3), t);
      caja(NP, pu.u0 + .05, pu.u0 + .52, pu.y1 - .45, pu.y1 - .08, -.37, -.35, 'vidrioLuz', mezcla(VID, VIS, .2), t);
      caja(NP, pu.u0, pu.u1, -.01, .03, -.45, .04, 'cornisa', CORNC, t);
      luz([(pu.u0 + pu.u1) / 2, 2.3, PN.v0 - .1], .5, .4, { n: [0, -1], encendida: true, grupo: 'escalera' });
      mirador(NP, P.mirador, false);
      const ap = P.aplique; caja(NP, ap.u - .07, ap.u + .07, ap.y - .14, ap.y + .14, 0, .12, 'hierro', HIE, .9);
      luz([ap.u, ap.y, PN.v0 - .25], .3, .3, { aplique: true, encendida: true, grupo: 'aplique' });
      caja(NP, PN.u0 - CORN.vuelo, PN.u1 + CORN.vuelo, ALERO, ALERO + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, .6);
    }

    // ---- hastiales (con el tramo del ala) ----
    for (const [cr, ala, nom] of [[E, AE, 'este'], [O, AO, 'oeste']]) {
      const vs = C.hastiales[nom].ventanas.map(h => ({ ...h, tipo: 'ventana', hojas: 1, a0: h.v0, a1: h.v1, sinTravesano: true }));
      muro(cr, ala.v1, v1, 0, ALERO, []);
      muro(cr, v0, ala.v0, 0, ALERO, []);
      muro(cr, ala.v0, ala.v1, ALERO_ALA - .1, ALERO, []);
      const hs = vs.map(h => [h.a0, h.y0, h.a1, h.y1]), paso = ligera ? .3 : .16;
      for (let y = ALERO; y < techo(VC) - .16; y += paso) {
        const yt = Math.min(y + paso, techo(VC) - .14);
        const dist = Math.max(0, (yt + .14 - TECHO0) / PEND);
        const b0 = v0 + dist, b1 = v1 - dist;
        if (b1 - b0 < .02) continue;
        for (const [p0, q0, p1, q1] of menos([b0, y, b1, yt + .001], hs)) caja(cr, p0, p1, q0, q1, -MURO, 0, 'revoco', varia(REV, .01), tObra(y) + .02);
      }
      for (const h of vs) hueco(cr, h);
    }

    // ---- las dos alas ----
    for (const nom of ['este', 'oeste']) {
      const ala = nom === 'este' ? AE : AO, fuera = nom === 'este' ? ala.u1 : ala.u0, sgE = nom === 'este' ? 1 : -1;
      const AS = cara('u', ala.v1, 1, 'S'), AN = cara('u', ala.v0, -1, 'N'), AX = cara('v', fuera, sgE, nom === 'este' ? 'E' : 'O');
      const def = C.alas.este;
      const LUZ_O = { apto2: 'apto1', apto4: 'apto3' };
      const espejo = h => (nom === 'este' ? h : { ...h, a0: ESPEJO(h.a1), a1: ESPEJO(h.a0), luz: LUZ_O[h.luz] || h.luz });
      const hS = def.sur.map(espejo), hX = def.este.map(h => (nom === 'este' ? h : { ...h, luz: LUZ_O[h.luz] || h.luz }));
      muro(AS, ala.u0, ala.u1, 0, ALERO_ALA, hS);
      muro(AN, ala.u0, ala.u1, 0, ALERO_ALA, []);
      muro(AX, ala.v0, ala.v1, 0, ALERO_ALA, hX);
      for (const h of hS) hueco(AS, h, { enSilleria: h.y1 < ZOC });
      for (const h of hX) hueco(AX, h);
      const tC = .55, e0 = ala.u0 - (sgE < 0 ? CORN.vuelo : 0), e1 = ala.u1 + (sgE > 0 ? CORN.vuelo : 0);
      caja(AS, e0, e1, ALERO_ALA, ALERO_ALA + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, tC);
      caja(AN, e0, e1, ALERO_ALA, ALERO_ALA + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, tC);
      caja(AX, ala.v0 - CORN.vuelo, ala.v1 + CORN.vuelo, ALERO_ALA, ALERO_ALA + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, tC);
      esquina([fuera, ala.v1], [-sgE, 0], [0, -1], ZOC, ALERO_ALA, .3);
      esquina([fuera, ala.v0], [0, 1], [-sgE, 0], ZOC, ALERO_ALA, .3);
      pon('interior', [(ala.u0 + ala.u1) / 2, ALERO_ALA / 2, (ala.v0 + ala.v1) / 2], [ala.u1 - ala.u0 - .5, ALERO_ALA - .2, ala.v1 - ala.v0 - .7], .3, { c: hex(CO.interior.hex) });
    }

    // ---- cornisa del núcleo y esquinales ----
    caja(S, u0 - CORN.vuelo, u1 + CORN.vuelo, ALERO, ALERO + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, .6);
    caja(N, u0 - CORN.vuelo, PN.u0, ALERO, ALERO + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, .6);
    caja(N, PN.u1, u1 + CORN.vuelo, ALERO, ALERO + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, .6);
    for (const [cr, a] of [[E, v1], [E, v0], [O, v1], [O, v0]]) {
      const s = a === v1 ? 1 : -1;
      caja(cr, s > 0 ? a - .35 : a, s > 0 ? a : a + .35, ALERO, ALERO + CORN.alto, -.05, CORN.vuelo, 'cornisa', CORNC, .6);
    }
    esquina([u1, v1], [-1, 0], [0, -1], ZOC, ALERO, .2);
    esquina([u0, v1], [1, 0], [0, -1], ZOC, ALERO, .2);
    esquina([u1, v0], [0, 1], [-1, 0], ZOC, ALERO, .2);
    esquina([u0, v0], [0, 1], [1, 0], ZOC, ALERO, .2);

    // ---- buhardillas ----
    const BU = FS.buhardilla, FR = BU.frente;
    for (const b of FS.buhardillas) {
      const BF = cara('u', FR, 1, 'S'), y0 = techo(FR) - .05, ye = BU.alero, t = .66;
      const [m, w0, w1] = BU.ventana;
      const hv = { a0: b.u0 + m, a1: b.u1 - m, y0: w0, y1: w1, tipo: 'ventana', hojas: 2, luz: b.luz, sinTravesano: true };
      for (const [p0, q0, p1, q1] of menos([b.u0, y0, b.u1, ye], [[hv.a0, hv.y0, hv.a1, hv.y1]])) caja(BF, p0, p1, q0, q1, -.15, 0, 'revoco', varia(REV, .01), t);
      hueco(BF, hv);
      caja(BF, b.u0 - .12, b.u1 + .12, ye - .1, ye + .02, -.05, .12, 'cornisa', CORNC, t + .02);
      const atras = v1 - (ye - TECHO0) / PEND;
      for (const uu of [b.u0, b.u1 - .12]) {
        for (let v = FR; v > atras; v -= .2) {
          const vb = Math.max(atras, v - .2), yb = techo(v) - .05;
          if (ye - yb < .03) continue;
          pon('revoco', [uu + .06, (yb + ye) / 2, (v + vb) / 2], [.12, ye - yb, v - vb + .002], t, { c: BLANCO });
        }
      }
      pon('interior', [(b.u0 + b.u1) / 2, (y0 + ye) / 2, (FR + atras) / 2 - .1], [b.u1 - b.u0 - .3, ye - y0 - .1, FR - atras - .1], .6, { c: hex(CO.interior.hex) });
    }

    // ---- ventanas de tejado, placas, chimeneas, antena, bajantes ----
    const angS = Math.atan(PEND), cosA = Math.cos(angS), sinA = Math.sin(angS);
    const sobreFaldon = (u, s0, s1, ancho, grueso, k, col, sur, t, eleva = .05) => {
      const sm = (s0 + s1) / 2, dh = sm * cosA;
      const vEave = sur ? v1 + VA : v0 - VA, y = TECHO0 - PEND * VA + sm * sinA + eleva;
      pon(k, [u, y, sur ? vEave - dh : vEave + dh], [ancho, grueso, s1 - s0], t, { c: col, r: [sur ? angS : -angS, 0, 0] });
    };
    for (const [lista_, sur] of [[FS.ventanasTejado, true], [FN.ventanasTejado, false]]) {
      for (const w of lista_) { sobreFaldon(w.u, w.s0, w.s1, w.ancho + .1, .08, 'chapa', 0x5d6063, sur, .8); sobreFaldon(w.u, w.s0 + .06, w.s1 - .06, w.ancho - .06, .1, 'vidrio', 0x3b4954, sur, .81); }
    }
    for (const p of FS.placas) {
      const n = 2, w = (p.u1 - p.u0) / n;
      for (let i = 0; i < n; i++) sobreFaldon(p.u0 + w * (i + .5), FS.placasFaldon[0], FS.placasFaldon[1], w - .05, .07, 'placa', 0x24324a, true, .86, .12);
    }
    for (const ch of C.chimeneas) {
      const b0 = techo(ch.v) - .3, l = ch.lado;
      for (let y = b0, i = 0; y < ch.tope - .01; i++) {
        const hh = Math.min(.3, ch.tope - y);
        pon('sillar', [ch.u, y + hh / 2, ch.v], [l - (i % 2) * .01, hh - .012, l - ((i + 1) % 2) * .01], .82 + .06 * (y - b0) / (ch.tope - b0), { c: varia(de(SIL), .07) });
        y += hh;
      }
      pon('llaga', [ch.u, (b0 + ch.tope) / 2, ch.v], [l - .04, ch.tope - b0, l - .04], .81, { c: LLAGA });
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pon('sillar', [ch.u + dx * (l / 2 - .06), ch.tope + .12, ch.v + dz * (l / 2 - .06)], [.1, .24, .1], .9, { c: SIL[2] });
      pon('sillar', [ch.u, ch.tope + .28, ch.v], [l + .14, .08, l + .14], .91, { c: SIL[3] });
      pon('sillar', [ch.u, ch.tope + .36, ch.v], [l * .5, .08, l * .5], .92, { c: SIL[3] });
    }
    {
      const an = C.antena, b0 = techo(an.v) - .1;
      pon('chapa', [an.u, (b0 + an.alto) / 2, an.v], [.04, an.alto - b0, .04], .95, { c: 0x9a9da0 });
      for (let i = 0; i < 3; i++) pon('chapa', [an.u, an.alto - .2 - i * .35, an.v], [1.0 - i * .2, .025, .025], .96, { c: 0xa8abae, r: [0, .4, 0] });
      const pa = an.parabolica;
      pon('chapa', [pa.u, pa.y, pa.v], [pa.diametro, pa.diametro, .06], .96, { c: 0xdedcd6, r: [-.35, .55, 0] });
      pon('chapa', [pa.u, techo(pa.v) + (pa.y - techo(pa.v)) / 2, pa.v - .1], [.05, pa.y - techo(pa.v), .05], .95, { c: 0x9a9da0 });
    }
    for (const b of C.bajantes) pon('bajante', [b.u, (ALERO + .1) / 2, b.v], [.09, ALERO + .1, .09], .55, { c: BAJ });

    // ---- terraza sur (baldosa roja) y su mobiliario ----
    {
      const T = C.terraza, TP = lista(CO.terraza.hex), b = ligera ? T.baldosa * 3 : T.baldosa;
      for (const R of [T.rect, T.esquinaEste]) {
        for (let u = R.u0; u < R.u1 - .01; u += b) for (let v = R.v0; v < R.v1 - .01; v += b) {
          const uu = Math.min(R.u1, u + b), vv = Math.min(R.v1, v + b);
          if (R === T.esquinaEste && u < CAJ.u1) continue;
          pon('losa', [(u + uu) / 2, .03, (v + vv) / 2], [uu - u - .008, .06, vv - v - .008], .05 + r() * .03, { c: varia(de(TP), .05) });
        }
      }
      const M = C.mobiliario;
      for (const s of M.sombrillasTerraza) sombrilla(s.u, s.v, 2.4, true);
      for (const m of M.mesasTerraza) mesa(m.u, m.v);
    }

    // ---- interior oscuro (lo que se ve por los huecos) ----
    pon('interior', [(u0 + u1) / 2, ALERO / 2, (v0 + v1) / 2], [u1 - u0 - .7, ALERO - .2, v1 - v0 - .7], .3, { c: hex(CO.interior.hex) });

    // ---- el dibujo a línea ----
    const rect = (a, b, c, d, y) => { linea([a, y, b], [c, y, b]); linea([c, y, b], [c, y, d]); linea([c, y, d], [a, y, d]); linea([a, y, d], [a, y, b]); };
    rect(u0, v0, u1, v1, 0); rect(u0, v0, u1, v1, ALERO);
    for (const [a, b] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) linea([a, 0, b], [a, ALERO, b]);
    const yE = TECHO0 - PEND * VA;
    linea([u0 - VH, techo(VC), VC], [u1 + VH, techo(VC), VC]);
    for (const a of [u0 - VH, u1 + VH]) { linea([a, yE, v1 + VA], [a, techo(VC), VC]); linea([a, yE, v0 - VA], [a, techo(VC), VC]); }
    linea([u0 - VH, yE, v1 + VA], [u1 + VH, yE, v1 + VA]); linea([u0 - VH, yE, v0 - VA], [u1 + VH, yE, v0 - VA]);
    for (const ala of [AE, AO]) { rect(ala.u0, ala.v0, ala.u1, ala.v1, 0); rect(ala.u0, ala.v0, ala.u1, ala.v1, ALERO_ALA); for (const a of [ala.u0, ala.u1]) for (const b of [ala.v0, ala.v1]) linea([a, 0, b], [a, ALERO_ALA, b]); }
    for (const h of FS.huecos) { const z = v1 + .02; linea([h.u0, h.y0, z], [h.u1, h.y0, z]); linea([h.u0, h.y1, z], [h.u1, h.y1, z]); linea([h.u0, h.y0, z], [h.u0, h.y1, z]); linea([h.u1, h.y0, z], [h.u1, h.y1, z]); }
    for (const m of FS.miradores) { rect(m.u0, v1, m.u1, v1 + m.vuelo, m.y0); rect(m.u0, v1, m.u1, v1 + m.vuelo, m.y1); linea([m.u0, m.y0, v1 + m.vuelo], [m.u0, m.y1, v1 + m.vuelo]); linea([m.u1, m.y0, v1 + m.vuelo], [m.u1, m.y1, v1 + m.vuelo]); }
  }

  for (const b of ['oeste', 'este']) unBloque(b);

  /* ================= la recepción (bloque este) ================= */
  {
    const B = C.bloques[C.recepcion.bloque]; bloque = null; dU = B.du; dV = B.dv; base = COTA[C.recepcion.bloque];
    const R = C.recepcion, P = R.poligono, t = .3, MON = 0x8e7a55;
    for (let i = 0; i < P.length; i++) {
      const [a, b] = [P[i], P[(i + 1) % P.length]];
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = Math.atan2(-dz, dx);
      const n = [dz / L, -dx / L];                                     // hacia fuera (el polígono gira así en u, v)
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const tramo = (k, y0, y1, f0, f1, col, tt, s0 = -L / 2, s1 = L / 2) => {
        const s = (s0 + s1) / 2, f = (f0 + f1) / 2;
        pon(k, [mid[0] + dx / L * s + n[0] * f, (y0 + y1) / 2, mid[1] + dz / L * s + n[1] * f], [s1 - s0, y1 - y0, Math.abs(f1 - f0)], tt, { c: col, r: [0, ry, 0] });
      };
      tramo('sillar', 0, R.zocalo, -.3, .02, varia(SIL[0], .04), t);
      tramo('vidrioRecepcion', R.zocalo, R.alto - .12, -.16, -.12, 0x58666c, t + .05);
      tramo('chapa', R.alto - .12, R.alto + .18, -.25, .02, hex(CO.chapa.hex), t + .08);
      const nm = Math.max(1, Math.round(L / 1.45));
      for (let j = 0; j <= nm; j++) { const s = -L / 2 + L * j / nm; tramo('madera', R.zocalo, R.alto - .12, -.2, -.08, MON, t + .06, s - .045, s + .045); }
      for (let j = 0; j < nm; j++) { const s = -L / 2 + L * (j + .5) / nm; luz([mid[0] + dx / L * s + n[0] * R.vuelo * .55, R.alto + .12, mid[1] + dz / L * s + n[1] * R.vuelo * .55], .25, .25, { aplique: true, encendida: true, grupo: 'foco', foco: true }); }
    }
    for (const cu of R.cubiertas) {
      pon('interior', [(cu.u0 + cu.u1) / 2, R.zocalo / 2 + .02, (cu.v0 + cu.v1) / 2], [cu.u1 - cu.u0 - .5, R.zocalo, cu.v1 - cu.v0 - .5], t, { c: 0x6b4a32 });
      luz([(cu.u0 + cu.u1) / 2, 1.6, (cu.v0 + cu.v1) / 2], 2.5, 2, { aplique: true, encendida: true, grupo: 'recepcion', interior: true });
    }
  }

  /* ================= el patio, el jardín y la piscina (en la huella, pasados al marco L) ================= */
  const GIRO = -C.marco.giroY;            // una caja alineada con la huella lleva este giro en el marco L
  bloque = null; dU = 0; dV = 0; base = 0;
  /** rellena un polígono de la huella con celdas alineadas con la huella; color(x, z) → número o {c, junta, suelta} */
  function rellenar(poli, k, y, grueso, celda, color, t, { quitar = [], cota = null } = {}) {
    const zs = poli.map(p => p[1]), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const val = c => (typeof c === 'number' ? { c } : c);
    for (let z = z0; z < z1 - .01; z += celda) {
      const zm = Math.min(z1, z + celda), zc = (z + zm) / 2;
      for (const [a, b] of cortes(poli, zc)) {
        let tramos = [[a, b]];
        for (const q of quitar) {
          const sig = [];
          for (const [p0, p1] of tramos) { let cur = p0; for (const [c0, c1] of cortes(q, zc)) { if (c1 <= cur || c0 >= p1) continue; if (c0 > cur) sig.push([cur, c0]); cur = Math.max(cur, c1); } if (cur < p1) sig.push([cur, p1]); }
          tramos = sig;
        }
        for (const [p0, p1] of tramos) {
          let x = p0;
          while (x < p1 - .01) {
            const c = val(color(x + celda / 2, zc)); let x2 = Math.min(p1, x + celda);
            // sobre el terreno, las celdas no se unen (para que sigan la pendiente); a una cota fija, sí
            while (cota !== null && !c.suelta && x2 < p1 - .01 && val(color(x2 + celda / 2, zc)).c === c.c) x2 = Math.min(p1, x2 + celda);
            if (c.c !== -1) {
              const [u, v] = aLocal((x + x2) / 2, zc);
              const ex = { c: c.c, r: [0, GIRO, 0] };
              if (cota === null) ex.suelo = true;
              pon(k, [u, y + (cota ?? 0) - grueso / 2, v], [x2 - x - (c.junta ?? .01), grueso, zm - z - (c.junta ?? .01)], t + r() * .02, ex);
            }
            x = x2;
          }
        }
      }
    }
  }

  // patio solado de cada parcela, cortado por la línea de la fachada norte de su bloque
  {
    const PA = C.parcelas, F = C.patio.franjas, PLS = lista(CO.patioLosa.hex), CA = lista(CO.patioCanto.hex), FRJ = hex(CO.patioFranja.hex);
    const recep = C.recepcion.poligono.map(([u, v]) => aHuella(u + C.bloques[C.recepcion.bloque].du, v + C.bloques[C.recepcion.bloque].dv));
    const rad = F.angulos.map(a => a * Math.PI / 180);
    for (const [poli, nom] of [[PA.patioEste, 'este'], [PA.patioOeste, 'oeste']]) {
      const corte = PA.patioCorte[nom];
      const fuera = (x, z) => aLocal(x, z)[1] > corte || (nom === 'este' && dentroDe(recep, x, z));
      const col = (x, z) => {
        if (fuera(x, z)) return { c: -1 };
        const i = Math.floor((x * Math.cos(rad[0]) + z * Math.sin(rad[0])) / F.paso), j = Math.floor((x * Math.cos(rad[1]) + z * Math.sin(rad[1])) / F.paso);
        return ((i + j) % 3 + 3) % 3 === 0 ? { c: CA[((i * 7 + j * 3) % CA.length + CA.length) % CA.length], junta: .02 } : { c: PLS[((i + j * 5) % PLS.length + PLS.length) % PLS.length], junta: .02 };
      };
      rellenar(poli, 'losa', .045, .05, ligera ? 1.2 : .6, col, .03);
      // las franjas claras en diagonal: recta x·cos + z·sin = d, a lo largo de (−sin, cos)
      for (const a of rad) {
        const ca = Math.cos(a), sa = Math.sin(a), ry = GIRO + Math.atan2(-sa, ca), paso = ligera ? 1 : .5;
        for (let k = -14; k <= 14; k++) {
          const d = k * F.paso;
          for (let s = -60; s < 60; s += paso) {
            const x = d * ca - sa * (s + paso / 2), z = d * sa + ca * (s + paso / 2);
            if (!dentroDe(poli, x, z) || fuera(x, z)) continue;
            const [u, v] = aLocal(x, z);
            pon('losa', [u, .05, v], [F.ancho, .05, paso + .01], .045, { c: FRJ, r: [0, ry, 0], suelo: true });
          }
        }
      }
    }
  }
  // césped
  for (const poli of C.jardin.cesped) rellenar(poli, 'cesped', .03, .04, ligera ? 2.4 : 1.2, () => hex(CO.cesped.hex), .02);

  // piscina: todo a una cota (la mediana del terreno en el agua: Mundo allana el solárium)
  const PI = C.piscina, agua = PI.agua;
  let cotaPiscina = 0;
  {
    const ys = []; const xs = agua.map(p => p[0]), zs = agua.map(p => p[1]);
    for (let x = Math.min(...xs); x <= Math.max(...xs); x += 1) for (let z = Math.min(...zs); z <= Math.max(...zs); z += 1) if (dentroDe(agua, x, z)) { const y = suelo ? suelo(x, z) : 0; if (Number.isFinite(y)) ys.push(y); }
    // piscina.cota (si alguien la pone) es sobre el mar y la usa Mundo para allanar; aquí basta con su suelo ya allanado
    ys.sort((a, b) => a - b); cotaPiscina = ys.length ? ys[ys.length >> 1] : 0;
    const SO = lista(CO.solarium.hex), cp = cotaPiscina;
    rellenar(PI.solarium, 'losa', .07, .08, ligera ? 1.2 : .55, () => ({ c: varia(de(SO), .05), junta: .025, suelta: true }), .05, { quitar: [agua], cota: cp });
    rellenar(agua, 'agua', PI.nivel.lamina, .04, ligera ? 1.5 : .8, () => hex(CO.agua.hex), .12, { cota: cp });
    for (let i = 0; i < agua.length; i++) {
      const [a, b] = [agua[i], agua[(i + 1) % agua.length]], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
      const [u, v] = aLocal((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), ry = GIRO + Math.atan2(-dz, dx);
      pon('losa', [u, cp + .08, v], [L + .3, .07, .4], .1, { c: hex('#e2e0d8'), r: [0, ry, 0] });
      pon('losa', [u, cp + (PI.nivel.lamina + PI.nivel.fondo) / 2, v], [L, -PI.nivel.fondo + PI.nivel.lamina, .08], .1, { c: hex('#9fd0de'), r: [0, ry, 0] });
    }
    for (const [x, z] of PI.tumbonas) {
      const [u, v] = aLocal(x, z);
      pon('tela', [u, cp + .35, v], [.65, .06, 1.9], .92, { c: 0x2d5f9a, r: [0, GIRO, 0] });
      pon('hierro', [u, cp + .17, v], [.6, .3, 1.7], .92, { c: 0xcfd2d4, r: [0, GIRO, 0] });
    }
    // las sombrillas: el palo, a la cota de la piscina
    for (const [x, z] of PI.sombrillas) { const [u, v] = aLocal(x, z); base = cp; sombrilla(u, v, 2.6, false); base = 0; }
  }
  // setos
  for (const s of C.jardin.setos) {
    const [a, b] = [s.de, s.a], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / 1.2));
    for (let i = 0; i < n; i++) {
      const f = (i + .5) / n, [u, v] = aLocal(a[0] + dx * f, a[1] + dz * f);
      pon('seto', [u, s.alto / 2, v], [L / n + .05, s.alto * (.92 + r() * .1), s.ancho * (.9 + r() * .2)], .4 + r() * .1, { c: varia(hex(CO.seto.hex), .1), r: [0, GIRO + Math.atan2(-dz, dx), 0], suelo: true });
    }
  }
  // muro de la linde con su barandilla, y el portón de la calle
  {
    const M = C.muros.linde, P = C.muros.porton, MP = lista(CO.muroPiedra.hex), SG = { suelo: true };
    const [a, b] = [M.de, M.a], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ry = GIRO + Math.atan2(-dz, dx);
    const en = s => aLocal(a[0] + dx * s / L, a[1] + dz * s / L);
    for (let y = 0, fila = 0; y < M.alto - .01; y += .22, fila++) {
      for (let s = fila % 2 ? .2 : 0; s < L - .02;) {
        const w = .35 + r() * .4, se = Math.min(L, s + w), [u, v] = en((s + se) / 2);
        pon('piedra', [u, y + .11, v], [se - s - .02, .2, M.grueso], .1 + y * .05, { ...SG, c: varia(de(MP), .06), r: [0, ry, 0] });
        s = se;
      }
    }
    const nTr = Math.ceil(L / 2);
    for (let i = 0; i < nTr; i++) {
      const s0 = L * i / nTr, s1 = L * (i + 1) / nTr, [u, v] = en((s0 + s1) / 2);
      pon('cornisa', [u, M.alto + .04, v], [s1 - s0, .08, M.grueso + .08], .2, { ...SG, c: hex('#cfc9bc'), r: [0, ry, 0] });
      if (M.barandilla) pon('hierro', [u, M.alto + M.barandilla, v], [s1 - s0, .04, .04], .25, { ...SG, c: 0x2f3a33, r: [0, ry, 0] });
    }
    if (M.barandilla) {
      const nb = Math.floor(L / (ligera ? .6 : .2));
      for (let i = 0; i <= nb; i++) { const [u, v] = en(L * i / nb); pon('hierro', [u, M.alto + M.barandilla / 2 + .04, v], [.02, M.barandilla, .02], .25, { ...SG, c: 0x2f3a33, r: [0, ry, 0] }); }
    }
    // el portón: dos pilares de sillería, dos hojas de madera y su tejadillo de teja
    const [px, pz] = P.xz, [ex, ez] = P.dir, ryP = GIRO + Math.atan2(-ez, ex), sobre = s => aLocal(px + ex * s, pz + ez * s);
    for (const sg of [-1, 1]) {
      const [u, v] = sobre(sg * (P.ancho / 2 + P.pilar / 2));
      for (let y = 0; y < P.altoPilar - .01; y += .3) pon('sillar', [u, y + .15, v], [P.pilar, .29, P.pilar], .2 + y * .03, { ...SG, c: varia(de(SIL), .05), r: [0, ryP, 0] });
      const [uh, vh] = sobre(sg * P.ancho / 4);
      pon('puerta', [uh, P.alto / 2 + .05, vh], [P.ancho / 2 - .02, P.alto, .06], .3, { ...SG, c: hex('#8a5a2c'), r: [0, ryP, 0] });
    }
    // dos aguas: cada faldón a un lado (perpendicular a la dirección del muro, (−ez, ex) en la huella), cayendo hacia fuera
    for (const sg of [-1, 1]) {
      const [u, v] = aLocal(px - ez * sg * .25, pz + ex * sg * .25);
      pon('teja', [u, P.altoPilar + .2, v], [P.tejadillo, .07, .6], .55, { ...SG, c: hex(CO.teja.hex[0]), r: [sg * .45, ryP, 0] });
    }
  }
  // árboles (los pinta casa.js con instancias; aquí, sitio y tamaño en el marco L)
  for (const a of C.jardin.arboles) { const [u, v] = aLocal(a.x, a.z); arboles.push({ p: [u, sueloL(u, v), v], alto: a.alto, copa: a.copa, tipo: a.tipo, c: hex(a.color), t: .55 + r() * .3 }); }

  return { piezas, luces, lineas, arboles, cotaPiscina, tejado: tejado({ muestras: muestrasTeja, cotas: COTA }) };
}

/* ---------- los tejados: teja curva (canal y cobija) y chapa, una malla propia ----------
   Triángulos sueltos en el marco L: pos (xyz), col (rgb 0–1, sRGB), t (cuándo) y c (centro de su hilada). */
export function tejado({ muestras = 4, cotas = {} } = {}) {
  const P = .24, OLA = .08, TEJA = lista(CO.teja.hex).map(h => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]);
  const CH = hex(CO.chapa.hex), CHAPA = [(CH >> 16) / 255, ((CH >> 8) & 255) / 255, (CH & 255) / 255];
  const pos = [], col = [], tt = [], cc = [];
  const tri = (a, b, c, ca, cb, cc_, t, cen) => { pos.push(...a, ...b, ...c); col.push(...ca, ...cb, ...cc_); for (let i = 0; i < 3; i++) { tt.push(t); cc.push(...cen); } };
  const quad = (a, b, c, d, ca, cb, cc_, cd, t, cen) => { tri(a, b, c, ca, cb, cc_, t, cen); tri(a, c, d, ca, cc_, cd, t, cen); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const lerp = (a, b, k) => add(a, mul(sub(b, a), k)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
  const osc = x => x.map(v => v * .62);
  const mueve = (p, o) => [p[0] + o.du, p[1] + o.dy, p[2] + o.dv];
  /** faldón entre el alero A→B y la cumbrera C→D (C sobre A, D sobre B). liso: chapa sin onda */
  function faldon(Aa, Bb, Cc, Dd, o) {
    const { t0 = .64, t1 = .88, liso = false } = o;
    let [A2, B2, C2, D2] = [Aa, Bb, Cc, Dd].map(p => mueve(p, o));
    let n = norm(cross(sub(B2, A2), sub(C2, A2)));
    if (n[1] < 0) { [A2, B2, C2, D2] = [B2, A2, D2, C2]; n = norm(cross(sub(B2, A2), sub(C2, A2))); }
    const eje = norm(sub(B2, A2));
    const largoPend = Math.hypot(...sub(lerp(C2, D2, .5), lerp(A2, B2, .5)));
    const filas = Math.max(1, Math.ceil(largoPend / (liso ? 3 : .36)));
    for (let k = 0; k < filas; k++) {
      const s0 = k / filas, s1 = (k + 1) / filas;
      const L0 = lerp(A2, C2, s0), R0 = lerp(B2, D2, s0), L1 = lerp(A2, C2, s1), R1 = lerp(B2, D2, s1);
      const t = t0 + (t1 - t0) * s0, cen = mul(add(add(L0, R0), add(L1, R1)), .25);
      const a0 = Math.min(dot(L0, eje), dot(L1, eje)), a1 = Math.max(dot(R0, eje), dot(R1, eje));
      const paso = liso ? Math.max(.5, a1 - a0) : P / muestras;
      const i0 = Math.floor(a0 / paso), i1 = Math.ceil(a1 / paso);
      const punto = (fila, a, lev) => {
        const Lp = fila ? L1 : L0, Rp = fila ? R1 : R0, la = dot(Lp, eje), ra = dot(Rp, eje);
        const aa = Math.min(ra, Math.max(la, a)), f = ra - la > 1e-6 ? (aa - la) / (ra - la) : 0;
        const ola = liso ? 0 : OLA * (.5 - .5 * Math.cos(2 * Math.PI * aa / P));
        return add(lerp(Lp, Rp, f), mul(n, ola + lev));
      };
      const colorEn = a => {
        if (liso) return CHAPA;
        const i = Math.floor(a / P), h = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
        const c = TEJA[Math.floor(h * TEJA.length)], kk = .86 + .24 * (.5 - .5 * Math.cos(2 * Math.PI * a / P));
        return c.map(v => Math.min(1, v * kk));
      };
      for (let i = i0; i < i1; i++) {
        const aa = i * paso, ab = (i + 1) * paso, lab = liso ? 0 : .03;
        const p00 = punto(0, aa, lab), p01 = punto(0, ab, lab), p11 = punto(1, ab, 0), p10 = punto(1, aa, 0);
        if (Math.hypot(...sub(p00, p01)) < 1e-4 && Math.hypot(...sub(p10, p11)) < 1e-4) continue;
        const ca = colorEn(aa), cb = colorEn(ab);
        quad(p00, p01, p11, p10, ca, cb, cb, ca, t, cen);
        if (k === 0) {   // la boca de las tejas en el alero
          const q0 = add(p00, mul(n, -.07)), q1 = add(p01, mul(n, -.07));
          quad(q0, q1, p01, p00, osc(ca), osc(cb), cb, ca, t, cen);
        }
      }
    }
  }
  function caballete(P0, P1, R, t, o) {
    const a = mueve(P0, o), b = mueve(P1, o);
    const e = norm(sub(b, a)), s = norm(cross(e, [0, 1, 0])), up = norm(cross(s, e));
    const L = Math.hypot(...sub(b, a)), n = 5, paso = .33;
    for (let x = 0; x < L - .01; x += paso) {
      const xb = Math.min(L, x + paso), c = TEJA[Math.floor(Math.abs(Math.sin(x * 9.1 + a[0]) * 999) % TEJA.length)].map(v => v * .92);
      for (let i = 0; i < n; i++) {
        const a1 = Math.PI * i / n, a2 = Math.PI * (i + 1) / n;
        const o1 = add(mul(s, Math.cos(a1) * R), mul(up, Math.sin(a1) * R)), o2 = add(mul(s, Math.cos(a2) * R), mul(up, Math.sin(a2) * R));
        const pa = add(a, mul(e, x)), pb = add(a, mul(e, xb));
        quad(add(pa, o1), add(pa, o2), add(pb, o2), add(pb, o1), c, c, c, c, t, pa);
      }
    }
  }
  /** canto del faldón en el hastial: tira vertical bajo el borde, de las dos caras */
  function remate(P0, P1, o, t = .9) {
    const a = mueve([P0[0], P0[1] + OLA, P0[2]], o), b = mueve([P1[0], P1[1] + OLA, P1[2]], o), c = osc(TEJA[0]);
    const a2 = [a[0], a[1] - .16, a[2]], b2 = [b[0], b[1] - .16, b[2]];
    quad(a, b, b2, a2, c, c, c, c, t, a); quad(b, a, a2, b2, c, c, c, c, t, a);
  }

  const { u0, u1, v0, v1 } = CAJ;
  const yE = TECHO0 - PEND * VA, yC = techo(VC);
  for (const nom of ['oeste', 'este']) {
    const o = { du: C.bloques[nom].du, dv: C.bloques[nom].dv, dy: cotas[nom] ?? 0 };
    faldon([u0 - VH, yE, v1 + VA], [u1 + VH, yE, v1 + VA], [u0 - VH, yC, VC], [u1 + VH, yC, VC], o);
    faldon([u1 + VH, yE, v0 - VA], [u0 - VH, yE, v0 - VA], [u1 + VH, yC, VC], [u0 - VH, yC, VC], o);
    caballete([u0 - VH, yC + OLA * .7, VC], [u1 + VH, yC + OLA * .7, VC], .11, .9, o);
    for (const uu of [u0 - VH, u1 + VH]) { remate([uu, yE, v1 + VA], [uu, yC, VC], o); remate([uu, yE, v0 - VA], [uu, yC, VC], o); }
    // alas: a tres aguas, la cumbrera arranca en el hastial
    const VAa = .4, oa = { ...o, t0: .5, t1: .62 };
    for (const ala of [PL.alaEste, PL.alaOeste]) {
      const sg = ala === PL.alaEste ? 1 : -1, uIn = sg > 0 ? ala.u0 : ala.u1, uOut = (sg > 0 ? ala.u1 : ala.u0) + sg * VAa;
      const vc = (ala.v0 + ala.v1) / 2, ya = TECHO_ALA0 - PEND_ALA * VAa, yc = TECHO_ALA0 + PEND_ALA * ALA_SEMI;
      const uApex = uOut - sg * (yc - ya) / PEND_ALA;
      const S1 = [uIn, ya, ala.v1 + VAa], S2 = [uOut, ya, ala.v1 + VAa], N1 = [uIn, ya, ala.v0 - VAa], N2 = [uOut, ya, ala.v0 - VAa];
      const RI = [uIn, yc, vc], RA = [uApex, yc, vc];
      faldon(S1, S2, RI, RA, oa); faldon(N2, N1, RA, RI, oa); faldon(S2, N2, RA, RA, oa);
      caballete([uIn, yc + OLA * .7, vc], [uApex, yc + OLA * .7, vc], .1, .62, o);
      caballete([uApex, yc + OLA * .7, vc], [S2[0], ya + OLA, S2[2]], .09, .62, o);
      caballete([uApex, yc + OLA * .7, vc], [N2[0], ya + OLA, N2[2]], .09, .62, o);
    }
    // buhardillas: tejadillo a tres aguas que entra en el faldón
    const BU = C.fachadaSur.buhardilla, ob = { ...o, t0: .78, t1: .84 };
    for (const b of C.fachadaSur.buhardillas) {
      const vb = .25, ye = BU.alero + .05, yc2 = BU.cumbre, uc = (b.u0 + b.u1) / 2, semi = (b.u1 - b.u0) / 2 + vb, pd = (yc2 - ye) / semi;
      const vF = BU.frente + vb, vApex = vF - (yc2 - ye) / pd, vAtras = v1 - (yc2 - TECHO0) / PEND - .1;
      const a1 = [b.u0 - vb, ye, vF], a2 = [b.u1 + vb, ye, vF], at1 = [b.u0 - vb, ye, vAtras], at2 = [b.u1 + vb, ye, vAtras];
      faldon(a1, a2, [uc, yc2, vApex], [uc, yc2, vApex], ob);
      faldon(at1, a1, [uc, yc2, vAtras], [uc, yc2, vApex], ob);
      faldon(a2, at2, [uc, yc2, vApex], [uc, yc2, vAtras], ob);
      caballete([uc, yc2 + OLA * .6, vApex], [uc, yc2 + OLA * .6, vAtras], .09, .85, o);
      caballete([uc, yc2 + OLA * .6, vApex], [a1[0], ye + OLA, a1[2]], .08, .85, o);
      caballete([uc, yc2 + OLA * .6, vApex], [a2[0], ye + OLA, a2[2]], .08, .85, o);
    }
  }
  // la recepción: chapa a cuatro aguas, una por brazo de la L
  {
    const R = C.recepcion, B = C.bloques[R.bloque], o = { du: B.du, dv: B.dv, dy: cotas[R.bloque] ?? 0, liso: true, t0: .5, t1: .55 };
    for (const cu of R.cubiertas) {
      const vu = R.vuelo, ya = R.alto + .18, a = [cu.u0 - vu, cu.v0 - vu], b = [cu.u1 + vu, cu.v1 + vu];
      const ancho = b[0] - a[0], fondo = b[1] - a[1], semi = Math.min(ancho, fondo) / 2, yc = ya + R.pendiente * semi;
      const c00 = [a[0], ya, a[1]], c10 = [b[0], ya, a[1]], c11 = [b[0], ya, b[1]], c01 = [a[0], ya, b[1]];
      if (ancho >= fondo) {
        const P1 = [a[0] + semi, yc, (a[1] + b[1]) / 2], P2 = [b[0] - semi, yc, (a[1] + b[1]) / 2];
        faldon(c01, c11, P1, P2, o); faldon(c10, c00, P2, P1, o); faldon(c00, c01, P1, P1, o); faldon(c11, c10, P2, P2, o);
      } else {
        const P1 = [(a[0] + b[0]) / 2, yc, a[1] + semi], P2 = [(a[0] + b[0]) / 2, yc, b[1] - semi];
        faldon(c00, c01, P1, P2, o); faldon(c11, c10, P2, P1, o); faldon(c10, c00, P1, P1, o); faldon(c01, c11, P2, P2, o);
      }
    }
  }
  return { pos: new Float32Array(pos), col: new Float32Array(col), t: new Float32Array(tt), c: new Float32Array(cc) };
}

/* ---------- la fachada sur de un bloque en 2D (plan B): mismas piezas, alzado ----------
   Devuelve el marcado SVG; cada pieza va en un grupo por su `t` (24 tandas), para que se construya con el scroll. */
export function fachadaSVG(m) {
  const S = 50, X0 = PL.alaOeste.u0 - .6, X1 = PL.alaEste.u1 + .6, Y0 = -.2, Y1 = techo(VC) + 1.9;
  const px = x => ((x - X0) * S).toFixed(1), py = y => ((Y1 - y) * S).toFixed(1), an = (a, b) => ((b - a) * S).toFixed(1);
  const hexc = c => '#' + (c ?? 0x888888).toString(16).padStart(6, '0');
  const COL = { vidrio: '#2a3138', vidrioLuz: '#2a3138', llaga: '#5e6264' };
  const cubos = Array.from({ length: 24 }, () => []);
  const pinta = (f, fill, t) => { cubos[Math.min(23, Math.floor(t * 24))].push(`<rect x="${px(f[0])}" y="${py(f[3])}" width="${an(f[0], f[2])}" height="${an(f[1], f[3])}" fill="${fill}"/>`); };
  const { u0, u1 } = CAJ, yE = TECHO0 - PEND * VA, yC = techo(VC);
  const AE = PL.alaEste, AO = PL.alaOeste, yAla = TECHO_ALA0 - PEND_ALA * .4, yAlaC = TECHO_ALA0 + PEND_ALA * ALA_SEMI;
  const apexE = AE.u1 + .4 - (yAlaC - yAla) / PEND_ALA, apexO = AO.u0 - .4 + (yAlaC - yAla) / PEND_ALA;
  cubos[15].push(`<path d="M${px(AO.u0 - .4)} ${py(yAla)} L${px(AO.u1)} ${py(yAla)} L${px(AO.u1)} ${py(yAlaC)} L${px(apexO)} ${py(yAlaC)} Z M${px(AE.u0)} ${py(yAla)} L${px(AE.u1 + .4)} ${py(yAla)} L${px(apexE)} ${py(yAlaC)} L${px(AE.u0)} ${py(yAlaC)} Z" fill="#c26a3e"/>`);
  for (const p of m.piezas) if (p.f2 && p.cara === 'S') pinta(p.f2, COL[p.k] || hexc(p.c), p.t);
  cubos[17].push(`<path d="M${px(u0 - VH)} ${py(yE)} L${px(u1 + VH)} ${py(yE)} L${px(u1 + VH)} ${py(yC)} L${px(u0 - VH)} ${py(yC)} Z" fill="#c8693c"/>`);
  for (const b of C.fachadaSur.buhardillas) {
    const BU = C.fachadaSur.buhardilla, y0 = techo(BU.frente), [mg, w0, w1] = BU.ventana;
    cubos[19].push(`<rect x="${px(b.u0)}" y="${py(BU.alero)}" width="${an(b.u0, b.u1)}" height="${an(y0, BU.alero)}" fill="#c46848"/><rect x="${px(b.u0 + mg)}" y="${py(w1)}" width="${an(b.u0 + mg, b.u1 - mg)}" height="${an(w0, w1)}" fill="#2a3138"/><path d="M${px(b.u0 - .25)} ${py(BU.alero)} L${px(b.u1 + .25)} ${py(BU.alero)} L${px((b.u0 + b.u1) / 2)} ${py(BU.cumbre)} Z" fill="#b95f37"/>`);
  }
  for (const ch of C.chimeneas) cubos[21].push(`<rect x="${px(ch.u - ch.lado / 2)}" y="${py(ch.tope + .4)}" width="${an(0, ch.lado)}" height="${an(yC - .3, ch.tope + .4)}" fill="#8f979c"/>`);
  const fondo = `<rect x="${px(u0)}" y="${py(ALERO)}" width="${an(u0, u1)}" height="${an(0, ALERO)}" fill="#2a241f" class="fachada-fondo"/>`;
  const grupos = cubos.map((g, i) => `<g class="fachada-tanda" data-t="${(i / 24).toFixed(3)}">${g.join('')}</g>`).join('');
  const linea = `<g class="fachada-trazo" fill="none" stroke="currentColor" stroke-width="2">
    <path pathLength="1" d="M${px(u0)} ${py(0)} V${py(ALERO)} H${px(u1)} V${py(0)} Z M${px(u0 - VH)} ${py(yE)} H${px(u1 + VH)} M${px(u0 - VH)} ${py(yC)} H${px(u1 + VH)} M${px(AO.u0)} ${py(0)} V${py(ALERO_ALA)} H${px(AO.u1)} M${px(AE.u1)} ${py(0)} V${py(ALERO_ALA)} H${px(AE.u0)}"/>
  </g>`;
  return `<svg class="fachada-svg" viewBox="0 0 ${((X1 - X0) * S).toFixed(0)} ${((Y1 - Y0) * S).toFixed(0)}" role="img" aria-label="Alzado de la fachada sur de uno de los dos bloques gemelos de La Mazuga, con sus miradores, buhardillas y huecos">${linea}${fondo}${grupos}</svg>`;
}
