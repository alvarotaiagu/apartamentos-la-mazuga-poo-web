/* UNA carga de su página de reservas (MrPlan) con fechas en la dirección, para saber si su widget en modo «getURL» las
   acepta y, si al cargar busca solo (autoload), leer los precios de esa búsqueda. Solo lectura: no se pulsa nada, no se
   rellena nada, no se reserva. Se ejecutó UNA vez (2026-12-09); no hace falta repetirla.
   Uso: node scripts/motor-una-carga.mjs   → ref/raw/web-motor-carga.json (peticiones al motor, lo que pasó y el texto) */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = 'https://www.reservaonline.support/asturiaslamazuga/reservas.html?tews_fecha_ini=15/12/2026&tews_n_noches=2&tews_autoload=1';
const nav = await chromium.launch();
const sal = { url: URL_, cuando: new Date().toISOString(), peticiones: [], respuestas: {} };
try {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, locale: 'es-ES' });
  const p = await ctx.newPage();
  p.on('request', q => { if (/mrplan|reservaonline/.test(q.url())) sal.peticiones.push({ m: q.method(), u: q.url().slice(0, 600), post: (q.postData() || '').slice(0, 1500) }); });
  p.on('response', async r => {
    const u = r.url();
    if (/TExpReverseInc|accion\.|ajax|buscar|Disponib/i.test(u) && !/\.(css|js|png|jpg|gif|svg|woff)/.test(u)) {
      try { sal.respuestas[u.slice(0, 200) + ' #' + Object.keys(sal.respuestas).length] = (await r.text()).slice(0, 60000); } catch (e) {}
    }
  });
  await p.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForLoadState('networkidle', { timeout: 40000 }).catch(() => {});
  await p.waitForTimeout(4000);
  sal.texto = (await p.evaluate(() => document.body.innerText)).slice(0, 20000);
  sal.campos = await p.evaluate(() => [...document.querySelectorAll('input')].filter(i => i.value && /fecha|noche|date/i.test(i.name + i.id)).map(i => `${i.name || i.id}=${i.value}`));
  sal.euros = (sal.texto.match(/[^\n]{0,80}\d+[.,]?\d*\s?€[^\n]{0,40}/g) || []).slice(0, 40);
} finally { await nav.close(); }
fs.writeFileSync(path.join(RAIZ, 'ref/raw/web-motor-carga.json'), JSON.stringify(sal, null, 1));
console.log('peticiones al motor:', sal.peticiones.length);
console.log('campos de fecha en la página:', sal.campos);
console.log('líneas con €:', sal.euros);
