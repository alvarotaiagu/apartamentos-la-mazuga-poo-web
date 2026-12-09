/* Lee el calendario REAL de su motor de reservas MrPlan (Ruralgest, id_casa=582439) → data/disponibilidad.json. Solo lectura.
   Uso: node scripts/disponibilidad.mjs                  (UNA petición GET al motor)
        node scripts/disponibilidad.mjs --raw <fichero>  (sin red: lee una respuesta JSONP ya guardada en ref/raw/)
   Receta de ../la-laguna-somiedo-web/scripts/disponibilidad.mjs (mismo motor): GET JSONP a
     modulos/TExpCalendario/lib/accion.TExpCalendario.php?id_casa=582439&id_elemento=582439&tipo=1
       &Filtros={"desdeTaquilla":0}&accion=1&id_idioma=0&id_operador=0&id_punto_venta=0&jsoncallback=…
   - UNA petición y nada más: sin bucles ni reintentos (es el servidor de un negocio pequeño). Si falla, se conserva la
     última lectura buena y se dice. NUNCA un formulario, una búsqueda ni una reserva. User-Agent genérico.
   Qué devuelve: un año de días desde hoy para el ALOJAMIENTO entero (los seis apartamentos juntos, no uno a uno):
     { Title: 'Libre' | 'Ocupado' | …, Type: 1 | 2 | 3, Temporada: 1..4, Date: 'dd/mm/aaaa' }
   TRES ESTADOS en la web (decisión 4 del ENCARGO; la regla está también en README.md):
     L = libre (Type 1, o 3 «semiocupado»: quedan apartamentos);
     A = «sin abrir aún, pregunta»: un tramo de días seguidos NO libres de 21 días o más. En la lectura del 2026-12-09 el
         motor marca «Ocupado» del 25 de febrero al 31 de octubre de 2027 (249 días): eso no es ocupación, es casi
         seguro un calendario sin abrir (o que en temporada solo venden por portales);
     O = ocupado: los tramos de menos de 21 días.
   Salida: { leido, fuente, alcance, desde, dias, regla, titulos, estado: 'LLOOAAA…', temporada: '1111…' } */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = path.join(RAIZ, 'data/disponibilidad.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36';
const ID = 582439;
const SIN_ABRIR = 21;   // días seguidos no libres a partir de los cuales se dice «sin abrir aún, pregunta»
const CB = 'cal' + Date.now();
const URL_CAL = `https://www.mrplan.es/experiencias/modulos/TExpCalendario/lib/accion.TExpCalendario.php?&id_casa=${ID}&id_elemento=${ID}&tipo=1`
  + '&Filtros=' + encodeURIComponent('{"desdeTaquilla":0}') + '&accion=1&ews_ruta_raiz=' + encodeURIComponent('https://www.mrplan.es/experiencias/')
  + '&id_idioma=0&id_operador=0&id_punto_venta=0&jsoncallback=' + CB + '&_=' + Date.now();

const iRaw = process.argv.indexOf('--raw');
const previo = fs.existsSync(SALIDA) ? JSON.parse(fs.readFileSync(SALIDA, 'utf8')) : null;
try {
  let texto, leido, fuente;
  if (iRaw > 0) {
    const f = path.resolve(process.argv[iRaw + 1]);
    texto = fs.readFileSync(f, 'utf8');
    leido = fs.statSync(f).mtime.toISOString();
    fuente = 'MrPlan (Ruralgest), el motor de reservaonline.support/asturiaslamazuga: GET accion.TExpCalendario.php, solo lectura (respuesta guardada en ' + path.relative(RAIZ, f).replace(/\\/g, '/') + ')';
  } else {
    const r = await fetch(URL_CAL, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9', Referer: 'https://www.reservaonline.support/asturiaslamazuga/reservas.html' }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
    texto = await r.text();
    leido = new Date().toISOString();
    fuente = 'MrPlan (Ruralgest), el motor de reservaonline.support/asturiaslamazuga: GET accion.TExpCalendario.php, solo lectura';
    fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
    fs.writeFileSync(path.join(RAIZ, `ref/raw/web-mrplan-calendario-${leido.slice(0, 10)}.jsonp`), texto);
  }
  const m = /^[^(]*\(([\s\S]*)\)\s*;?\s*$/.exec(texto.trim());
  if (!m) throw new Error('la respuesta no es JSONP: «' + texto.slice(0, 60) + '»');
  const J = JSON.parse(m[1]);
  if (!Array.isArray(J.resultado) || J.resultado.length < 60) throw new Error('la respuesta no trae días (' + JSON.stringify(J).slice(0, 80) + ')');
  const iso = d => { const [dd, mm, aa] = d.split('/'); return `${aa}-${mm}-${dd}`; };
  const dias = J.resultado.map(x => ({ f: iso(x.Date), t: +x.Type, tit: x.Title, temp: +x.Temporada })).sort((a, b) => (a.f < b.f ? -1 : 1));
  for (let i = 1; i < dias.length; i++) if (Date.parse(dias[i].f) - Date.parse(dias[i - 1].f) !== 864e5) throw new Error('hay un hueco entre ' + dias[i - 1].f + ' y ' + dias[i].f);
  const titulos = {};
  dias.forEach(d => { titulos[d.t] = d.tit; });
  const libre = d => d.t === 1 || d.t === 3;
  // tramos seguidos de días no libres: largos → «sin abrir» (A), cortos → ocupado (O)
  const estado = dias.map(d => (libre(d) ? 'L' : 'O'));
  for (let i = 0; i < estado.length;) {
    if (estado[i] === 'L') { i++; continue; }
    let j = i; while (j < estado.length && estado[j] !== 'L') j++;
    if (j - i >= SIN_ABRIR) for (let k = i; k < j; k++) estado[k] = 'A';
    i = j;
  }
  const salida = {
    leido, fuente,
    alcance: 'el alojamiento entero: los seis apartamentos juntos (el motor no da cada uno)',
    desde: dias[0].f,
    dias: dias.length,
    regla: `«Ocupado» seguido ${SIN_ABRIR} días o más = «sin abrir aún, pregunta» (A); menos = ocupado (O); libre o semiocupado = libre (L)`,
    titulos,
    estado: estado.join(''),
    temporada: dias.map(d => String(Math.min(9, Math.max(0, d.temp || 0)))).join(''),
  };
  fs.writeFileSync(SALIDA, JSON.stringify(salida, null, 1) + '\n');
  // los tramos, para el informe
  const tramos = []; let a = 0;
  for (let i = 1; i <= estado.length; i++) if (i === estado.length || estado[i] !== estado[a]) { tramos.push(`${estado[a]} ${dias[a].f}…${dias[i - 1].f} (${i - a})`); a = i; }
  console.log(`→ data/disponibilidad.json · leído ${leido} · ${dias.length} días desde ${salida.desde} · tipos ${JSON.stringify(titulos)}`);
  console.log(tramos.join('\n'));
} catch (e) {
  console.error('FALLA la lectura: ' + e.message + (previo ? `. Se conserva la del ${previo.leido}.` : '. No hay lectura anterior: la web enseñará el simulador marcado como tal.'));
  process.exitCode = 2;
}
// la lectura (buena o la anterior) va EN LÍNEA en index.html, entre <!-- DISPONIBILIDAD --> y <!-- /DISPONIBILIDAD -->:
// el calendario se pinta sin una petición más. Sin lectura, el bloque queda vacío y js/reserva.js monta el simulador.
incrustar();
function incrustar() {
  const html = path.join(RAIZ, 'index.html');
  if (!fs.existsSync(html)) return;
  const h = fs.readFileSync(html, 'utf8'), A = '<!-- DISPONIBILIDAD -->', B = '<!-- /DISPONIBILIDAD -->';
  const i = h.indexOf(A), j = h.indexOf(B);
  if (i < 0 || j < i) { console.log('index.html sin marcas DISPONIBILIDAD: no se incrusta'); return; }
  const d = fs.existsSync(SALIDA) ? JSON.parse(fs.readFileSync(SALIDA, 'utf8')) : null;
  const dentro = d ? `\n<script type="application/json" id="datos-reserva">${JSON.stringify({ dispo: d }).replace(/</g, '\\u003c')}</script>\n` : '\n';
  fs.writeFileSync(html, h.slice(0, i + A.length) + dentro + h.slice(j));
  console.log('→ index.html: lectura incrustada' + (d ? ` (${d.leido})` : ' (ninguna: simulador)'));
}
