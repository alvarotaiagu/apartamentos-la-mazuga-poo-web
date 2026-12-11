# Apartamentos La Mazuga · «De la playa a La Mazuga»

Propuesta de web (sin encargar, sin publicar) para **Apartamentos La Mazuga**, de **Cueto Mazuga, S.L.**, en Poo de Llanes
(Asturias): seis apartamentos de 1, 2 y 3 dormitorios, con jardín y piscina, a cinco minutos a pie de la playa de Poo.
Una sola página (`index.html`), legales y 404. Solo castellano, tuteo, `noindex, nofollow` en todo.

Los datos salen de `ref/DATOS-MAZUGA.md` (sus dos webs, su motor MrPlan, su aviso legal); lo que no consta va como
«por confirmar» en la página y en `PENDIENTES.md`. Hecha por tres agentes: **Web** (esta parte: HTML, CSS, `main.js`,
`reserva.js`, fotos, legales, pruebas), **Mundo** (`js/mundo/`, terreno, raíl, cielo, plan B; ver `MUNDO.md`) y **Casa**
(los dos bloques en 3D, el fundido con la foto, «La casa por dentro»; ver `CASA.md`).

## Verla en local

```
cd apartamentos-la-mazuga-poo-web
python -m http.server 9011        (o cualquier servidor estático)
http://localhost:9011/
```

| En la dirección | Qué hace |
|---|---|
| `?revision` | saca el **mando de maqueta**: versión (Paseo / Sobria) y color (Ría / Revoco / Prado) |
| `?sin-3d` | fuerza el plan B 2D (también con «reducir movimiento», ahorro de datos o sin WebGL2) |
| `?ligera` | versión ligera del 3D, para comparar |
| `?cargando` | (en local o con `?revision`) deja la página quieta en «Cargando la costa en 3D · 64 %» sin pedir el 3D: para ver el aviso de carga (y para `comprobar-pintado.mjs`, que lo recorre solo por el `<meta name="comprobar-pintado">`) |
| `?fecha=AAAA-MM-DD`, `?hora=HH:MM` | el «hoy» y la hora del sol y la luna (y del calendario) |
| `?fps` | contador de fotogramas del 3D |

## El concepto

La web es un paseo: **de la playa de Poo a la puerta**, con la cámara sobre un raíl y el sol y la luna reales de Poo a
la hora de cada parada (la noche llega al reservar). El mundo está fijo detrás; el texto va encima, y en las paradas de
leer, una hoja de losa clara lo tapa.

| s | Parada | En la página |
|---|---|---|
| 0 | Portada | El nombre arriba (en el cielo), el conjunto en medio (lo pone el mundo), abajo la entradilla y «Reservar» |
| 1 | De la playa a casa | Dos rótulos por el camino: la ría del Vallina y las xanas de la Pedrota; luego el viejo camino, la roca de La Mazuga y los metros y minutos andando (de `data/distancias.json`) |
| 1→2 | La llegada | 2003, diseño tradicional asturiano, tres plantas, dos apartamentos por planta (el conjunto se levanta detrás) |
| 2 | La foto | El 3D se funde en una foto suya (la de `data/casa-foto.json`): «Así es, de día» |
| 3 | Los apartamentos | Hoja: «La casa por dentro» (de Casa, con su aviso) y la galería, una pestaña por apartamento |
| 4 | El entorno | Estaciones, horas de sol de Poo y lo que hay cerca |
| 5 | Servicios | Hoja a un lado: servicios con icono, condiciones; luego las dos opiniones |
| 6 | Reservar | De noche: el calendario de su motor, teléfono, correo y mapa bajo clic |
| pie | | La frase, el emblema de su rótulo armado y lo legal |

Los textos dicen «los apartamentos»: ni «los doce» ni que los dos bloques sean suyos. La web **no dice cuál de los dos
bloques es el suyo** (ningún rótulo ni resalte sobre uno; el dato `bloqueCliente` de `data/conjunto.json` es de Casa).

## El sistema visual

- **Color, medido en lo suyo.** El acento es la ría de su rótulo (`#026cda`, OKLCH h 255). La tinta y la noche salen de
  la roca del rótulo (`#69756f`, oscurecida); la losa de las hojas, de la sillería gris de la fachada (`#bbb8ba`, en frío:
  nada de crema). El revoco al sol (`#e3a089`), el prado (`#78823a`) y el cielo (`#84b3e8`) se quedan en el mundo y en el
  emblema. Medidas: `scripts/logo.py` (rótulo, `ref/raw/web-logo-paleta.json`) y la foto `mrplan/hab1-10`.
- **El mando** rota el matiz con la misma luz y croma: **Ría** h 255 (la de serie), **Revoco** h 32, **Prado** h 135.
  `node scripts/paleta.mjs` comprueba WCAG y APCA de los pares de texto en las tres (todo en verde; en Prado el acento cae
  un poco fuera de sRGB y el navegador lo recorta, ya contado).
- **Letras**: Bricolage Grotesque (OFL, autoalojada por `scripts/fuentes.py`; ejes de peso, ancho y tamaño óptico). No
  sale en ninguna de las últimas diez webs (ni la Anek Latin de C'Ambrosio ni la Archivo de Llanes).
- **Esquinas**: píldora en todo lo que se pulsa (botones, pestañas, días del calendario); 14 px en los paneles (motor,
  aviso de cookies, mando, «La casa por dentro»); 6 px en las fotos.
- **La pieza propia: la ría de su rótulo.** En el rótulo, cada banda de color (cielo, ría, prado) va separada de la
  siguiente por un corte blanco a pincel. El borde de cada hoja es eso: una pincelada ondulada en el acento, un corte por
  el que se ve el mundo y la losa que sube en ola (`--ria-trazo` y `--ria-ola`, máscaras SVG). El foco de teclado es la
  misma idea: una banda de 3 px a un corte de 3 px.
- **El objeto completo**: el pie arma el emblema entero de su rótulo (cielo, ría, prado, lima y roca), cada capa entrando
  desde su lado, sobre una placa blanca. Con movimiento reducido o en Sobria, ya armado.
- **Su rótulo** va en vector en la cabecera (`img/logo.svg`, redibujado de `logo.png` de su motor con `scripts/logo.py`;
  «APARTAMENTOS», con letras de Bricolage puestas en su sitio) sobre una placa blanca, como en su motor: sus letras grises
  no se leen ni sobre el cielo ni de noche.
- `node ../plantillas-negocios-web/scripts/repeticion.mjs .` (2026-12-09): usa **ninguna** de las seis piezas del kit
  que dominan; repite 0 (tope 2).

## Reservas: su motor real y la regla de los tres estados

`scripts/disponibilidad.mjs` lee **con una sola petición GET** el calendario de su motor (MrPlan, `id_casa=582439`; receta
de La Laguna), lo guarda en `data/disponibilidad.json` y lo **incrusta en `index.html`** (`<script id="datos-reserva">`,
entre `<!-- DISPONIBILIDAD -->`): el calendario se pinta sin pedir nada. `--raw <fichero>` lo rehace sin red.

Su motor da el estado del alojamiento entero (los seis juntos), día a día. La web enseña **tres estados**:

| Estado | Regla | En el calendario |
|---|---|---|
| **Libre** | «Libre» (o «semiocupado») en su motor | se elige; botón a su página de reservas |
| **Sin abrir aún, pregunta** | «Ocupado» **21 días seguidos o más** | rayado; se puede elegir y la web invita a preguntar por teléfono o correo |
| **Ocupado** | «Ocupado» **menos de 21 días seguidos** | tachado; no se puede elegir ni cruzar |

Por qué: en la lectura del 9 de diciembre de 2026 su motor marca «Ocupado» del 25 de febrero al 31 de octubre de 2027
(249 días seguidos) y dos tramos de 22 y 27 días en enero y febrero. Eso no parece ocupación: casi seguro son fechas que aún
no han abierto. En esa lectura no hay ningún tramo corto: el estado «ocupado» está hecho y probado con una lectura retocada
(`verificar.mjs`), pero hoy no sale.

- **El botón** lleva a su página de reservas (`reservaonline.support/asturiaslamazuga/reservas.html`) con las fechas en la
  dirección (`tews_fecha_ini=dd/mm/aaaa&tews_n_noches=N`), que su widget dice leer (`w_param="getURL"`). **Sin comprobar en
  pantalla**: la única carga permitida (`scripts/motor-una-carga.mjs`, `ref/raw/web-motor-carga.json`) no pintó el widget.
  Por eso el texto dice también qué fechas elegir allí.
- **Precios: por confirmar.** No se ha hecho ninguna búsqueda que los dé.
- Teléfono y correo, con las fechas y las personas escritas en el correo. Sin WhatsApp (no consta).
- Sin lectura, `js/reserva.js` monta un simulador y lo dice («Simulación»).

## Las fotos

`scripts/fotos.mjs` saca 53 fotos de galería y la de la parada 2, **solo** de `ref/origen/mrplan/` y
`ref/origen/wordpress/` (ninguna de EuroWeb: llevan marca de agua y un aviso que lo prohíbe). Corrige sin inventar: balance
de grises parcial, niveles y un enfoque suave. AVIF, WebP y JPEG a 800 y al mayor ancho que no esté ampliado (se mide la
nitidez: laplaciano entero frente a media resolución). Las de su motor son 1600 × 1200 ampliadas por su servidor: blandas.
Hay que pedir los originales.

- `data/fotos.json` es la lista única (galería y visor). `scripts/galeria.mjs` la monta en `index.html` (entre
  `<!-- fotos:N -->`), pone la de la parada 2 diferida (entre `<!-- FACHADA -->`) y copia el emblema al pie.
- **Qué número es cada apartamento en las fotos sale del orden de su motor** (hab2 = nº 1 … hab7 = nº 6): cuadra con las
  buhardillas (5 y 6), el balcón de hierro (3) y las puertas al jardín (1), pero está **por confirmar** y lo dice la página.
- El visor abre **por nombre**: `MAZUGA.abrirFoto(nombre, desde)` (lo usa `js/dentro.js`); `MAZUGA.verApartamento(n)`
  enseña la pestaña de un apartamento (1 a 6; 0 = «Fuera»). Flechas, Escape y deslizar con el dedo.

## Contrato con Mundo y Casa (lo de Web)

- `main.js` emite `mazuga:recorrido` (`{ s }`, de 0 a 6), `mazuga:estacion` y `mazuga:densidad`; escucha `mazuga:3d` y
  `mazuga:sin-3d`. `window.MAZUGA.estado = { s, estacion, sobria }`.
- Huecos en el HTML: `#mundo` con `#plan-b`, `#foto-casa .foto-hueco` (la foto de `data/fotos.json` → `fachada`, con el
  aspecto `--fa` de `data/casa-foto.json`; `--foto` la pone el scroll y `--foto-3d` el 3D), `.mundo-velo`, `#hora`,
  `#explorar`, `[data-fachada]` (alzado del plan B) en la llegada, `#dentro` con `[data-dentro]` y `.dentro-rotulos`, y
  `#diario` (Sobria). `html[data-zona]` dice si una hoja tapa el mundo (`hoja`, `lado`, `mundo`).
- Variables CSS: las define Web (`--acento`, `--losa`, `--tinta`, `--noche`, `--fa`…); Mundo y Casa solo las leen.

## Qué mirar en Chrome

Nadie ha mirado esta página pintada: las pruebas son de Playwright sin WebGL y sin capturas. Lo que hay que mirar a ojo:

1. **Portada** a 1440 × 900 y en un móvil: que el nombre (arriba, sobre el cielo) se lea a cualquier hora (el velo de
   arriba es de 0,55) y que no tape el conjunto; que la entradilla y «Reservar» queden sobre el jardín.
2. **Parada 1**: si los dos rótulos caen donde la cámara enseña la ría y luego el camino (sus márgenes, `#como-llegar` y
   `.rotulo--camino` en `css/estilo.css`, son a ojo; Mundo los afina por `MUNDO.md`).
3. **Parada 2**: que el fundido con la foto case (el hueco tiene el aspecto 4:3 de la foto; la cámara es de Casa).
4. **La hoja de los apartamentos**: el borde de la ría (pincelada + corte + ola) a varios anchos; que no se vea un
   escalón entre el mosaico de 240 px; las pestañas pegadas arriba al bajar; las filas de fotos a la misma altura.
5. **Servicios** (hoja a un lado) con la piscina al atardecer al otro; el contraste del texto blanco de las opiniones sobre
   el atardecer.
6. **Reservar**: el calendario en el panel, los días rayados de 2027 y el texto «sin abrir aún».
7. **El pie**: que el emblema se arme (con movimiento) y que la placa blanca no desentone de noche.
8. El **mando** (`?revision`): Ría / Revoco / Prado y Sobria.
9. El 3D entero, el plan B (`?sin-3d`), `?ligera` y el rendimiento en un móvil de verdad.

## Rendimiento

- Lo primero que pinta es texto y el plan B (SVG): ni una foto en la portada. La de la parada 2 se pide al acercarse (o
  tras la carga, en reposo). Las de la galería, `loading="lazy"` con `srcset` de 800/1600 en AVIF/WebP/JPEG.
- Una sola fuente precargada (128 KB, latín). Iconos en un sprite en línea (Phosphor, 20 KB). El calendario va en línea.
- El 3D (de Mundo) se importa después de `load` y en tiempo libre, con calidad automática. Sin GSAP ni Lenis.
- `scripts/lcp.mjs` mide el LCP en móvil simulado (sin WebGL, CPU ×4, 4G lenta): no se ha pasado aún.

## Quitar el mando

`node scripts/quitar-mando.mjs --version=paseo|sobria --paleta=ria|revoco|prado` deja una copia limpia en
`pruebas/sin-mando/`; con `--aplicar`, reescribe `index.html`, `css/estilo.css`, `js/main.js` y `cookies.html`. Borra lo
que va entre «MANDO DE MAQUETA» y «/MANDO DE MAQUETA»; con Sobria, conserva lo de «VERSION SOBRIA» y deja la clase puesta.

## Scripts (de Web)

| Script | Qué hace |
|---|---|
| `scripts/fuentes.py` | baja Bricolage Grotesque y escribe `css/fuentes.css` |
| `scripts/logo.py` | redibuja su rótulo en vector (`img/logo.svg`, `img/logo-emblema.svg`) y mide sus colores |
| `scripts/fotos.mjs` | fotos de la galería y de la parada 2 → `img/fotos/`, `data/fotos.json` |
| `scripts/galeria.mjs` | monta galería, fachada y emblema en `index.html` |
| `scripts/iconos.mjs` | sprite de Phosphor en `index.html` |
| `scripts/disponibilidad.mjs` | lee el calendario de su motor (una GET) y lo incrusta |
| `scripts/motor-una-carga.mjs` | la única carga de su página de reservas que se hizo (para ver si acepta fechas) |
| `scripts/paleta.mjs` | contrastes de las tres paletas |
| `scripts/og.mjs` | `img/og.jpg` (1200 × 630) de la foto de la fachada del jardín |
| `scripts/quitar-mando.mjs` | quita el mando |
| `scripts/lcp.mjs` | LCP en móvil simulado (puerto 9011) |
| `verificar.mjs` | la comprobación de la web (Playwright, sin WebGL), puerto 9011 |
