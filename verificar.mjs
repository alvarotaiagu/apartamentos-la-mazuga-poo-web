/* Verificación de Apartamentos La Mazuga (Playwright). Uso: node verificar.mjs   (puerto 9011)
   - El 3D NO se pinta: el navegador arranca con --disable-3d-apis y la página cae al plan B 2D;
     del 3D solo se comprueba que el contenedor existe y que el plan B sale.
   - Un solo navegador, cerrado en finally; escala 1, movimiento reducido. Sin capturas.
   - Lo de fuera (Google, su motor) se corta: la página no debe pedir nada a terceros al cargar.
   - «Hoy» fijo con ?fecha=2026-12-10 (la lectura del calendario es del 9 de diciembre de 2026).
   - Tres resultados: ✓ bien, ✗ mal, ⧗ depende de otro agente (Mundo/Casa): se lista pero no
     cuenta como fallo de la web. Nada de esto dice que la página «se vea bien»: nadie la ha mirado pintada. */
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const sharp = require('sharp');
const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = 9011;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.bin': 'application/octet-stream', '.md': 'text/markdown; charset=utf-8' };
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise(ok => servidor.listen(PUERTO, ok));
const URL_ = `http://localhost:${PUERTO}/`;
const HOY = '?fecha=2026-12-10';

let bien = 0, mal = 0;
const esperas = [];
const ok = (cond, txt, extra = '') => { if (cond) { bien++; console.log('  ✓', txt); } else { mal++; console.log('  ✗', txt, extra); } };
const depende = (cond, quien, txt, extra = '') => { if (cond) { bien++; console.log('  ✓', txt); } else { esperas.push(`${quien}: ${txt}`); console.log(`  ⧗ (${quien})`, txt, extra); } };
// lo que aún no han entregado los otros agentes: su 404 no es un fallo de la web
const DE_OTROS = [[/js\/dentro\.js|data\/casa-abierta\.json/, 'Casa'], [/data\/distancias\.json/, 'Mundo']];
const deQuien = u => (DE_OTROS.find(([r]) => r.test(u)) || [])[1];

const LEGALES = ['aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html', '404.html'];
const MIOS = ['index.html', 'css/estilo.css', 'js/main.js', 'js/reserva.js', 'js/config.js', 'manifest.json', ...LEGALES];

// ================= sin navegador =================
console.log('Ficheros (sin navegador)');
{
  const cfg = fs.readFileSync(path.join(RAIZ, 'js/config.js'), 'utf8');
  ok(/ficticio:\s*false/.test(cfg) && /lat:\s*43\.4258/.test(cfg) && /lon:\s*-4\.7819/.test(cfg), 'config.js: datos reales, ficticio: false, lat/lon del origen de la huella');
  const viejos = MIOS.filter(f => /corga|ambrosio|la peral|somiedo/i.test(fs.readFileSync(path.join(RAIZ, f), 'utf8')));
  ok(!viejos.length, 'ningún fichero de la web nombra la plantilla ni C\'Ambrosio', viejos.join(' '));
  const rastro = MIOS.filter(f => /\bTODO\b|[Ll]orem ipsum|\[PENDIENTE\]/.test(fs.readFileSync(path.join(RAIZ, f), 'utf8')));
  ok(!rastro.length, 'sin TODO, lorem ipsum ni [PENDIENTE]', rastro.join(' '));
  ok(!/<base\b/i.test(fs.readFileSync(path.join(RAIZ, '404.html'), 'utf8')), '404.html sin <base>');
  ok(!fs.existsSync(path.join(RAIZ, 'img/estancias')) && fs.existsSync(path.join(RAIZ, '.nojekyll')), 'sin las fotos de la plantilla (img/estancias) y con .nojekyll');
  const fotos = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/fotos.json'), 'utf8'));
  const todas = [...fotos.galeria, fotos.fachada].filter(Boolean);
  ok(todas.every(f => /^ref\/origen\/(mrplan|wordpress)\//.test(f.fuente) && !/euroweb/i.test(f.fuente + f.origen)), `fotos: las ${todas.length} salen de mrplan/ o wordpress/, ni una de EuroWeb`);
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  ok(!/euroweb/i.test(html.replace(/<!--[\s\S]*?-->/g, '')), 'index.html no enlaza nada de EuroWeb');
  const malas = [];
  for (const f of todas) {
    for (const a of f.anchos) for (const ext of ['avif', 'webp', 'jpg']) {
      const fich = path.join(RAIZ, `img/fotos/${f.nombre}-${a.w}.${ext}`);
      if (!fs.existsSync(fich)) { malas.push(`${f.nombre}-${a.w}.${ext} no existe`); continue; }
      const m = await sharp(fich).metadata();
      if (m.width > f.ancho || m.width !== a.w) malas.push(`${f.nombre}-${a.w}.${ext}: ${m.width} px (original ${f.ancho})`);
    }
  }
  ok(!malas.length, `fotos: ${fotos.galeria.length} + fachada, en 3 formatos, ningún ancho por encima del original`, malas.slice(0, 4).join(' | '));
  const blandas = fotos.galeria.filter(f => f.nitidez < .5).map(f => `${f.nombre} ${f.nitidez}`);
  console.log(`    nitidez medida (laplaciano entero / a media resolución; < 0,5 = blanda): ${blandas.length ? 'blandas ' + blandas.join(', ') : 'ninguna blanda'}`);
  const dispo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/disponibilidad.json'), 'utf8'));
  ok(/^[LAO]+$/.test(dispo.estado) && dispo.estado.length === dispo.dias && html.includes('id="datos-reserva"') && html.includes(dispo.leido), `calendario: la lectura de su motor (${dispo.leido}) está incrustada en index.html, con los estados L/A/O`);
  const pal = spawnSync(process.execPath, [path.join(RAIZ, 'scripts/paleta.mjs')], { encoding: 'utf8' });
  ok(pal.status === 0, 'paleta: todos los pares llegan a su mínimo en ría, revoco y prado (scripts/paleta.mjs)', pal.stdout.split('\n').filter(l => l.includes('✗')).join(' | '));
  for (const v of [['paseo', 'ria'], ['sobria', 'prado']]) {
    const q = spawnSync(process.execPath, [path.join(RAIZ, 'scripts/quitar-mando.mjs'), `--version=${v[0]}`, `--paleta=${v[1]}`], { encoding: 'utf8' });
    ok(q.status === 0, `quitar-mando (${v[0]}, ${v[1]}): sin rastro del mando`, q.stdout.split('\n').filter(l => l.includes('✗')).join(' | '));
    const chk = spawnSync(process.execPath, ['--check', path.join(RAIZ, 'pruebas/sin-mando/js/main.js')], { encoding: 'utf8' });
    if (chk.status !== 0) { mal++; console.log('  ✗ main.js sin mando no compila', chk.stderr.slice(0, 200)); }
  }
  fs.rmSync(path.join(RAIZ, 'pruebas/sin-mando'), { recursive: true, force: true });
}

async function abrir(navegador, opciones, ruta = 'index.html' + HOY, antes, cambiarHtml) {
  const ctx = await navegador.newContext({ deviceScaleFactor: 1, reducedMotion: 'reduce', ...opciones });
  const fuera = [];
  await ctx.route(u => !u.href.startsWith(URL_), r => { fuera.push(r.request().url()); r.abort(); });
  if (cambiarHtml) await ctx.route(u => u.pathname === '/index.html', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: cambiarHtml(await res.text()) }); });
  if (antes) await ctx.addInitScript(antes);
  const p = await ctx.newPage();
  const errores = [], fallos = [], otros = [];
  p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED|net::|404/.test(m.text())) errores.push(m.text()); });
  p.on('pageerror', e => errores.push(String(e)));
  p.on('requestfailed', r => { if (r.url().startsWith(URL_) && r.failure()?.errorText !== 'net::ERR_ABORTED') fallos.push(r.url() + ' ' + (r.failure()?.errorText || '')); });
  p.on('response', r => { if (r.status() >= 400) (deQuien(r.url()) ? otros : fallos).push(r.url().replace(URL_, '') + ' ' + r.status()); });
  await p.goto(URL_ + ruta, { waitUntil: 'load' });
  return { ctx, p, errores, fallos, fuera, otros };
}
const fotograma = p => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
// lleva el scroll al primer punto de la parada n que hay dentro de la sección id y devuelve la s
const irParada = (p, id, n) => p.evaluate(async ([id, n]) => {
  const pt = [...document.getElementById(id).querySelectorAll(`[data-parada="${n}"]`)][0];
  const sec = pt.closest('.parada');
  const y = pt.dataset.en != null ? sec.getBoundingClientRect().top + scrollY + (+pt.dataset.en) * (sec.offsetHeight - innerHeight) : pt.getBoundingClientRect().top + scrollY - innerHeight / 2;
  scrollTo(0, Math.max(0, y));
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  return window.MAZUGA.estado.s;
}, [id, n]);

const navegador = await chromium.launch({ args: ['--disable-3d-apis'] });
try {
  // ================= escritorio =================
  console.log('Escritorio 1440×900 (movimiento reducido, sin WebGL)');
  {
    const { ctx, p, errores, fallos, fuera, otros } = await abrir(navegador, { viewport: { width: 1440, height: 900 } });
    ok(fuera.length === 0, 'al cargar no se pide nada a terceros (sin Google Fonts, sin mapas, sin su motor, sin analítica)', fuera.slice(0, 3).join(' '));
    ok(await p.$eval('meta[name="robots"]', m => m.content.includes('noindex') && m.content.includes('nofollow')), 'noindex, nofollow (propuesta sin publicar)');
    ok(await p.evaluate(() => document.fonts.check('700 1em "Bricolage Grotesque"')), 'la letra Bricolage Grotesque (autoalojada) está cargada');
    ok(await p.$eval('.marca img', i => i.complete && i.naturalWidth > 0 && /logo\.svg/.test(i.src)), 'su rótulo en vector (img/logo.svg) en la cabecera');
    ok(await p.locator('#mundo').count() === 1, 'existe el contenedor del mundo (#mundo)');
    await p.waitForFunction(() => document.documentElement.classList.contains('sin-3d'), null, { timeout: 5000 }).catch(() => {});
    depende(await p.evaluate(() => document.documentElement.classList.contains('sin-3d') && !!document.getElementById('mundo').dataset.motivo), 'Mundo', 'sin WebGL cae al plan B', await p.evaluate(() => document.getElementById('mundo').dataset.motivo || '(sin motivo)'));
    ok(await p.evaluate(() => !document.querySelector('#mundo canvas')), 'no se crea el lienzo 3D');
    await p.waitForSelector('#plan-b svg path', { timeout: 5000 }).catch(() => {});
    depende(await p.$$eval('#plan-b svg path', ps => ps.length >= 3), 'Mundo', 'plan B: se dibuja el paisaje');
    ok(await p.evaluate(() => window.MAZUGA && window.MAZUGA.estado && typeof window.MAZUGA.estado.s === 'number' && typeof window.MAZUGA.abrirFoto === 'function' && typeof window.MAZUGA.verApartamento === 'function'), 'window.MAZUGA: estado.s, abrirFoto y verApartamento (contrato con Mundo y Casa)');
    const pbAntes = await p.evaluate(() => getComputedStyle(document.getElementById('plan-b')).getPropertyValue('--pb-cen'));
    // paradas
    const s1 = await irParada(p, 'como-llegar', 1), s2 = await irParada(p, 'foto', 2), s3 = await irParada(p, 'apartamentos', 3), s4 = await irParada(p, 'entorno', 4), s5 = await irParada(p, 'servicios', 5), s6 = await irParada(p, 'reservar', 6);
    ok([s1, s2, s3, s4, s5, s6].every((s, i) => Math.abs(s - (i + 1)) < .05), 'el scroll lleva a las paradas 1 a 6', [s1, s2, s3, s4, s5, s6].map(s => s.toFixed(2)).join(' '));
    const s0 = await p.evaluate(async () => { scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return window.MAZUGA.estado.s; });
    ok(s0 < .05, 'arriba del todo, parada 0', s0.toFixed(2));
    const zonas = await p.evaluate(async () => {
      const ir = async id => { const r = document.querySelector(id + ' .hoja-dentro').getBoundingClientRect(); scrollTo(0, scrollY + r.top + 200); await new Promise(q => requestAnimationFrame(() => requestAnimationFrame(q))); return document.documentElement.dataset.zona; };
      return [await ir('#apartamentos'), await ir('#servicios')];
    });
    ok(zonas[0] === 'hoja' && zonas[1] === 'lado', 'las hojas avisan al mundo (data-zona: «hoja» en apartamentos, «lado» en servicios)', zonas.join(' '));
    const pbDespues = await p.evaluate(async () => { scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return getComputedStyle(document.getElementById('plan-b')).getPropertyValue('--pb-cen'); });
    depende(pbAntes && pbDespues && pbAntes !== pbDespues, 'Mundo', 'plan B: el cielo cambia con el recorrido (escucha «mazuga:recorrido»)', `${pbAntes || '∅'} → ${pbDespues || '∅'}`);
    // la foto de la fachada en la parada 2
    await irParada(p, 'foto', 2);
    await p.waitForFunction(() => { const i = document.querySelector('#foto-casa img'); return i && i.currentSrc && i.complete && i.naturalWidth > 0; }, null, { timeout: 5000 }).catch(() => {});
    const foto = await p.evaluate(() => {
      const h = document.querySelector('#foto-casa .foto-hueco'), r = h.getBoundingClientRect(), i = h.querySelector('img');
      return { op: +getComputedStyle(document.getElementById('mundo')).getPropertyValue('--foto'), asp: r.width / r.height, fa: +getComputedStyle(document.documentElement).getPropertyValue('--fa'), src: i.currentSrc, nw: i.naturalWidth, cw: r.width, ancho: +i.dataset.ancho, alto: +i.dataset.alto };
    });
    ok(foto.op > .99, 'parada 2: la foto de la fachada entra entera (--foto = 1)', String(foto.op));
    ok(foto.nw > 0 && /fachada-(800|1600)\.(avif|webp|jpg)/.test(foto.src), 'parada 2: la foto se ha cargado (diferida, al acercarse)', foto.src);
    ok(Math.abs(foto.fa - foto.ancho / foto.alto) < .01 && Math.abs(foto.fa - 4 / 3) < .01, 'parada 2: el hueco toma el aspecto de data/casa-foto.json (4:3)', `${foto.fa} · ${foto.ancho}×${foto.alto}`);
    ok(foto.nw >= Math.min(foto.cw, 1600) * .95, 'parada 2: la foto servida no se amplía en el hueco', `${foto.nw} px en ${Math.round(foto.cw)} px`);
    ok(/Así es, de día/.test(await p.textContent('.foto-pie')), 'parada 2: pie «Así es, de día»');
    ok(await p.evaluate(async () => { scrollTo(0, 0); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); return +getComputedStyle(document.getElementById('mundo')).getPropertyValue('--foto') === 0; }), 'fuera de la parada 2 la foto no tapa el mundo (--foto = 0)');
    // textos: solo de datos
    const txt = await p.evaluate(() => document.body.innerText);
    const fuente = await p.content();
    ok(fuente.includes('Esquema orientativo hecho con sus fotos, sin plano.'), '«La casa por dentro»: el aviso literal está en la página');
    ok(/Adaptados para movilidad reducida: por confirmar cuáles/.test(txt), 'adaptados: «por confirmar cuáles»');
    ok(!/\bdoce\b|12 apartamentos|los dos edificios|dos bloques/i.test(txt), 'no dice «los doce» ni que los dos bloques sean suyos');
    ok(!/m²|metros cuadrados/i.test(txt), 'sin metros cuadrados (no los dan)');
    ok(/De la playa a casa/.test(txt) && /xanas/.test(txt) && /Pedrota/.test(txt) && /Vallina/.test(txt) && /La Mazuga, una roca singular/.test(txt), 'parada 1: la ría, las xanas de la Pedrota y la roca, de su texto');
    ok(/2003/.test(await p.textContent('#casa')) && /tradicional asturiano/.test(await p.textContent('#casa')), 'la llegada: 2003, diseño tradicional asturiano');
    const op = await p.$eval('#opiniones', s => s.innerText);
    ok(!/(\d[,.]\d|\d)\s*(\/\s*\d|de 5|de 10)|estrella|★|\d+\s*(opiniones|reseñas|comentarios|valoraciones)|puntuaci|nota media/i.test(op), 'opiniones: sin nota ni número de opiniones');
    ok(await p.$$eval('#opiniones figure.cita', fs => fs.length === 2 && fs.every(f => f.querySelector('blockquote'))) && /Aqualung/.test(op) && /Ana/.test(op) && /Booking/.test(op) && /tremenda amabilidad de Lorenzo/.test(op) && /yo volveré/.test(op), 'opiniones: las dos literales de su web (Aqualung y Ana, de Booking)');
    ok(!/[—–]/.test(txt), 'sin rayas (— ni –) en el texto visible');
    ok(await p.$$eval('a[href^="tel:"]', as => as.some(a => a.href.includes('+34985401330'))) && await p.$$eval('a[href^="mailto:cuetomazuga@gmail.com"]', as => as.length >= 1), 'contacto: 985 401 330 y cuetomazuga@gmail.com, enlazados');
    ok(!(await p.$$eval('a[href*="wa.me"], a[href*="whatsapp"]', as => as.length)) && !/whatsapp/i.test(txt), 'sin WhatsApp (no consta)');
    ok(/Cueto Mazuga, S\.L\./.test(await p.textContent('#pie')) && /B74032061/.test(await p.textContent('#pie')), 'pie: Cueto Mazuga, S.L. y su CIF');
    // galería por apartamento: pestañas
    const tabs = await p.$$eval('[role="tab"]', bs => bs.map(b => b.dataset.piso));
    ok(tabs.join() === '1,2,3,4,5,6,0', 'galería: una pestaña por apartamento (1 a 6) y «Fuera»', tabs.join());
    const paneles = await p.$$eval('.piso', ps => ps.map(x => [x.dataset.pisoDe, x.hidden, x.querySelectorAll('[data-foto]').length]));
    ok(paneles.length === 7 && paneles.every(([, , n]) => n >= 4) && paneles.filter(([, h]) => !h).length === 1, 'galería: siete paneles, todos con fotos, uno a la vista', JSON.stringify(paneles));
    await irParada(p, 'apartamentos', 3);
    await p.click('#pestana-3');
    ok(await p.evaluate(() => !document.getElementById('piso-3').hidden && document.getElementById('piso-1').hidden && document.getElementById('pestana-3').getAttribute('aria-selected') === 'true'), 'pestañas: el clic enseña su apartamento');
    await p.focus('#pestana-3'); await p.keyboard.press('ArrowRight');
    ok(await p.evaluate(() => document.activeElement.id === 'pestana-4' && !document.getElementById('piso-4').hidden), 'pestañas: las flechas pasan al siguiente');
    ok(await p.evaluate(() => window.MAZUGA.verApartamento(5) && !document.getElementById('piso-5').hidden), 'MAZUGA.verApartamento(5) enseña el 5 (para «La casa por dentro»)');
    // visor por nombre: cada foto de cada pestaña
    const visorMal = []; let vistas = 0;
    for (const t of tabs) {
      await p.click(`#pestana-${t}`);
      const nombres = await p.$$eval(`#piso-${t} [data-foto]`, bs => bs.map(b => b.dataset.foto));
      for (const n of nombres) {
        await p.click(`[data-foto="${n}"]`);
        await p.waitForFunction(() => document.getElementById('visor').open, null, { timeout: 2000 }).catch(() => {});
        await p.waitForFunction(() => { const i = document.getElementById('visor-img'); return i.complete && i.naturalWidth > 0; }, null, { timeout: 4000 }).catch(() => {});
        const v = await p.evaluate(() => { const i = document.getElementById('visor-img'); return { nombre: i.dataset.nombre, nw: i.naturalWidth, open: document.getElementById('visor').open, foco: document.activeElement.id }; });
        if (!v.open || v.nombre !== n || !v.nw || v.foco !== 'visor-cerrar') visorMal.push(`${n}→${JSON.stringify(v)}`);
        await p.keyboard.press('Escape');
        await p.waitForFunction(() => !document.getElementById('visor').open, null, { timeout: 2000 }).catch(() => {});
        if (await p.evaluate(n => document.activeElement?.dataset?.foto !== n, n)) visorMal.push(`${n}: el foco no vuelve a la miniatura`);
        vistas++;
      }
    }
    ok(vistas >= 50 && !visorMal.length, `visor: cada una de las ${vistas} fotos abre la suya por nombre, carga y devuelve el foco`, visorMal.slice(0, 3).join(' | '));
    ok(await p.evaluate(() => { const r = window.MAZUGA.abrirFoto('a3-cocina'); const n = document.getElementById('visor-img').dataset.nombre; document.getElementById('visor').close(); return r === true && n === 'a3-cocina' && window.MAZUGA.abrirFoto('no-existe') === false; }), 'MAZUGA.abrirFoto(nombre) abre por nombre y dice false si no existe');
    await p.click('#pestana-1');
    const prim = await p.$eval('#piso-1 [data-foto]', b => b.dataset.foto);
    await p.click(`[data-foto="${prim}"]`);
    await p.keyboard.press('ArrowRight');
    const segunda = await p.$eval('#visor-img', i => i.dataset.nombre);
    ok(segunda !== prim && /^\d+ de \d+$/.test((await p.textContent('#visor-cuenta')).trim()), 'visor: las flechas pasan de foto', segunda);
    await p.keyboard.press('Escape');
    // estaciones y entorno
    await irParada(p, 'entorno', 4);
    await p.click('[data-estacion="invierno"]');
    ok(await p.$eval('[data-estacion="invierno"]', b => b.getAttribute('aria-pressed') === 'true') && await p.evaluate(() => window.MAZUGA.estado.estacion === 'invierno'), 'estaciones: el botón cambia la estación');
    depende(/en Poo el sol sale a las \d\d:\d\d y se pone a las \d\d:\d\d/.test(await p.textContent('#estacion-sol')), 'Mundo', 'estaciones: horas de sol de Poo (sol.js con MAZUGA_CONFIG)');
    const cerca = await p.$$eval('#cerca li', ls => ls.map(l => l.innerText.replace(/\s+/g, ' ')));
    depende(cerca.length >= 4 && cerca.every(c => /\d+ (min|h)/.test(c)), 'Mundo', `el entorno: sitios de data/distancias.json con minutos y distancia (${cerca.length})`, cerca[0]);
    depende(/son [\d.]+ metros: unos \d+ minutos andando/.test(await p.textContent('#a-pie')), 'Mundo', 'parada 1: metros y minutos andando de la playa, medidos (data/distancias.json, modo a pie)', await p.textContent('#a-pie'));
    // servicios y condiciones
    const serv = await p.textContent('#servicios');
    ok(/climatizada de temporada/.test(serv) && /Fechas: por confirmar/.test(serv) && /Ping-pong/.test(serv) && /Cuna y trona/.test(serv) && /25 %/.test(serv) && /15 días/.test(serv) && /AR-251-AS\s*por confirmar/.test(serv), 'servicios y condiciones: piscina de temporada (fechas por confirmar), ping-pong, cuna, 25 %, 15 días, registro por confirmar');
    // el calendario de su motor: tres estados
    await irParada(p, 'reservar', 6);
    ok(/Calendario de su motor de reservas/.test(await p.textContent('#motor-sello')) && /leído el/.test(await p.textContent('#motor-sello')), 'el calendario se presenta como el de su motor, con la fecha de lectura');
    ok(/Precios: por confirmar/.test(await p.textContent('#motor')), 'precios: por confirmar');
    const est = await p.evaluate(() => window.MAZUGA.reserva.elegir('2026-12-20', '2026-12-23'));
    const res = (await p.textContent('#cal-resumen')).replace(/\s+/g, ' ');
    const ir = new URL(await p.$eval('#cal-ir', a => a.href));
    ok(est.llegada === '2026-12-20' && est.salida === '2026-12-23' && /3 noches/.test(res) && /salen libres/.test(res), 'libre: tres noches del 20 al 23 de diciembre', res.slice(0, 100));
    ok(ir.href.startsWith('https://www.reservaonline.support/asturiaslamazuga/reservas.html?') && ir.searchParams.get('tews_fecha_ini') === '20/12/2026' && ir.searchParams.get('tews_n_noches') === '3' && await p.$eval('#cal-ir', a => a.target === '_blank' && /noopener/.test(a.rel)), 'botón a su página de reservas con las fechas (tews_fecha_ini, tews_n_noches), en pestaña nueva', ir.search);
    ok(/elige allí llegada el domingo 20 de diciembre de 2026/.test(res), 'y dice qué fechas elegir allí (getURL sin comprobar)');
    ok(await p.$$eval('.cal-dia.es-llegada, .cal-dia.es-salida', b => b.length === 2) && await p.$$eval('.cal-dia.es-entre', b => b.length === 2), 'se marcan llegada, salida y las noches de en medio');
    await p.evaluate(() => window.MAZUGA.reserva.elegir('2027-03-10', '2027-03-12'));
    ok(await p.$$eval('.cal-dia.es-a', b => b.length >= 20), '«sin abrir aún»: marzo de 2027 sale rayado (su motor dice «Ocupado» 249 días seguidos)');
    const resA = (await p.textContent('#cal-resumen')).replace(/\s+/g, ' ');
    const mailA = await p.$eval('#cal-resumen a[href^="mailto:"]', a => decodeURIComponent(a.href)).catch(() => '');
    ok(/aún no está abierta/.test(resA) && /no quiere decir que esté ocupada/.test(resA) && /^mailto:cuetomazuga@gmail\.com\?subject=Pregunta/.test(mailA) && /10 de marzo/.test(mailA), '«sin abrir aún, pregunta»: invita a preguntar, con las fechas en el correo', resA.slice(0, 90));
    // teclado en el calendario
    await p.focus('.cal-dia[tabindex="0"]');
    const f0 = await p.evaluate(() => document.activeElement.dataset.f);
    await p.keyboard.press('ArrowDown');
    ok(await p.evaluate(f0 => { const d = new Date(f0 + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); return document.activeElement.dataset.f === d.toISOString().slice(0, 10); }, f0), 'calendario: las flechas mueven el foco por días y semanas');
    // mapa: nada hasta el clic
    ok(await p.$$eval('#mapa iframe', f => f.length === 0), 'mapa: no se carga sin el clic');
    await p.click('#mapa-boton');
    ok(await p.$eval('#mapa iframe', f => f.src.includes('google.com/maps') && f.src.includes('43.4258')), 'mapa: el clic pone el mapa de Poo');
    // el pie: el emblema entero
    ok(await p.$$eval('.pie-emblema svg path', ps => ['logo-cielo', 'logo-ria', 'logo-prado', 'logo-lima', 'logo-roca'].every(c => ps.some(x => x.classList.contains(c)))), 'pie: el emblema de su rótulo entero, con sus cinco capas');
    ok(await p.evaluate(() => document.getElementById('pie').classList.contains('visto')), 'pie: el emblema está armado al llegar');
    // la pieza propia: la ría en el borde de las hojas
    ok(await p.evaluate(() => { const s = getComputedStyle(document.querySelector('#apartamentos .hoja-dentro'), '::before'); return (s.maskImage || s.webkitMaskImage || '').includes('svg'); }), 'hojas: el borde lleva la pincelada de la ría (máscara SVG)');
    // cookies y mando
    ok(await p.isVisible('#cookies'), 'aviso de cookies a la primera');
    await p.click('#cookies-ok');
    ok(await p.evaluate(() => getComputedStyle(document.getElementById('cookies')).display === 'none' && localStorage.getItem('mazuga-cookies-vistas') === '1'), 'cookies: «Entendido» lo cierra de verdad y se recuerda (mazuga-cookies-vistas)');
    ok(await p.evaluate(() => document.getElementById('mando').hidden && getComputedStyle(document.getElementById('mando')).display === 'none'), 'el mando de maqueta no sale sin ?revision');
    // foco: banda gruesa a un corte de distancia, en enlace, campo y botón
    await p.evaluate(() => scrollTo(0, 0));
    const formas = [];
    for (const sel of ['.cabecera a[href="#apartamentos"]', '#cal-personas', '#pestana-2']) {
      await p.evaluate(s => document.querySelector(s).focus({ preventScroll: false }), sel);
      await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
      await fotograma(p);
      // con movimiento reducido cada cambio dura .01 ms: se espera a que acabe antes de medir
      await p.evaluate(() => Promise.all(document.activeElement.getAnimations().map(a => a.finished)));
      formas.push(await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return { el: document.activeElement.tagName, ow: s.outlineWidth, os: s.outlineStyle, oo: s.outlineOffset }; }));
    }
    ok(formas.every(f => f.ow === '3px' && f.os === 'solid' && f.oo === '3px'), 'foco visible con su forma (banda de 3 px a un corte de 3 px) en enlace, campo y botón', JSON.stringify(formas));
    ok(errores.length === 0, 'sin errores de consola', errores.join(' | '));
    ok(fallos.length === 0, 'sin peticiones fallidas ni 404 de la web', fallos.join(' | '));
    depende(!otros.length, otros.map(deQuien).filter((x, i, a) => a.indexOf(x) === i).join('/') || '—', 'lo que tienen que entregar Mundo y Casa está en su sitio', otros.join(' | '));
    await ctx.close();
  }

  // ================= el calendario con un tramo corto ocupado y sin lectura =================
  console.log('Calendario: tramo corto «Ocupado» (lectura retocada) y sin lectura (simulador)');
  {
    // del 12 al 16 de diciembre de 2026, ocupado (5 días < 21): la regla debe pintarlo como ocupado, no como «sin abrir»
    const { ctx, p, errores } = await abrir(navegador, { viewport: { width: 1440, height: 900 } }, 'index.html' + HOY, null,
      h => h.replace(/("estado":")([LAO]+)/, (m, a, e) => a + e.slice(0, 3) + 'OOOOO' + e.slice(8)));
    await irParada(p, 'reservar', 6);
    ok(await p.$$eval('.cal-dia.es-o', b => b.length === 5), 'ocupado: los cinco días del tramo corto salen ocupados');
    await p.evaluate(() => window.MAZUGA.reserva.elegir('2026-12-14'));
    ok(/está ocupada/.test(await p.textContent('#cal-resumen')) && !(await p.evaluate(() => window.MAZUGA.reserva.estado().llegada)), 'ocupado: no se puede llegar un día ocupado');
    const r = await p.evaluate(() => window.MAZUGA.reserva.elegir('2026-12-10', '2026-12-18'));
    ok(!r.salida && /noches ocupadas/.test(await p.textContent('#cal-resumen')), 'ocupado: no se puede cruzar un tramo ocupado');
    ok(errores.length === 0, 'sin errores de consola', errores.join(' | '));
    await ctx.close();
    const s = await abrir(navegador, { viewport: { width: 1440, height: 900 } }, 'index.html' + HOY, null, h => h.replace(/<script type="application\/json" id="datos-reserva">[\s\S]*?<\/script>/, ''));
    ok(/Simulación/.test(await s.p.textContent('#motor-sello')) && await s.p.$$eval('.cal-dia', b => b.length > 20), 'sin lectura: monta el simulador y lo dice («Simulación»)');
    ok(s.errores.length === 0, 'sin errores de consola', s.errores.join(' | '));
    await s.ctx.close();
  }

  // ================= con ?revision: el mando =================
  console.log('Escritorio con ?revision (mando de maqueta)');
  {
    const { ctx, p, errores } = await abrir(navegador, { viewport: { width: 1440, height: 900 } }, 'index.html?revision&fecha=2026-12-10');
    ok(await p.isVisible('#cookies') && !(await p.isVisible('#mando')), 'el mando se aparta mientras está el aviso de cookies');
    await p.click('#cookies-ok');
    ok(await p.isVisible('#mando'), 'y aparece al cerrarlo');
    const color = () => p.$eval('.hero-abajo .boton--acento', b => getComputedStyle(b).backgroundColor);
    const ria = await color();
    await p.click('[data-paleta="revoco"]'); const revoco = await color();
    await p.click('[data-paleta="prado"]'); const prado = await color();
    ok(new Set([ria, revoco, prado]).size === 3, 'las tres paletas cambian el color computado del botón', `${ria} · ${revoco} · ${prado}`);
    ok(await p.$eval('[data-paleta="prado"]', b => b.getAttribute('aria-pressed') === 'true') && await p.evaluate(() => localStorage.getItem('mazuga-paleta') === 'prado'), 'paleta: aria-pressed y localStorage');
    await p.click('[data-densidad="sobria"]');
    const sob = await p.evaluate(() => ({ cl: document.documentElement.classList.contains('sobria'), diario: getComputedStyle(document.getElementById('diario')).display, borde: getComputedStyle(document.querySelector('.hoja-dentro'), '::before').display, estado: window.MAZUGA.estado.sobria }));
    ok(sob.cl && sob.diario !== 'none' && sob.borde === 'none' && sob.estado === true, 'sobria: entra la tira de datos y se quita la pincelada', JSON.stringify(sob));
    await p.reload({ waitUntil: 'load' });
    ok(await p.evaluate(() => document.documentElement.classList.contains('sobria') && document.documentElement.classList.contains('paleta-prado')), 'al recargar, versión y paleta guardadas se aplican antes de pintar');
    await p.click('[data-densidad="paseo"]'); await p.click('[data-paleta="ria"]');
    await p.waitForFunction(c => getComputedStyle(document.querySelector('.hero-abajo .boton--acento')).backgroundColor === c, ria, { timeout: 2000 }).catch(() => {});
    ok(await p.evaluate(() => !document.documentElement.classList.contains('sobria') && !document.documentElement.classList.contains('paleta-prado')) && await color() === ria, 'se puede volver a Paseo y Ría');
    ok(errores.length === 0, 'sin errores de consola', errores.join(' | '));
    await ctx.close();
  }

  // ================= móvil =================
  async function desbordes(p) {
    const alto = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto; y += 700) {
      await p.evaluate(y => scrollTo(0, y), y); await fotograma(p);
      const r = await p.evaluate(() => {
        const W = innerWidth, malos = [];
        const enScroll = el => { for (let e = el.parentElement; e; e = e.parentElement) { if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(e).overflowX)) return true; } return false; };
        for (const el of document.querySelectorAll('main *, .pie *, .cabecera *, .hora, .cookies, .diario')) {
          const r = el.getBoundingClientRect();
          if (!r.width || getComputedStyle(el).visibility === 'hidden') continue;
          if ((r.right > W + 1 || r.left < -1) && !enScroll(el) && !el.closest('.menu')) malos.push(el.tagName + '.' + el.className + ' ' + Math.round(r.left) + '…' + Math.round(r.right));
        }
        return { iw: innerWidth, sw: document.documentElement.scrollWidth, malos: malos.slice(0, 4) };
      });
      if (r.malos.length || r.sw > r.iw) return { y, ...r };
    }
    return null;
  }
  console.log('Móvil 390×844 (táctil, movimiento reducido, sin WebGL)');
  {
    const { ctx, p, errores, fallos } = await abrir(navegador, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await p.waitForSelector('#plan-b svg path', { timeout: 5000 }).catch(() => {});
    const peor = await desbordes(p);
    ok(!peor, 'sin desborde horizontal a 390 px en toda la página', peor ? JSON.stringify(peor) : '');
    for (const t of ['3', '0']) { await p.evaluate(t => window.MAZUGA.verApartamento(t), t); }
    const peor2 = await desbordes(p);
    ok(!peor2, 'tampoco con otra pestaña abierta (Fuera)', peor2 ? JSON.stringify(peor2) : '');
    // menú móvil
    await p.evaluate(() => scrollTo(0, 1200)); await fotograma(p);
    await p.tap('#menu-boton');
    await p.waitForFunction(() => document.getElementById('menu').classList.contains('abierto'), null, { timeout: 2000 }).catch(() => {});
    await fotograma(p);
    const rect = await p.$eval('#menu', m => { const r = m.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height), vis: getComputedStyle(m).visibility }; });
    ok(rect.top >= -1 && rect.h >= 800 && rect.vis === 'visible' && await p.$eval('#menu-boton', b => b.getAttribute('aria-expanded') === 'true'), 'menú móvil: abierto cubre la pantalla (aria-expanded)', JSON.stringify(rect));
    await p.tap('#menu-boton');
    ok(await p.evaluate(() => document.getElementById('menu-boton').getAttribute('aria-expanded') === 'false'), 'el menú se cierra');
    // gesto táctil: deslizar en el visor pasa de foto
    await p.evaluate(() => window.MAZUGA.verApartamento(1));
    const primera = await p.$eval('#piso-1 [data-foto]', b => b.dataset.foto);
    await p.tap(`[data-foto="${primera}"]`);
    await p.waitForFunction(() => document.getElementById('visor').open, null, { timeout: 2000 }).catch(() => {});
    await p.evaluate(() => {
      const v = document.getElementById('visor'), o = { bubbles: true, pointerType: 'touch', isPrimary: true, pointerId: 7 };
      v.dispatchEvent(new PointerEvent('pointerdown', { ...o, clientX: 300, clientY: 400 }));
      v.dispatchEvent(new PointerEvent('pointerup', { ...o, clientX: 120, clientY: 410 }));
    });
    ok(await p.$eval('#visor-img', (i, n) => i.dataset.nombre !== n, primera), 'gesto táctil: deslizar en el visor pasa a la siguiente foto');
    await p.keyboard.press('Escape');
    ok(errores.length === 0, 'sin errores de consola', errores.join(' | '));
    ok(fallos.length === 0, 'sin peticiones fallidas', fallos.join(' | '));
    await ctx.close();
  }
  console.log('Móvil 390×844 con ?revision, versión sobria');
  {
    const { ctx, p, errores } = await abrir(navegador, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'index.html?revision&fecha=2026-12-10',
      () => { try { localStorage.setItem('mazuga-cookies-vistas', '1'); localStorage.setItem('mazuga-densidad', 'sobria'); } catch (e) {} });
    ok(await p.evaluate(() => document.documentElement.classList.contains('sobria')), 'sobria guardada se aplica en el móvil');
    const peor = await desbordes(p);
    ok(!peor, 'sobria: sin desborde horizontal a 390 px', peor ? JSON.stringify(peor) : '');
    ok(errores.length === 0, 'sin errores de consola', errores.join(' | '));
    await ctx.close();
  }

  // ================= otras páginas =================
  console.log('Páginas legales y 404');
  {
    const ctx = await navegador.newContext({ deviceScaleFactor: 1, reducedMotion: 'reduce', viewport: { width: 390, height: 844 } });
    await ctx.route(u => !u.href.startsWith(URL_), r => r.abort());
    for (const f of LEGALES) {
      const p = await ctx.newPage(); const err = [], fallos = [];
      p.on('pageerror', e => err.push(String(e)));
      p.on('response', r => { if (r.status() >= 400) fallos.push(r.url()); });
      const r = await p.goto(URL_ + f, { waitUntil: 'load' });
      const d = await p.evaluate(() => ({
        noindex: document.querySelector('meta[name="robots"]').content.includes('noindex'),
        h1: !!document.querySelector('h1'), texto: document.body.innerText,
        sw: document.documentElement.scrollWidth, iw: innerWidth,
        enlaces: [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:|tel:|#)/.test(h)),
      }));
      const rotos = d.enlaces.filter(h => { const q = h.split(/[?#]/)[0]; return q && q !== './' && !fs.existsSync(path.join(RAIZ, q)); });
      ok(r.status() === 200 && d.noindex && d.h1 && !err.length && !fallos.length && d.sw <= d.iw && !rotos.length && !/[—–]/.test(d.texto), `${f}: carga, noindex, título, sin errores, sin desborde, sin rayas, enlaces internos bien`, [...err, ...fallos, ...rotos].join(' '));
      if (f === 'aviso-legal.html') ok(/Cueto Mazuga, S\.L\./.test(d.texto) && /B74032061/.test(d.texto) && /Carretera de La Playa s\/n, 33509 Poo de Llanes/.test(d.texto) && /AR-251-AS\s*por confirmar/.test(d.texto), 'aviso legal: Cueto Mazuga, S.L., CIF, domicilio y registro AR-251-AS por confirmar');
      if (f === 'cookies.html') ok(/mazuga-cookies-vistas/.test(d.texto), 'cookies: nombra la clave de verdad (mazuga-cookies-vistas)');
      if (f === 'privacidad.html') ok(/Cueto Mazuga, S\.L\./.test(d.texto) && /aepd/i.test(d.texto), 'privacidad: responsable y la AEPD');
      await p.close();
    }
    await ctx.close();
  }
} finally {
  await navegador.close();
  servidor.close();
}
console.log(`\n${bien} bien · ${mal} mal${esperas.length ? ` · ${esperas.length} a la espera de otro agente` : ''}`);
for (const e of esperas) console.log('  ⧗', e);
process.exit(mal ? 1 : 0);
