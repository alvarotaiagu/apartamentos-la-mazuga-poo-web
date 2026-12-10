/* ------------------------------------------------------------------
   «La casa por dentro»: un bloque de La Mazuga en 3D, cortado como una
   casa de muñecas, con sus tres plantas que se separan al bajar por la
   página. Dos apartamentos por planta y la escalera común en medio.
   ESQUEMA ORIENTATIVO, sin plano: el reparto, las medidas y dónde va
   cada mueble salen de data/casa-abierta.json («inventado»: true).
   Cuando llegue el croquis de la dueña, solo cambia ese fichero.

   - Sin WebGL, con ?sin-3d o con ahorro de datos: no se enseña (queda la
     galería de siempre). Sin JS, tampoco (la figura va con `hidden`).
   - Three.js (el mismo fichero que usa el mundo) se importa solo cuando
     la figura se acerca a la pantalla. Se pinta solo cuando algo cambia.
   - Con movimiento reducido: las plantas ya separadas y sin animaciones.
   - Los muros de fuera que miran a la cámara bajan a la altura del corte.
   - Tocar un apartamento (o su rótulo) lo resalta, dice qué tiene y pone su
     pestaña en la galería (MAZUGA.verApartamento); tocar una de sus estancias
     abre sus fotos (MAZUGA.abrirFoto, de main.js). Arrastrar a los lados gira.
   - Ningún bloque se distingue (decisión 2): es «un bloque», sin rótulo.
   ------------------------------------------------------------------ */
const figura = document.getElementById('dentro');
if (figura) iniciar();

function hayWebGL() {
  try {
    const c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    gl && gl.getExtension && gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch (e) { return false; }
}

function iniciar() {
  const q = new URLSearchParams(location.search);
  const ahorro = navigator.connection && navigator.connection.saveData;
  if (q.has('sin-3d') || ahorro || !hayWebGL()) return;
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  figura.hidden = false;                 // el hueco ya tiene su aspect-ratio en CSS
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return;
    io.disconnect();
    const plazo = setTimeout(() => { if (!figura.classList.contains('con-3d')) figura.hidden = true; }, 20000);
    montar(reducido).catch(err => {
      console.error('La casa por dentro no ha podido montarse; queda la galería.', err);
      figura.hidden = true;
      figura.querySelector('.dentro-canvas')?.remove();
    }).finally(() => clearTimeout(plazo));
  }, { rootMargin: '500px 0px' });
  io.observe(figura);
}

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NIVELES = ['baja', 'primera', 'segunda'];

async function montar(reducido) {
  const [THREE, D] = await Promise.all([
    import('./mundo/vendor/three.module.min.js'),
    fetch('data/casa-abierta.json?v=1').then(r => { if (!r.ok) throw new Error('casa-abierta.json ' + r.status); return r.json(); }),
  ]);
  const caja3 = figura.querySelector('[data-dentro]');
  const capaRotulos = figura.querySelector('.dentro-rotulos');
  const M = D.medidas, L = M.largo, F = M.fondo, T = M.muro, TB = M.tabique, ALTO = M.altoPlanta, CORTE = M.corte, BC = M.bajoCubierta;
  const COL = D.colores;
  // interior (x de oeste a este, z de sur a norte) → Three (X centrado, Z hacia el sur = hacia la cámara)
  const X = x => x - L / 2, Z = z => F / 2 - z;
  const techo = z => BC.rodilla + BC.pendiente * Math.min(z, F - z);       // altura del techo inclinado de la segunda

  // ---------- render ----------
  const movil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const lienzo = document.createElement('canvas');
  lienzo.className = 'dentro-canvas';
  lienzo.setAttribute('aria-hidden', 'true');
  lienzo.addEventListener('webglcontextlost', ev => { ev.preventDefault(); figura.hidden = true; });
  caja3.prepend(lienzo);
  const Renderer = globalThis.__MAZUGA_RENDERER__ || THREE.WebGLRenderer;    // la prueba en Node pone uno falso
  const renderer = new Renderer({ canvas: lienzo, antialias: !movil, alpha: true });
  renderer.setPixelRatio(Math.min(movil ? 1.25 : 1.5, devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = !movil;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(30, 1.6, .5, 300);

  escena.add(new THREE.HemisphereLight('#fff5e8', '#6d5a4c', 2.4));
  const sol = new THREE.DirectionalLight('#ffe6c4', 2.0), LUZ = new THREE.Vector3(-9, 16, 12);
  sol.castShadow = !movil;
  Object.assign(sol.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.mapSize.setScalar(1536);
  sol.shadow.bias = -.0006; sol.shadow.normalBias = .02;
  escena.add(sol, sol.target);
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: .15 }));
    s.rotation.x = -Math.PI / 2; s.position.y = -M.forjado - .002; s.receiveShadow = true; escena.add(s); }

  // ---------- materiales ----------
  const mats = new Map();
  const mat = (color, o = {}) => {
    const k = color + JSON.stringify(o);
    if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness: .85, ...o }));
    return mats.get(k);
  };
  const MAT = {
    fuera: mat(COL.fuera, { roughness: .95 }), zocalo: mat(COL.zocalo, { roughness: .95 }), yeso: mat(COL.yeso, { roughness: .95 }),
    forjado: mat(COL.forjado, { roughness: 1 }), techo: mat(COL.techo, { roughness: .9, side: THREE.DoubleSide }), mirador: mat(COL.mirador, { roughness: .6 }),
    vidrio: new THREE.MeshStandardMaterial({ color: '#cfe2ea', roughness: .15, metalness: .1, transparent: true, opacity: .3, depthWrite: false }),
    hierro: mat('#2a2a2a', { roughness: .6, metalness: .4 }), peldano: mat('#8a6a4c'), oscuro: mat('#33373b', { roughness: .4 }),
  };

  // ---------- utilidades ----------
  const caja = (padre, m, x0, x1, y0, y1, z0, z1) => {
    const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
    if (w < 1e-3 || h < 1e-3 || d < 1e-3) return null;
    const g = new THREE.BoxGeometry(w, h, d); g.translate(X((x0 + x1) / 2), (y0 + y1) / 2, Z((z0 + z1) / 2));
    const malla = new THREE.Mesh(g, m); malla.castShadow = malla.receiveShadow = true; padre.add(malla); return malla;
  };
  /** mueble: caja por su centro (x, z del interior), ancho a lo largo de x y fondo a lo largo de z */
  const mueble = (padre, color, cx, cz, ancho, fondo, y0, alto) => caja(padre, mat(color), cx - ancho / 2, cx + ancho / 2, y0, y0 + alto, cz - fondo / 2, cz + fondo / 2);
  /** muro de fuera: crece en y con su escala (para bajarlo al corte sin rehacerlo) */
  const murosFuera = [];
  function muroFuera(padre, m, a, b, grueso, alto, n, forma = null) {
    let g;
    if (forma) {   // hastial de la segunda: perfil del techo a lo largo de z (forma en [z, y])
      const s = new THREE.Shape(); forma.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
      g = new THREE.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false });
      g.rotateY(Math.PI / 2);                     // forma (z del interior, y) → (−Z de Three, y); la profundidad hacia +X
      g.translate(X(a[0]) - (n[0] < 0 ? grueso : 0), 0, F / 2);
    } else {
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1]), alongX = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]);
      g = new THREE.BoxGeometry(alongX ? largo + (n[1] ? 2 * grueso : 0) : grueso, 1, alongX ? grueso : largo);
      g.translate(X((a[0] + b[0]) / 2) + n[0] * grueso / 2, .5, Z((a[1] + b[1]) / 2) - n[1] * grueso / 2);
    }
    const malla = new THREE.Mesh(g, m); malla.castShadow = malla.receiveShadow = true;
    if (!forma) malla.scale.y = alto;
    padre.add(malla);
    const w = { malla, n: new THREE.Vector3(n[0], 0, -n[1]), alto: forma ? 1 : alto, actual: forma ? 1 : alto, forma: !!forma, techoMax: forma ? BC.cumbrera : alto };
    murosFuera.push(w); return w;
  }
  /** tramos de [a0, a1] que no tapan los intervalos dados */
  const resta = (a0, a1, quitar) => {
    let t = [[a0, a1]];
    for (const [q0, q1] of quitar) t = t.flatMap(([p0, p1]) => (q1 <= p0 || q0 >= p1 ? [[p0, p1]] : [[p0, Math.max(p0, q0)], [Math.min(p1, q1), p1]].filter(([u, v]) => v - u > .02)));
    return t;
  };

  // ---------- las tres plantas ----------
  const plantas = {};
  const estancias = [];          // { e, apto, nivel, mat, boton, ancla }
  for (const [k, nivel] of NIVELES.entries()) {
    const g = new THREE.Group(); g.userData.planta = nivel; g.userData.k = k; escena.add(g); plantas[nivel] = g;
    const conAlas = nivel !== 'segunda', alto = conAlas ? ALTO : 0, mFuera = nivel === 'baja' ? MAT.zocalo : MAT.fuera;
    // forjado (con las alas y el paño norte)
    caja(g, MAT.forjado, -T, L + T, -M.forjado, 0, -T, F + T);
    if (conAlas) for (const a of M.alas) caja(g, MAT.forjado, a.x0 - (a.x0 < 0 ? T : 0), a.x1 + (a.x1 > L ? T : 0), -M.forjado, 0, a.z0 - T, a.z1 + T);
    caja(g, MAT.forjado, M.panelNorte.x0, M.panelNorte.x1, -M.forjado, 0, F, F + M.panelNorte.vuelo);
    // muros de fuera
    const ext = { x0: [], xL: [], z0: [], zF: [] };            // lo que tapan los muros de fuera en las caras de la caja
    if (conAlas) {
      const [aO, aE] = M.alas;
      muroFuera(g, mFuera, [0, 0], [L, 0], T, alto, [0, -1]); ext.z0.push([0, L]);
      muroFuera(g, MAT.fuera, [0, F], [L, F], T, alto, [0, 1]); ext.zF.push([0, L]);
      for (const [x, a, sg, clave] of [[0, aO, -1, 'x0'], [L, aE, 1, 'xL']]) {
        for (const [z0, z1] of [[0, a.z0], [a.z1, F]]) { muroFuera(g, mFuera, [x, z0], [x, z1], T, alto, [sg, 0]); ext[clave].push([z0, z1]); }
        const xf = sg < 0 ? a.x0 : a.x1;
        muroFuera(g, mFuera, [xf, a.z0], [xf, a.z1], T, alto, [sg, 0]);
        muroFuera(g, mFuera, [Math.min(x, xf), a.z0], [Math.max(x, xf), a.z0], T, alto, [0, -1]);
        muroFuera(g, mFuera, [Math.min(x, xf), a.z1], [Math.max(x, xf), a.z1], T, alto, [0, 1]);
      }
    } else {
      // bajo cubierta: muretes de rodilla al sur y al norte (donde el techo baja de 1,1 m) y los dos hastiales enteros
      const zr = (1.08 - BC.rodilla) / BC.pendiente;
      // lo que queda detrás de los muretes, bajo los aleros: suelo de tabla sin pisar
      caja(g, mat('#d6c7b2'), 0, L, 0, .02, 0, zr); caja(g, mat('#d6c7b2'), 0, L, 0, .02, F - zr, F);
      muroFuera(g, MAT.yeso, [0, zr], [L, zr], TB, 1.08, [0, -1]);
      muroFuera(g, MAT.yeso, [0, F - zr], [L, F - zr], TB, 1.08, [0, 1]);
      const perfil = [[0, 0], [F, 0], [F, techo(F)], [F / 2, BC.cumbrera], [0, techo(0)]];
      muroFuera(g, MAT.fuera, [0, 0], [0, F], T, 1, [-1, 0], perfil);
      muroFuera(g, MAT.fuera, [L, 0], [L, F], T, 1, [1, 0], perfil);
      ext.z0.push([0, L]); ext.zF.push([0, L]); ext.x0.push([0, F]); ext.xL.push([0, F]);
      // el techo inclinado: solo sus cabios del sur (desde la cámara, el plano del norte se ve de canto y tapa)
      const ang = Math.atan(BC.pendiente), largo = Math.hypot(F / 2, BC.cumbrera - BC.rodilla);
      for (let x = .6; x < L; x += 1.4) {
        const c = new THREE.Mesh(new THREE.BoxGeometry(.09, .14, largo), MAT.techo);
        c.rotation.x = ang; c.position.set(X(x), (BC.cumbrera + BC.rodilla) / 2 - .05, Z(F / 4)); c.castShadow = true; g.add(c);
      }
      // las buhardillas: el suelo sigue hasta su ventana, con sus costados
      for (const b of M.buhardillas) {
        caja(g, MAT.forjado, b.x0, b.x1, -M.forjado, 0, b.z0, zr);
        caja(g, MAT.yeso, b.x0 - TB, b.x0, 0, CORTE, b.z0, zr); caja(g, MAT.yeso, b.x1, b.x1 + TB, 0, CORTE, b.z0, zr);
        caja(g, MAT.fuera, b.x0 - TB, b.x1 + TB, 0, .9, b.z0 - .15, b.z0);
        caja(g, MAT.vidrio, b.x0 + .2, b.x1 - .2, .9, 1.65, b.z0 - .1, b.z0 - .05);
      }
    }
    // miradores (primera) y balcones
    if (nivel === 'primera') {
      for (const m of M.miradores) {
        caja(g, MAT.forjado, m.x0, m.x1, -M.forjado, 0, -m.vuelo, -T);
        for (const [x0, x1, z0, z1] of [[m.x0, m.x1, -m.vuelo, -m.vuelo + .08], [m.x0, m.x0 + .08, -m.vuelo, -T], [m.x1 - .08, m.x1, -m.vuelo, -T]]) {
          caja(g, MAT.mirador, x0, x1, 0, .5, z0, z1);
          caja(g, MAT.vidrio, x0, x1, .5, CORTE + .25, z0 + .02, z1 - .02);
        }
      }
      for (const b of M.balcones) {
        caja(g, MAT.forjado, b.x0 - .15, b.x1 + .15, -M.forjado, 0, -.3 - T, -T);
        for (let x = b.x0 - .15; x <= b.x1 + .16; x += .11) caja(g, MAT.hierro, x - .01, x + .01, 0, .95, -.3 - T, -.28 - T);
        caja(g, MAT.hierro, b.x0 - .15, b.x1 + .15, .93, .97, -.3 - T, -.27 - T);
      }
    }
    // la escalera común: el suelo y los peldaños que se ven bajo el corte
    for (const c of D.comunes) caja(g, mat('#b9ab95'), c.rect[0], c.rect[2], 0, .03, c.rect[1], c.rect[3]);
    {
      const [ex0, ez0, ex1, ez1] = D.comunes.find(c => c.id === 'escalera').rect, mitad = (ex0 + ex1) / 2;
      if (k < 2) for (let i = 0; i < 6; i++) caja(g, MAT.peldano, ex0 + .1, mitad - .05, .03 + i * .18, .03 + (i + 1) * .18, ez1 - .3 - i * .28 - .28, ez1 - .3 - i * .28);
      caja(g, MAT.yeso, mitad - .05, mitad + .05, 0, CORTE, ez0 + .9, ez1 - .2);
      if (k === 0) caja(g, mat('#5c3a22'), M.panelNorte.puerta[0], M.panelNorte.puerta[1], 0, 2.1, F + .05, F + .2);
    }

    // las estancias: suelo propio (para resaltarlo), tabiques al corte y los muebles
    const tabiques = new Map();
    const tabique = (eje, en, a0, a1) => {
      // fuera lo que ya tapan los muros de fuera
      const quitar = eje === 'x' ? (Math.abs(en) < .01 ? ext.x0 : Math.abs(en - L) < .01 ? ext.xL : []) : (Math.abs(en) < .01 ? ext.z0 : Math.abs(en - F) < .01 ? ext.zF : []);
      for (const [p0, p1] of resta(a0, a1, quitar)) {
        const clave = `${eje}${en.toFixed(2)}:${p0.toFixed(2)}`; if (tabiques.has(clave)) continue; tabiques.set(clave, 1);
        if (eje === 'x') caja(g, MAT.yeso, en - TB / 2, en + TB / 2, 0, CORTE, p0, p1); else caja(g, MAT.yeso, p0, p1, 0, CORTE, en - TB / 2, en + TB / 2);
      }
    };
    for (const a of D.apartamentos.filter(a => a.planta === nivel)) {
      for (const e of a.estancias) {
        const [x0, z0, x1, z1] = e.rect;
        const m = new THREE.MeshStandardMaterial({ color: COL[e.suelo] || COL.madera, roughness: .8, emissive: new THREE.Color('#a75436'), emissiveIntensity: 0 });
        const suelo = caja(g, m, x0, x1, 0, .04, z0, z1);
        suelo.userData.estancia = e.id;
        if (e.mirador) { const mi = M.miradores.find(q => q.x0 < x1 && q.x1 > x0); if (mi) caja(g, m, mi.x0 + .08, mi.x1 - .08, 0, .04, -mi.vuelo + .08, -T).userData.estancia = e.id; }
        if (nivel === 'segunda') for (const b of M.buhardillas) if (b.x0 < x1 && b.x1 > x0) caja(g, m, b.x0, b.x1, 0, .04, b.z0, z0).userData.estancia = e.id;
        tabique('x', x0, z0, z1); tabique('x', x1, z0, z1); tabique('z', z0, x0, x1); tabique('z', z1, x0, x1);
        amueblar(g, e, nivel);
        const ancla = new THREE.Vector3(X((x0 + x1) / 2), .7, Z((z0 + z1) / 2));
        estancias.push({ e, apto: a.n, nivel, mat: m, ancla, brillo: 0 });
      }
    }
  }

  // ---------- muebles: cajas sencillas, con los colores de sus fotos ----------
  function amueblar(g, e, nivel) {
    const [x0, z0, x1, z1] = e.rect, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alto = nivel === 'segunda';
    const madera = '#6b4630';
    if (e.tipo === 'dormitorio') {
      const camas = e.camas || [1.35], lado = e.cabecero || 'n', LG = 1.95, hueco = .55;
      const total = camas.reduce((s, c) => s + c, 0) + hueco * (camas.length - 1);
      const aLoLargoDeX = lado === 'n' || lado === 's';
      let p = (aLoLargoDeX ? cx : cz) - total / 2;
      for (const c of camas) {
        const m = p + c / 2; p += c + hueco;
        const [bx, bz, bw, bd] = aLoLargoDeX ? [m, lado === 'n' ? z1 - .1 - LG / 2 : z0 + .1 + LG / 2, c, LG] : [lado === 'e' ? x1 - .1 - LG / 2 : x0 + .1 + LG / 2, m, LG, c];
        mueble(g, '#f2eee6', bx, bz, bw, bd, .04, .45);
        mueble(g, e.colcha || '#c9b48c', bx, bz + (aLoLargoDeX ? (lado === 'n' ? .2 : -.2) : 0), aLoLargoDeX ? bw + .04 : bw * .8, aLoLargoDeX ? bd * .8 : bd + .04, .49, .06);
        const [hx, hz, hw, hd] = aLoLargoDeX ? [m, lado === 'n' ? z1 - .07 : z0 + .07, c + .1, .06] : [lado === 'e' ? x1 - .07 : x0 + .07, m, .06, c + .1];
        mueble(g, madera, hx, hz, hw, hd, .04, alto ? .7 : 1.0);
      }
    } else if (e.tipo === 'salon') {
      const sofa = e.sofa || '#a8342c', sw = Math.min(2.1, w - .6);
      // el sofá de espaldas al norte, mirando al jardín; delante, la mesa baja; al otro lado, el comedor
      mueble(g, sofa, cx, z1 - .55, sw, .85, .04, .42); mueble(g, sofa, cx, z1 - .2, sw, .18, .04, .8);
      mueble(g, '#7b5a3e', cx, z1 - 1.45, Math.min(1.1, sw * .55), .55, .04, .4);
      if (d > 3.2) {
        mueble(g, madera, cx, z0 + 1.2, Math.min(1.5, w - 1.2), .85, .04, .74);
        for (const [sx, sz] of [[-.45, -.65], [.45, -.65], [-.45, .65], [.45, .65]]) mueble(g, madera, cx + sx, z0 + 1.2 + sz, .42, .42, .04, .45);
      }
    } else if (e.tipo === 'cocina') {
      const aLoLargoDeX = w >= d, lg = Math.min(aLoLargoDeX ? w : d, 3.2) - .2;
      if (aLoLargoDeX) { mueble(g, '#e9e4da', cx, z1 - .35, lg, .6, .04, .88); mueble(g, '#7c5a3a', cx, z1 - .35, lg, .6, .04, .82); mueble(g, '#dcdcdc', x0 + .4, z1 - .35, .6, .62, .04, 1.8); }
      else { mueble(g, '#e9e4da', x1 - .35, cz, .6, lg, .04, .88); mueble(g, '#7c5a3a', x1 - .35, cz, .6, lg, .04, .82); mueble(g, '#dcdcdc', x1 - .35, z0 + .4, .62, .6, .04, 1.8); }
    } else if (e.tipo === 'bano') {
      const aLoLargoDeX = w >= d;
      if (aLoLargoDeX) { mueble(g, '#f4f2ee', x0 + .85, z1 - .38, 1.6, .7, .04, .55); mueble(g, '#f4f2ee', x1 - .35, z0 + .35, .45, .4, .04, .82); mueble(g, '#f4f2ee', cx, z0 + .3, .38, .55, .04, .42); }
      else { mueble(g, '#f4f2ee', cx, z1 - .85, .7, 1.6, .04, .55); mueble(g, '#f4f2ee', x0 + .3, z0 + .45, .4, .45, .04, .82); mueble(g, '#f4f2ee', x1 - .32, z0 + .5, .38, .55, .04, .42); }
    }
  }

  // ---------- los rótulos: uno por apartamento; los de sus estancias, al elegirlo ----------
  const A = window.MAZUGA || {};
  const aptos = D.apartamentos.map(a => {
    const es = estancias.filter(s => s.apto === a.n);
    const c = es.reduce((v, s) => v.add(s.ancla), new THREE.Vector3()).multiplyScalar(1 / es.length);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'dentro-rotulo dentro-rotulo--apto';
    b.setAttribute('aria-pressed', 'false');
    const info = `${a.dormitorios} ${a.dormitorios === 1 ? 'dormitorio' : 'dormitorios'} · ${a.plazas} plazas`;
    b.dataset.corto = `Nº ${a.n}`; b.dataset.largo = `Nº ${a.n} · ${info}`;
    b.textContent = b.dataset.corto;
    b.setAttribute('aria-label', `Apartamento ${a.n}, planta ${a.planta}: ${info}; camas: ${a.camas}; ${a.banos} ${a.banos === 1 ? 'baño' : 'baños'}. ${a.fuera}.`);
    b.addEventListener('click', () => elegir(elegido === a.n ? null : a.n, true));
    capaRotulos.append(b);
    // elegido, el rótulo largo baja delante de la fachada (no tapa los de sus estancias)
    return { a, boton: b, ancla: c.clone().setY(2.5), delante: new THREE.Vector3(c.x, .3, Z(-1.6)), nivel: a.planta };
  });
  for (const s of estancias) {
    const e = s.e, fotos = !!e.foto;
    const b = document.createElement(fotos ? 'button' : 'span');
    b.className = 'dentro-rotulo dentro-rotulo--estancia';
    b.textContent = e.rotulo || e.nombre;
    if (fotos) { b.type = 'button'; b.setAttribute('aria-label', `${e.nombre} del apartamento ${s.apto}: ver sus fotos`); b.addEventListener('click', () => abrirFotos(s, b)); }
    else { b.setAttribute('aria-hidden', 'true'); b.style.opacity = '.75'; b.style.cursor = 'default'; }
    b.hidden = true;
    capaRotulos.append(b); s.boton = b;
  }
  let elegido = null, resaltada = null;
  function elegir(n, desdeRotulo = false) {
    elegido = n;
    for (const p of aptos) {
      const si = p.a.n === n;
      p.boton.setAttribute('aria-pressed', String(si));
      p.boton.textContent = si ? p.boton.dataset.largo : p.boton.dataset.corto;
      p.boton.classList.toggle('es-resaltada', si);
    }
    for (const s of estancias) s.boton.hidden = s.apto !== n;
    if (n != null && typeof A.verApartamento === 'function' && desdeRotulo) A.verApartamento(n);
    pedir();
  }
  // al revés: la pestaña de la galería elegida a mano resalta su apartamento («Fuera», el 0, ninguno)
  addEventListener('mazuga:piso', e => {
    const n = e.detail && e.detail.n;
    elegir(aptos.some(p => p.a.n === n) ? n : null);
  });
  function abrirFotos(s, desde) {
    if (!s.e.foto || typeof A.abrirFoto !== 'function') return false;
    return A.abrirFoto(s.e.foto, desde || s.boton);
  }

  // ---------- estado: abrir (0 juntas … 1 separadas), giro y tamaño ----------
  const ELEV = 34 * Math.PI / 180, GIRO_MAX = 60 * Math.PI / 180;
  let abrir = reducido ? 1 : 0, abrirObj = abrir, giro = -18 * Math.PI / 180, giroObj = giro;
  let ancho = 0, alto = 0, enPantalla = true;
  function medir() {
    const w = caja3.clientWidth, h = caja3.clientHeight;
    if (!w || !h || (w === ancho && h === alto)) return;
    ancho = w; alto = h;
    renderer.setSize(w, h, false);
    camara.aspect = w / h; camara.updateProjectionMatrix();
    pedir();
  }
  function leerScroll() {
    if (reducido || !enPantalla) return;
    const r = figura.getBoundingClientRect(), vh = innerHeight;
    abrirObj = suave(0, 1, (vh * .92 - r.top) / (vh * .62));
    pedir();
  }
  function colocar(t) {
    for (const [k, nivel] of NIVELES.entries()) plantas[nivel].position.set(0, M.plantas[nivel] + t * k * M.subir, -t * k * M.retirar);
  }
  const esquinas = [];
  function encuadrar() {
    const x0 = X(-3.4), x1 = X(L + 3.4), zs = Z(-1.0), zn = Z(F + .5);
    esquinas.length = 0;
    for (const nivel of NIVELES) {
      const p = plantas[nivel].position, top = nivel === 'segunda' ? BC.cumbrera : ALTO;
      for (const y of [-M.forjado, top]) for (const x of [x0, x1]) for (const z of [zs, zn]) esquinas.push(new THREE.Vector3(x + p.x, y + p.y, z + p.z));
    }
    const c = new THREE.Vector3(); esquinas.forEach(p => c.add(p)); c.multiplyScalar(1 / esquinas.length);
    sol.target.position.copy(c); sol.position.copy(c).add(LUZ);
    const atras = new THREE.Vector3(Math.cos(ELEV) * Math.sin(giro), Math.sin(ELEV), Math.cos(ELEV) * Math.cos(giro));
    const frente = atras.clone().negate(), derecha = new THREE.Vector3().crossVectors(frente, new THREE.Vector3(0, 1, 0)).normalize(), arriba = new THREE.Vector3().crossVectors(derecha, frente);
    const tv = Math.tan(camara.fov * Math.PI / 360) * .97, th = tv * camara.aspect;
    let dist = 0;
    for (const p of esquinas) {
      const rel = p.clone().sub(c), x = Math.abs(rel.dot(derecha)), y = Math.abs(rel.dot(arriba)), f = rel.dot(frente);
      dist = Math.max(dist, x / th - f, y / tv - f);
    }
    camara.position.copy(c).addScaledVector(atras, dist);
    camara.lookAt(c);
    camara.near = Math.max(.3, dist - 30); camara.far = dist + 40;
    camara.updateProjectionMatrix();
  }

  // ---------- pintar (solo cuando algo cambia) ----------
  let pendiente = false, ultimo = 0;
  function pedir() { if (!pendiente && enPantalla) { pendiente = true; ultimo = performance.now(); requestAnimationFrame(cuadro); } }
  const proy = new THREE.Vector3(), dirCam = new THREE.Vector3();
  const situar = (boton, ancla, padre) => {
    proy.copy(ancla); padre.localToWorld(proy); proy.project(camara);
    const fuera = proy.z > 1 || Math.abs(proy.x) > 1.05 || Math.abs(proy.y) > 1.05;
    boton.style.transform = `translate(${((proy.x + 1) / 2 * ancho).toFixed(1)}px, ${((1 - proy.y) / 2 * alto).toFixed(1)}px) translate(-50%, -50%)`;
    boton.style.visibility = fuera ? 'hidden' : '';
  };
  function cuadro(ahora) {
    pendiente = false;
    const dt = Math.min(.1, (ahora - ultimo) / 1000); ultimo = ahora;
    const k = reducido ? 1 : 1 - Math.exp(-dt * 5);
    let sigue = false;
    const acerca = (v, o) => { const n = v + (o - v) * k; if (Math.abs(o - n) < 1e-4) return o; sigue = true; return n; };
    abrir = acerca(abrir, abrirObj);
    giro = acerca(giro, giroObj);
    colocar(abrir);
    encuadrar();
    escena.updateMatrixWorld(); camara.updateMatrixWorld();
    // los muros de fuera que miran a la cámara, bajados al corte
    dirCam.set(Math.sin(giro), 0, Math.cos(giro));
    for (const m of murosFuera) {
      const corte = m.forma ? CORTE / m.techoMax : CORTE;
      const obj = m.n.dot(dirCam) > .25 ? Math.min(m.alto, corte) : m.alto;
      m.actual = acerca(m.actual, obj);
      m.malla.scale.y = m.actual;
    }
    for (const s of estancias) {
      const obj = s === resaltada ? .45 : s.apto === elegido ? .22 : 0;
      s.brillo = acerca(s.brillo, obj);
      s.mat.emissiveIntensity = s.brillo;
      if (!s.boton.hidden) { situar(s.boton, s.ancla, plantas[s.nivel]); s.boton.classList.toggle('es-resaltada', s === resaltada); }
    }
    for (const p of aptos) situar(p.boton, p.a.n === elegido ? p.delante : p.ancla, plantas[p.nivel]);
    renderer.render(escena, camara);
    if (sigue) pedir();
  }

  // ---------- tocar, señalar y girar ----------
  const rayo = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const suelos = estancias.map(s => s);
  function estanciaEn(cx, cy) {
    const r = lienzo.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    rayo.setFromCamera(ndc, camara);
    for (const hit of rayo.intersectObjects(Object.values(plantas), true)) {
      const id = hit.object.userData.estancia;
      if (id) return suelos.find(s => s.e.id === id) || null;
      if (hit.object.material === MAT.forjado || hit.object.material === MAT.techo) return null;
    }
    return null;
  }
  function resaltar(s) { if (s !== resaltada) { resaltada = s; pedir(); } }
  let arrastre = null;
  lienzo.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    arrastre = { x: ev.clientX, y: ev.clientY, giro: giroObj, movido: false, id: ev.pointerId };
  });
  lienzo.addEventListener('pointermove', ev => {
    if (arrastre && arrastre.id === ev.pointerId) {
      const dx = ev.clientX - arrastre.x;
      if (!arrastre.movido && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(ev.clientY - arrastre.y)) { arrastre.movido = true; lienzo.setPointerCapture(ev.pointerId); lienzo.classList.add('girando'); }
      if (arrastre.movido) { giroObj = Math.max(-GIRO_MAX, Math.min(GIRO_MAX, arrastre.giro - dx * .006)); pedir(); }
      return;
    }
    if (ev.pointerType === 'mouse') { const s = estanciaEn(ev.clientX, ev.clientY); resaltar(s); lienzo.style.cursor = s ? 'pointer' : 'grab'; }
  });
  const soltar = ev => {
    if (!arrastre || arrastre.id !== ev.pointerId) return;
    const fue = arrastre; arrastre = null; lienzo.classList.remove('girando');
    if (ev.type !== 'pointerup' || fue.movido) return;
    const s = estanciaEn(ev.clientX, ev.clientY);
    if (!s) return;
    if (elegido === s.apto && s.e.foto) abrirFotos(s, s.boton);
    else elegir(s.apto, true);
  };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('pointerleave', ev => { if (ev.pointerType === 'mouse' && !arrastre) resaltar(null); });

  new ResizeObserver(medir).observe(caja3);
  new IntersectionObserver(es => { enPantalla = es[es.length - 1].isIntersecting; if (enPantalla) { leerScroll(); pedir(); } }).observe(caja3);
  addEventListener('scroll', leerScroll, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pedir(); });

  medir(); leerScroll();
  abrir = abrirObj;
  colocar(abrir); encuadrar();
  renderer.compile?.(escena, camara);
  figura.classList.add('con-3d');
  pedir();
  // para la prueba en Node (scripts/casa-dentro-prueba.mjs): el estado, sin tocar nada
  if (globalThis.__MAZUGA_RENDERER__) globalThis.__MAZUGA_DENTRO__ = { THREE, escena, camara, plantas, estancias, aptos, elegir, abrirFotos, colocar, encuadrar, fijarGiro: g => { giro = giroObj = g; }, fijarAbrir: t => { abrir = abrirObj = t; }, cuadro: () => cuadro(performance.now() + 1000), murosFuera };
}
