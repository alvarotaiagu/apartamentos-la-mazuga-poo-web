# MUNDO · el mundo 3D de La Mazuga (agente Mundo)

## Avance

- 2026-12-09 · leído ENCARGO, DATOS, huella, memorias de Mundo y el MUNDO.md de C'Ambrosio. Parto de sus
  `scripts/terreno.py`, `scripts/mundo-*` y `js/mundo/` (los de la plantilla que había aquí se sustituyen).
- 2026-12-09 · Descargas hechas (MDT05 12 teselas, PNOA caja/costa/Poo/patio, Catastro 6.694 partes, OSM caminos y costa).
  `scripts/terreno.py` reescrito para UTM 30 y la costa (mar, ría, camino a pie). JS copiados de C'Ambrosio con prefijo
  `mazuga:`; nuevo `js/mundo/mar.js`. La roca de La Mazuga: **no localizada con prueba** (ver «La roca»).
- 2026-12-09 · El camino: cosidos 3 cabos sueltos de OSM (6–7 m) y preferida la senda vieja (way 41270011 + escaleras
  41270012). Leídos de `data/conjunto.json` de Casa el portón (en el muro de la linde, z −9) y el solárium de la piscina
  (allanado a su cota del MDT). Clasificación del bosque rehecha (la de Somiedo no encontraba ni un árbol en la costa).
  `scripts/mundo-distancias.py` → `data/distancias.json` (13 sitios en coche + la playa a pie).
  `scripts/mundo-prueba.mjs` y `scripts/mundo-previa.py` adaptados.
- 2026-12-10 · Arreglado un fallo que rompía el 3D en el navegador (`terreno.js`: `const D` declarado dos veces). El
  portón ancla s = 1,62 en el raíl (antes caía en 1,96 y el conjunto no tenía tiempo de levantarse). Portada a 66 m y 24 m
  sobre el suelo (a 62 m y 12 m la tapaban las casas vecinas del sur); parada 4 sobre el mar mirando a tierra; parada 5
  dentro del solárium (al este hay una casa vecina pegada al seto). `node scripts/mundo-prueba.mjs`: **109 bien · 0 mal ·
  6 avisos**. Vista previa por software en `ref/raw/mundo-previa/` (ver «Lo que se ha visto y lo que no»).

## Ficheros de Mundo

| Fichero | Qué |
|---|---|
| `scripts/terreno.py` | Todo lo bajado y calculado: relieve, ortofotos, mar y ría, camino a pie, Catastro, árboles, raíl, horizonte → `img/terreno/`, `data/mundo-camino.json` |
| `scripts/mundo-distancias.py` | `data/distancias.json` (OSRM en coche + el camino a pie) |
| `scripts/mundo-prueba.mjs` | Pruebas sin WebGL con los módulos del navegador; deja las poses para la vista previa |
| `scripts/mundo-previa.py` | Vista previa por software (numpy) de cada parada → `ref/raw/mundo-previa/` |
| `js/mundo/{arranque,escena,terreno,mar,rail,cielo,sol,luz,entorno,pueblo,planb}.js` | El mundo en el navegador |
| `data/casa-foto-provisional.json` | La pose de la parada 2 mientras Casa no daba la suya (ya no se usa: está `data/casa-foto.json`) |
| `scripts/mundo-rail-rapido.py` | Rehace solo el raíl, el horizonte y `terreno.json` (segundos) con el estado que deja una pasada entera de `terreno.py` en `pruebas/3d-fuente/mundo-estado.pkl` (≈ 790 MB, ignorado por git; se borra a mano) |
| `ref/raw/mundo-*` | Lo bajado de Overpass, OSRM y Catastro (no se vuelve a pedir) |

Orden: `python -I -X utf8 scripts/terreno.py` (≈ 15 min; `--solo-descargas`, `--solo-relieve` para probar), luego
`python -I -X utf8 scripts/mundo-distancias.py`, `node scripts/mundo-prueba.mjs`, `python -I -X utf8 scripts/mundo-previa.py`.

## El sitio

- Marco: origen en el de `data/conjunto-huella.json` (UTM 30: 355763,68 / 4809643,0; 43,4258 N, −4,7819 E), x al este,
  z al sur, y = cota − cota del bloque este (14,0 m en el MDT05; los dos bloques salen a 14,0). Convergencia de la
  cuadrícula −1,2°: los acimutes del sol y los rumbos «verdaderos» la restan (cielo.js, terreno.py).
- Cuatro mallas: caja 10,4 × 12,8 km (con el Cuera, Torbina 1.317 m), franja de costa de Celorio a Llanes (12/24 m),
  detalle 1.400 m a 4 m, patio 160 m a 1 m. Alturas en Uint16 = (cota + 100) × 10 (`meta.despl`), por el mar.
- Mar: el MDT05 pone el mar a 0. Se marca como mar lo que está a ≤ 0,05 m y toca el borde norte o los lados; su fondo baja
  con la distancia a la orilla (hasta −25 m). La ría de Poo, con agua donde la ortofoto la ve (10.425 m²), a −0,6 m.
  `js/mundo/mar.js`: un plano al nivel medio, transparente, con olas suaves en la normal y el cielo reflejado (Fresnel);
  color por la profundidad (`agua-1024.png`: R hondo, G agua). **Sin marea**: el nivel medio del mar (el cero del MDT).
- Vecinos: 6.694 partes del Catastro (sin las tres parcelas del conjunto); árboles donde la ortofoto ve bosque.

## El camino a pie y los minutos

- Grafo peatonal de OSM (sendas, escaleras, pistas y calles; nada `access=private`), Dijkstra desde el portón.
- **Lo más corto**: 438 m del portón (el de Casa, en la calle, (−2,7; −16,2)) a la arena de la concha → **6 minutos**
  (80 m/min, redondeo hacia arriba). OSRM a pie hasta el mismo punto: 430 m. El polígono de la playa en OSM sigue por la
  ría como un brazo de arena: hasta su punto más cercano hay 416 m, pero «la playa» es la concha.
- **El viejo camino** (el que se dibuja y sigue la cámara): 526 m, la senda de tierra (way 41270011) y sus escaleras
  (way 41270012) que bajan por la ladera a la concha, desde la calle de arriba. En OSM la senda se queda a unos metros de
  la calle: se cosen los cabos sueltos a menos de 8 m.
- La web dice «5 minutos» (DATOS): con lo medido son 6 por el camino más corto y 7 por el viejo. Lo decide Web/la dueña.

## La roca de La Mazuga

**No está localizada con prueba, y no se dibuja ni se nombra.** Buscado en OSM (ningún `natural=*` con ese nombre), el
Nomenclátor Geográfico (NGBE, WFS del IGN), CartoCiudad (sale «La Mazuga» como **población** a 1,7 km al SO, en
43,4106 N −4,8028, lejos del camino; y otra en Nava) y en la web (solo el texto del propio negocio). Candidata **sin
prueba**: el cueto arbolado de unos 23 m junto a la senda vieja, al lado del arenal (hacia (−120, −270) del mundo).
Pregunta para la dueña: ¿qué roca es «La Mazuga»? Si la señala, se añade una marca en el raíl y un punto en el camino.

## El raíl y las paradas

| s | Qué hace el mundo |
|---|---|
| 0 · portada | El conjunto entero desde el SSO, por encima del jardín y de las casas vecinas (rumbo 200°, 66 m, 24 m sobre el suelo), los dos bloques iguales; detrás, el **mar** (no el Cuera: la fachada de los miradores mira al SSO, así que «el Cuera detrás» es imposible con los miradores de frente). Centro óptico corrido a la derecha del título (setViewOffset). |
| 0→1 | Sube y el conjunto se deshace (obra 1 → 0, s 0,3–0,72): desde arriba es un solar. |
| 1 · cómo llegar | Toma alta desde el NO sobre la boca de la ría y la playa; el viejo camino dibujado en el suelo (cinta). |
| 1→portón | Baja sobre la boca de la ría y sigue la senda vieja a 6–9 m del suelo hasta el portón (s 1 → 1,62, `S_PORTON` en rail.js). |
| portón→2 | El conjunto se levanta (dibujo s 1,46–1,82, obra 1,58–1,88); cruza el patio, pasa entre los dos bloques y se vuelve en el jardín. |
| 2 | Exactamente la cámara de la foto de Casa (`data/casa-foto.json`, hab1-10, alabeo −1,76°); fundido a la foto. |
| 3 | Ante la fachada (la hoja tapa el mundo). |
| 4 · entorno | Sobre el mar, 1,6 km al norte y 150 m sobre el agua, mirando a tierra (212°): la concha de Poo, el conjunto, Celorio a la derecha y el Cuera detrás (Torbina en el cuadro). Desde tierra no caben a la vez la costa y la sierra (más de 110° de acimut). |
| 5 · servicios | En el solárium, en la esquina SE de la piscina, mirando al NO, a la puesta del sol. |
| 6 · reservar | De noche, desde la calle: la recepción y el patio con las ventanas encendidas. |

La hora: sol y luna reales en Poo (SunCalc). Portada con la luz de ahora si es de día (sol > 6°); si no, media mañana.
La piscina, 4 min antes de la puesta; la noche, 1 h 55 min después. `?fecha=AAAA-MM-DD`, `?hora=HH:MM`.

## Para Casa (contrato; lo que leo y lo que doy)

- **y = 0 del mundo = tu y = 0** (suelo de la terraza sur del bloque este, CASA.md): `meta.casa.cota` en
  `img/terreno/terreno.json` es esa cota (MDT05) y `casa.grupo` va en (0, 0, 0), sin girar. El marco x/z es el de la huella.
- Cada bloque va **allanado a su propia cota** (planta del Catastro + 2 m llenos + 5 m de fundido):
  `meta.casa.bloques.oeste.y` / `.este.y` (los dos 0). `alturaEn(x, z)` (que te paso en `crearCasa`) da el suelo que pinto.
- **La piscina**: leo `piscina.solarium` de `data/conjunto.json` y lo allano a la mediana del MDT dentro: **17,91 m, 3,9 m
  por encima de los bloques** (`meta.casa.piscina`). DATOS dice que está «algo más baja»; el MDT05 (y tu foto, tomada
  5,4 m por encima de la terraza desde el jardín) dicen que el jardín sube hacia el sur. Si sabes la cota de verdad,
  pon `piscina.cota` (m sobre el mar) y la uso. El jardín entre la terraza y el solárium no lo allano: rampa de ~4 m.
- **El portón**: leo `muros.porton.z` sobre `muros.linde` → (−2,33; −9,0). Si prefieres darlo directo:
  `porton: { xz: [x, z] }`. El camino a pie y el raíl terminan ahí.
- Te paso `crearCasa(THREE, { alturaEn, movil, ligera, meta })` (meta = terreno.json). Tu `casa.js` de hoy usa
  `grupo.position.y = max(0, alturaEn(0, 0))`: en (0, 0) el suelo es 0, vale.
- `poner({ obra, dibujo, noche })`: **obra = 1 en la portada**, baja a 0 mientras la cámara sube a «Cómo llegar»
  (s 0,3 → 0,72) y **se levanta al entrar por el portón** (s ≈ sPorton − 0,04 → +0,26, siempre antes de 1,9). `dibujo`
  (0–0,85) justo antes. Con `html.sobria`, obra 1 y dibujo 0.
- Escucho `mazuga:casa-textura` y repinto. No oculto ninguna malla tuya. `bloqueCliente`: lo leo y no lo uso
  (`CENTRAR_EN_CLIENTE = false` en escena.js).
- Vecinos: quito del Catastro las tres parcelas (5898733, 5898732, 5898744); los árboles, también fuera de ellas.

## Para Web

- `data/distancias.json`: `{ desde, fecha, fuente, sitios: [{ nombre, km, minutos, modo, lat, lon, id, nota, osm }] }`;
  el primero es la playa de Poo **a pie** (`modo: 'a pie'`, 438 m, 6 min); el resto en coche (OSRM: decir «unos»).
  Los Lagos: en temporada alta el acceso en coche se restringe (autobús desde Cangas): confirmar antes de publicarlo.
- `data/mundo-camino.json`: metros y minutos del camino a pie (para «Cómo llegar»).
- Eventos `mazuga:recorrido {s}`, `mazuga:estacion`, `mazuga:densidad`, `mazuga:sin-…`; `window.MAZUGA`,
  `window.MAZUGA_CONFIG` (como C'Ambrosio). La foto de la parada 2 en `#foto-casa .foto-hueco`.
- **Pido**: las cajas del título de la portada medidas sin WebGL (como las de C'Ambrosio, en fracciones de pantalla) para
  comprobar que el conjunto no las pisa; hoy la prueba solo mira que quede a la derecha del 42 % (AVISO, no fallo).
- La cita: «MDT05 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0) · edificios © Dirección General del
  Catastro · caminos y costa © colaboradores de OpenStreetMap (ODbL)» (`meta.fuente`) en CREDITOS y en el pie.

## Lo que se ha visto y lo que no

- **Visto solo por software** (`scripts/mundo-previa.py`, numpy, sin WebGL; `ref/raw/mundo-previa/hoja-de-contactos.jpg`):
  encuadres y qué tapa a qué, con el conjunto como cajas del Catastro a la altura de Casa. Sirvió para mover la portada
  (las casas vecinas del sur la tapaban), la parada 4 y la 5. La parada 2 contra la foto
  (`parada2-contra-la-foto.jpg`): el volumen del bloque este cae sobre el de la foto.
- **Nadie lo ha visto pintado en un navegador**: el mar de `mar.js` (olas, transparencia, reflejo), la cinta del camino,
  el conjunto de Casa en su sitio con la luz y las sombras, la noche con ventanas, la niebla de costa, las estaciones,
  `?ligera`, `?fps`, la calidad automática y el plan B con el horizonte de aquí.
- En la parada 2 la cámara de Casa queda 1,3 m por encima del tejado de una construcción baja del Catastro al SE del
  bloque este (x 22,6–26,7, z 14,2–21,6; una planta): seguramente el fotógrafo estaba en su azotea. Se pinta como casa
  vecina con tejado; si es una terraza plana del propio conjunto, que Casa lo diga y la quito del Catastro.
- AVISOS de `mundo-prueba.mjs` que quedan: la cota de la piscina (arriba), las cajas del título sin medir (1024×768 y
  1000×1000 pisan el 42 %), en la parada 4 Cabeza Ladesna queda justo fuera por la izquierda, y en móvil vertical la
  parada 4 (vista ancha desde el mar) y la 6 (encuadra la recepción, no el conjunto entero) dejan el centro del conjunto
  fuera del cuadro.
