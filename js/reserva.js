/* ------------------------------------------------------------------
   Apartamentos La Mazuga · reserva.js · «Elige las fechas»
   El calendario REAL de su motor de reservas (MrPlan, id_casa 582439),
   leído con una sola petición (scripts/disponibilidad.mjs →
   data/disponibilidad.json → <script id="datos-reserva"> en línea).
   Es el del alojamiento entero: los seis apartamentos juntos.
   TRES ESTADOS (decisión 4 del ENCARGO; regla en README.md):
     L  libre;
     A  «sin abrir aún, pregunta»: su motor marca «Ocupado» 21 días
        seguidos o más (del 25 feb al 31 oct de 2027 en la lectura del
        9 dic 2026): casi seguro, fechas que aún no han abierto;
     O  ocupado: tramos de menos de 21 días.
   Al elegir llegada y salida: su página de reservas (con las fechas en
   la dirección, `tews_fecha_ini` y `tews_n_noches`, que su widget dice
   leer; sin comprobar en pantalla, así que se dicen también), y el
   teléfono y el correo con las fechas escritas. Esta web no envía ni
   guarda nada. Sin lectura: un simulador, marcado como tal.
   Precios: por confirmar (su motor solo los da al buscar).
   MAZUGA.reserva → { estado(), elegir(llegada, salida) } (para pruebas)
   ------------------------------------------------------------------ */
(function () {
  'use strict';
  const C = window.MAZUGA_CONFIG || {};
  const A = (window.MAZUGA = window.MAZUGA || {});
  const caja = document.getElementById('motor-cal'), sello = document.getElementById('motor-sello');
  if (!caja) return;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIA = 864e5;
  const utc = iso => { const p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); };
  const isoDe = t => { const d = new Date(t); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); };
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const dmy = t => { const d = new Date(t); return String(d.getUTCDate()).padStart(2, '0') + '/' + String(d.getUTCMonth() + 1).padStart(2, '0') + '/' + d.getUTCFullYear(); };
  const fechaLarga = t => { const d = new Date(t); return DIAS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()] + ' de ' + d.getUTCFullYear(); };
  const fechaCorta = t => { const d = new Date(t); return d.getUTCDate() + ' de ' + MESES[d.getUTCMonth()]; };

  // hoy, en Madrid (la fecha de prueba ?fecha=AAAA-MM-DD también vale aquí)
  const q = new URLSearchParams(location.search), fq = /^(\d{4})-(\d{2})-(\d{2})$/.exec(q.get('fecha') || '');
  const madrid = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const hoy = fq ? utc(fq[0]) : utc(madrid);

  // la lectura; sin ella, el simulador (todo libre, y dicho)
  let P = null;
  try { P = JSON.parse(document.getElementById('datos-reserva').textContent).dispo; } catch (e) { P = null; }
  const simulado = !(P && P.estado && P.dias && P.desde);
  if (simulado) P = { desde: isoDe(hoy), dias: 365, estado: 'L'.repeat(365), leido: null };
  const t0 = utc(P.desde), N = P.dias, ultimo = t0 + (N - 1) * DIA;
  const idx = t => Math.round((t - t0) / DIA);
  const est = t => { const i = idx(t); return i >= 0 && i < N ? P.estado.charAt(i) : '-'; };

  if (simulado) {
    sello.classList.add('es-simulador');
    sello.innerHTML = '<b>Simulación.</b> No se ha podido leer el calendario de su motor: aquí todos los días salen libres y no significan nada. Las fechas reales, en su página de reservas o por teléfono.';
  } else {
    const l = new Date(P.leido);
    const cuando = l.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' }) + ' a las ' + l.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
    sello.innerHTML = '<b>Calendario de su motor de reservas</b>, leído el <time datetime="' + esc(P.leido) + '">' + cuando + '</time>. Es el del alojamiento entero, los seis apartamentos juntos; puede haber cambiado y lo confirma su motor al reservar.';
  }

  const respaldo = caja.innerHTML;
  const S = { mes: 0, llegada: null, salida: null, error: '', foco: null };
  const primerMes = () => { const d = new Date(Math.max(hoy, t0)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
  const ultimoMes = () => { const d = new Date(ultimo); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); };
  const masMes = (t, n) => { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1); };
  S.mes = primerMes();

  caja.innerHTML =
    '<div class="cal-nav"><button type="button" id="cal-ant" aria-label="Mes anterior"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-izquierda"/></svg></button>' +
    '<p id="cal-mes" aria-live="polite"></p>' +
    '<button type="button" id="cal-sig" aria-label="Mes siguiente"><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-derecha"/></svg></button></div>' +
    '<div class="cal-rejilla" id="cal-rejilla"></div>' +
    '<ul class="cal-leyenda" aria-hidden="true"><li><i class="l"></i>Libre</li><li><i class="a"></i>Sin abrir aún: pregunta</li><li><i class="o"></i>Ocupado</li></ul>' +
    '<div class="cal-personas"><label for="cal-personas">Personas</label> <select id="cal-personas">' + [1, 2, 3, 4, 5, 6].map(n => '<option' + (n === 2 ? ' selected' : '') + '>' + n + '</option>').join('') + '<option value="mas">Más de 6</option></select></div>' +
    '<div class="cal-resumen" id="cal-resumen" aria-live="polite"></div>';
  caja.classList.add('es-montado');
  const rejilla = caja.querySelector('#cal-rejilla'), resumen = caja.querySelector('#cal-resumen'), rotMes = caja.querySelector('#cal-mes');
  const ant = caja.querySelector('#cal-ant'), sig = caja.querySelector('#cal-sig'), personas = caja.querySelector('#cal-personas');

  function pintarMes(conFoco) {
    const d = new Date(S.mes), anio = d.getUTCFullYear(), mes = d.getUTCMonth(), n = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
    rotMes.textContent = MESES[mes] + ' de ' + anio;
    let h = '';
    ['L', 'M', 'X', 'J', 'V', 'S', 'D'].forEach(x => { h += '<span class="cal-sem" aria-hidden="true">' + x + '</span>'; });
    for (let k = 0, hueco = (d.getUTCDay() + 6) % 7; k < hueco; k++) h += '<span></span>';
    for (let dia = 1; dia <= n; dia++) {
      const t = Date.UTC(anio, mes, dia), e = est(t);
      let cl = 'cal-dia', eti = fechaLarga(t);
      if (t < hoy) { cl += ' es-pasado'; eti += ': ya pasó'; }
      else if (e === '-') { cl += ' es-no'; eti += ': fuera de lo que enseña su motor'; }
      else if (e === 'L') eti += ': libre';
      else if (e === 'A') { cl += ' es-a'; eti += ': sin abrir aún en su motor, pregunta'; }
      else { cl += ' es-o'; eti += ': ocupado'; }
      if (S.llegada === t) { cl += ' es-llegada'; eti += '. Llegada'; }
      if (S.salida === t) { cl += ' es-salida'; eti += '. Salida'; }
      if (S.llegada && S.salida && t > S.llegada && t < S.salida) cl += ' es-entre';
      h += '<button type="button" class="' + cl + '" data-f="' + isoDe(t) + '" tabindex="-1" aria-label="' + esc(eti) + '"' + (S.llegada === t || S.salida === t ? ' aria-pressed="true"' : '') + '>' + dia + '</button>';
    }
    rejilla.innerHTML = h;
    ant.disabled = S.mes <= primerMes();
    sig.disabled = masMes(S.mes, 1) > ultimoMes();
    const b = (S.foco && rejilla.querySelector('[data-f="' + S.foco + '"]')) || rejilla.querySelector('.cal-dia:not(.es-pasado):not(.es-no)') || rejilla.querySelector('.cal-dia');
    if (b) { b.tabIndex = 0; S.foco = b.dataset.f; if (conFoco) b.focus({ preventScroll: true }); }
    pintarResumen();
  }

  function enlaceMotor() {
    const n = Math.round((S.salida - S.llegada) / DIA);
    return (C.motor || 'https://www.reservaonline.support/asturiaslamazuga/reservas.html') + '?tews_fecha_ini=' + encodeURIComponent(dmy(S.llegada)) + '&tews_n_noches=' + n;
  }
  function correo(pregunta) {
    const p = personas.value === 'mas' ? 'más de 6' : personas.value;
    const asunto = (pregunta ? 'Pregunta por fechas: ' : 'Reserva: ') + fechaCorta(S.llegada) + ' a ' + fechaCorta(S.salida);
    const cuerpo = 'Hola:\n\n' + (pregunta ? '¿Tenéis algún apartamento libre' : 'Querría reservar un apartamento') + ' con llegada el ' + fechaLarga(S.llegada) + ' y salida el ' + fechaLarga(S.salida) + ', para ' + p + (p === '1' ? ' persona' : ' personas') + '.\n\nGracias.';
    return 'mailto:' + (C.email || 'cuetomazuga@gmail.com') + '?subject=' + encodeURIComponent(asunto) + '&body=' + encodeURIComponent(cuerpo);
  }
  function pintarResumen() {
    let h = '';
    if (S.error) h += '<p class="es-error">' + esc(S.error) + '</p>';
    const tel = '<a class="cal-enlace" href="tel:' + esc(C.telefonoEnlace || '+34985401330') + '">' + esc(C.telefono || '985 401 330') + '</a>';
    if (S.llegada && S.salida) {
      const n = Math.round((S.salida - S.llegada) / DIA);
      let sinAbrir = false;
      for (let t = S.llegada; t < S.salida; t += DIA) if (est(t) === 'A') sinAbrir = true;
      h += '<p class="cal-grande">' + n + ' ' + (n === 1 ? 'noche' : 'noches') + ', del ' + fechaCorta(S.llegada) + ' al ' + fechaCorta(S.salida) + '</p>';
      if (simulado) {
        h += '<p>Es una simulación: mira esas fechas en su página de reservas o pregunta.</p>';
      } else if (sinAbrir) {
        h += '<p>Alguna de esas noches aún no está abierta en su motor: no quiere decir que esté ocupada. Pregunta por teléfono (' + tel + ') o por correo.</p>' +
          '<div class="cal-acciones"><a class="boton boton--acento" href="' + esc(correo(true)) + '">Preguntar por correo<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-correo"/></svg></a></div>';
      } else {
        h += '<p>Esas noches salen libres en su motor.' + (personas.value === 'mas' ? ' Para más de 6 personas hacen falta dos apartamentos: mejor llamar.' : '') + '</p>' +
          '<div class="cal-acciones"><a class="boton boton--acento" id="cal-ir" href="' + esc(enlaceMotor()) + '" target="_blank" rel="noopener">Reservar en su página<span class="visual-oculto"> (se abre en otra pestaña)</span><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-fuera"/></svg></a>' +
          '<a class="cal-enlace" href="' + esc(correo(false)) + '">o por correo</a></div>' +
          '<p class="cal-fino">Se abre su página de reservas con las fechas en la dirección. Si no salen puestas, elige allí llegada el <b>' + fechaLarga(S.llegada) + '</b> y ' + n + ' ' + (n === 1 ? 'noche' : 'noches') + ' (salida el <b>' + fechaLarga(S.salida) + '</b>). Allí ves los apartamentos libres y el precio.</p>';
      }
      if (simulado) h += '<div class="cal-acciones"><a class="boton boton--acento" href="' + esc(C.motor || '#') + '" target="_blank" rel="noopener">Ir a su página de reservas<svg class="ico" aria-hidden="true" focusable="false"><use href="#i-fuera"/></svg></a></div>';
      h += '<button type="button" class="cal-limpiar" id="cal-limpiar">Cambiar las fechas</button>';
    } else if (S.llegada) {
      h += '<p>Llegada el <b>' + fechaLarga(S.llegada) + '</b>. Ahora, el día de salida.</p><button type="button" class="cal-limpiar" id="cal-limpiar">Empezar de nuevo</button>';
    } else {
      h += '<p>Elige el día de llegada. Los días rayados aún no están abiertos en su motor: se puede preguntar por ellos.</p>';
    }
    resumen.innerHTML = h;
  }
  function tocar(t) {
    S.error = '';
    const e = est(t);
    if (!S.llegada || S.salida || t <= S.llegada) {
      if (t < hoy || e === '-' ) return pintarMes(true);
      if (e === 'O') { S.error = 'Esa noche está ocupada en su motor: elige otro día de llegada.'; S.llegada = S.salida = null; return pintarMes(true); }
      S.llegada = t; S.salida = null;
    } else {
      let ocupada = false;
      for (let x = S.llegada; x < t; x += DIA) if (est(x) === 'O' || est(x) === '-') ocupada = true;
      if (ocupada) S.error = 'Entre esas fechas hay noches ocupadas: prueba otra salida.';
      else if ((t - S.llegada) / DIA > 30) S.error = 'Para más de 30 noches, mejor llamar.';
      else S.salida = t;
    }
    pintarMes(true);
  }
  caja.addEventListener('click', e => {
    const d = e.target.closest('.cal-dia');
    if (d) { S.foco = d.dataset.f; tocar(utc(d.dataset.f)); return; }
    if (e.target.closest('#cal-ant') && !ant.disabled) { S.mes = masMes(S.mes, -1); S.foco = null; pintarMes(); return; }
    if (e.target.closest('#cal-sig') && !sig.disabled) { S.mes = masMes(S.mes, 1); S.foco = null; pintarMes(); return; }
    if (e.target.closest('#cal-limpiar')) { S.llegada = S.salida = null; S.error = ''; pintarMes(true); }
  });
  personas.addEventListener('change', pintarResumen);
  // teclado: flechas por días y semanas (cambia de mes si hace falta)
  rejilla.addEventListener('keydown', e => {
    const d = e.target.closest('.cal-dia');
    if (!d) return;
    const paso = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!paso) return;
    e.preventDefault();
    const t = utc(d.dataset.f) + paso * DIA;
    if (t < Math.max(hoy, t0) || t > ultimo) return;
    const iso = isoDe(t);
    if (!rejilla.querySelector('[data-f="' + iso + '"]')) S.mes = masMes(S.mes, paso > 0 ? 1 : -1);
    S.foco = iso; pintarMes(true);
  });

  A.reserva = {
    estado: () => ({ simulado, llegada: S.llegada ? isoDe(S.llegada) : null, salida: S.salida ? isoDe(S.salida) : null, error: S.error, mes: isoDe(S.mes), leido: P.leido }),
    elegir(a, b) { S.llegada = S.salida = null; S.mes = Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, 1); tocar(utc(a)); if (b) tocar(utc(b)); return A.reserva.estado(); },
    respaldo,
  };
  pintarMes(false);
})();
