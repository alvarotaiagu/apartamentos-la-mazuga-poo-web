/* ------------------------------------------------------------------
   Lo único del mundo que carga la página. Decide:
     - plan B 2D (sin WebGL2, con movimiento reducido, con ahorro de
       datos o con ?sin-3d): el paisaje dibujado, sin Three.js;
     - 3D: en cuanto se pinta el póster (o a los 900 ms), importa escena.js.
   El plan B se pinta siempre primero; encima, mientras carga el 3D, el póster
   (la fachada, .mundo-poster) y el aviso «Cargando la costa en 3D · N %»:
   grande bajo el nombre en la portada y, si se baja antes de tiempo, corto
   dentro de la cabecera (.carga-mini), que al llegar el 3D dice «Ya está» un momento.
   Con ?cargando la página se queda en ese estado sin pedir el 3D: es para que
   comprobar-pintado.mjs (sin WebGL) y las capturas vean el aviso.
   Si el 3D falla en cualquier punto, se queda el plan B (clase sin-3d).
   ------------------------------------------------------------------ */
import { iniciarPlanB } from './planb.js';
import { rotulo, diaDe, horasDe, hhmm, ESTACION_HOY } from './sol.js';

const VERSION = '2';
const raiz = document.documentElement;
const mundo = document.getElementById('mundo');

function hayWebGL2() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}
/** Chrome sin aceleración por hardware pinta WebGL con la CPU (SwiftShader): el valle no va fluido */
function sinTarjeta() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2'), ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
    gl && gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|basic render/i.test(r);
  } catch (e) { return false; }
}
const q = new URLSearchParams(location.search);
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ahorro = navigator.connection && navigator.connection.saveData;
const movil = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
// ?ligera: versión para comparar (sin giro con el ratón, árboles del valle sencillos, 2D sin tarjeta gráfica)
const ligera = q.has('ligera');
// ?cargando: el aviso de carga quieto, sin pedir el 3D (para las pruebas sin WebGL); no mira ningún motivo. Solo en local
// o con ?revision: un enlace con ?cargando compartido por error no deja a nadie sin la web
const congelado = q.has('cargando') && !q.has('sin-3d') && (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || q.has('revision'));
let motivo = null;
if (congelado) { /* sin motivo: ni 3D ni plan B a la vista, solo el póster y el aviso */ }
else if (q.has('sin-3d')) motivo = 'pedido';
else if (reducido) motivo = 'movimiento-reducido';
else if (ahorro) motivo = 'ahorro-de-datos';
else if (!hayWebGL2()) motivo = 'sin-webgl';
else if (ligera && sinTarjeta()) motivo = 'sin-tarjeta-grafica';

const planB = iniciarPlanB({ version: VERSION });
const A = (window.MAZUGA = window.MAZUGA || {});
A.mundo = Object.assign(A.mundo || {}, { motivo, planB });

function sin3d(m) {
  raiz.classList.add('sin-3d');
  raiz.classList.remove('con-3d-pendiente');
  mundo.dataset.motivo = m;
  A.mundo.motivo = m;
  dispatchEvent(new CustomEvent('mazuga:sin-3d', { detail: { motivo: m } }));
}

// ---------- el aviso de carga: la barra (--carga, de 0 a 1) y el texto, en la portada y en la cabecera ----------
const textosCarga = document.querySelectorAll('[data-carga-texto]'), cortosCarga = document.querySelectorAll('[data-carga-corto]');
// el motor (Three.js y los módulos del mundo, ~230 kB) baja antes que el terreno (2,2 MB en el móvil, 4,5 en el ordenador)
const PARTE_MOTOR = movil || ligera ? .1 : .05, PARTE_TERRENO = .9 - PARTE_MOTOR;
let carga = 0;
const pon = (els, t) => els.forEach(el => { if (el.textContent !== t) el.textContent = t; });
/** estado: undefined (bajando), 'montando' o 'listo' */
function avance(f, estado) {
  carga = Math.max(carga, Math.min(1, f));
  raiz.style.setProperty('--carga', carga.toFixed(3));
  const pc = Math.round(carga * 100);
  if (estado === 'montando') { pon(textosCarga, 'Montando la costa en 3D…'); pon(cortosCarga, 'Montando el 3D…'); }
  else if (estado === 'listo') { pon(textosCarga, 'Ya está la costa en 3D'); pon(cortosCarga, 'Ya está el 3D'); }
  else if (pc > 0) { pon(textosCarga, `Cargando la costa en 3D · ${pc} %`); pon(cortosCarga, `Cargando 3D · ${pc} %`); }
}
// ¿se ve el aviso grande de la portada? Si no (se ha bajado, o se entró por un #ancla), sale el de la cabecera
const heroCarga = document.querySelector('.hero-carga');
if (heroCarga && 'IntersectionObserver' in window) {
  const cab = document.getElementById('cabecera');
  new IntersectionObserver(([e]) => raiz.classList.toggle('carga-fuera', !e.isIntersecting),
    { rootMargin: `-${Math.round(cab ? cab.offsetHeight : 0)}px 0px 0px 0px` }).observe(heroCarga);
}

if (motivo) sin3d(motivo);
else if (congelado) {
  raiz.classList.add('con-poster', 'con-3d-pendiente');
  avance(.64);
} else {
  raiz.classList.add('con-3d-pendiente');
  avance(0);
  const arrancar = () => {
    import('./escena.js?v=' + VERSION)
      .then(m => {
        avance(PARTE_MOTOR);
        return m.crearMundo({
          contenedor: mundo, movil, ligera, version: VERSION, inicial: A.estado || {},
          // bajado todo, queda montar la escena (sombreadores, primer fotograma): sin porcentaje, la barra casi llena
          alProgreso: f => f < 1 ? avance(PARTE_MOTOR + PARTE_TERRENO * f) : avance(.96, 'montando'),
        });
      })
      .then(api => {
        A.mundo.api = api;
        avance(1, 'listo');
        // si se ve el de la cabecera, que diga «Ya está» un momento antes de irse
        if (raiz.classList.contains('carga-fuera')) {
          raiz.classList.add('carga-lista');
          setTimeout(() => raiz.classList.remove('carga-lista'), 2600);
        }
        raiz.classList.remove('con-3d-pendiente');
        raiz.classList.add('con-3d');
        dispatchEvent(new CustomEvent('mazuga:3d', { detail: api }));
      })
      .catch(err => { console.warn('El 3D no ha podido cargar; se queda el plan B.', err); sin3d('error'); });
  };
  // Antes esperaba a `load` y al tiempo libre: varios segundos de plan B. Ahora arranca en cuanto el póster (la
  // fachada, prioridad alta) está pintado o, como mucho, a los 900 ms: el titular y el póster ya han salido y la
  // descarga de la costa no les quita sitio.
  let ido = false;
  const ir = () => { if (ido) return; ido = true; requestAnimationFrame(() => setTimeout(arrancar, 0)); };
  const poster = document.getElementById('poster-img');
  if (!poster || poster.complete) ir();
  else { poster.addEventListener('load', ir, { once: true }); poster.addEventListener('error', ir, { once: true }); }
  setTimeout(ir, 900);
}

// si el navegador se queda sin contexto WebGL (móvil con poca memoria), vuelve el plan B
addEventListener('mazuga:3d-perdido', () => {
  mundo.querySelector('.mundo-lienzo')?.remove();
  mundo.classList.remove('con-3d');
  raiz.classList.remove('con-3d');
  const ex = document.getElementById('explorar'); if (ex) ex.hidden = true;
  sin3d('contexto-perdido');
});

// ---------- el rótulo de la hora (y la tira de datos de la versión sobria) ----------
const hora = document.getElementById('hora');
const [hDia, hHora, hCielo] = hora ? hora.children : [];
const dTramo = document.querySelector('[data-diario="tramo"]'), dSol = document.querySelector('[data-diario="sol"]');
const NOMBRES = ['Portada', 'Cómo llegar', 'La casa', 'Los apartamentos', 'El entorno', 'Servicios', 'Reservar'];
let est = (A.estado && A.estado.estacion) || ESTACION_HOY;
let sAct = (A.estado && A.estado.s) || 0, ultimo = '';
function rotular() {
  const dia = diaDe(est), r = rotulo(sAct, dia, est), k = Math.round(sAct);
  const clave = r.dia + r.hora + r.cielo + k;
  if (clave === ultimo) return;
  ultimo = clave;
  if (hDia) { hDia.textContent = r.dia; hHora.textContent = r.hora; hCielo.textContent = r.cielo; }
  // la tira de la versión sobria (mando de maqueta)
  if (dTramo) dTramo.textContent = `Parada ${k} de 6 · ${NOMBRES[k]}`;
  if (dSol) { const h = horasDe(dia); dSol.textContent = `Ese día el sol sale a las ${hhmm(h.sale)} y se pone a las ${hhmm(h.pone)}`; }
}
addEventListener('mazuga:recorrido', e => { sAct = e.detail.s; rotular(); });
addEventListener('mazuga:estacion', e => { est = e.detail.estacion; ultimo = ''; rotular(); });
rotular();
