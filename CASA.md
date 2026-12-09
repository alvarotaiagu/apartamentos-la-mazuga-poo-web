# El conjunto de La Mazuga en 3D (agente Casa)

## Avance

- [x] 2026-12-09 · Leídos ENCARGO, DATOS, huella, ortofoto, hojas, memorias de Todos y de Casa, y el método de
      C'Ambrosio (`CASA.md`, `casa.js`, `casa-modelo.js`, `scripts/casa-*`, `dentro.js`).
- [x] Huella del Catastro entendida (ver «La planta»).
- [x] **`data/casa-foto.json` entregado** (foto `mrplan/hab1-10.jpg`, bloque este desde el sureste, de día).
- [x] Láminas rectificadas (`ref/casa-prueba/lamina-*.jpg`, `ref/raw/casa-l-*.jpg`) y huecos medidos.
- [x] `data/conjunto.json` (todo lo medible, con su fuente) → `js/mundo/casa/datos.js` (`node scripts/casa-datos.mjs`).
- [x] `js/mundo/casa-modelo.js` y `js/mundo/casa.js` (firma del contrato; ver «Para Mundo y Web»).
- [x] Prueba superpuesta por software en `ref/casa-prueba/` y prueba del 3D sin WebGL (`scripts/casa-3d-prueba.mjs`).
- [x] LiDAR: un intento (≈ 5 min): el WCS del IGN solo da MDT (suelo), no hay MDS ni LAZ sin el centro de descargas.
      **Las alturas son las de la foto** (ajuste de cámara), marcadas así en `data/conjunto.json`.
- [x] «La casa por dentro»: `data/casa-abierta.json` (inventado y dicho) y `js/dentro.js`, probado en Node con un
      renderer falso y pintado por software (`ref/casa-prueba/dentro.jpg`).
- [ ] Nadie lo ha visto pintado con WebGL: ni el conjunto ni «La casa por dentro» (ver «Lo que falta ver»).

## Para Mundo y Web

- **Firma (sin cambios de fondo):** `crearCasa(THREE, { alturaEn, movil, ligera, meta }) → { grupo, mallas, poner, bloque }`.
  - `grupo` va en (0, 0, 0) sin girar: dentro lleva el marco de los bloques ya girado (`MEDIDAS.marco.giroY`).
  - y = 0 = suelo de la terraza sur del bloque este. Cada bloque sube a `meta.casa.bloques[b].y` (hoy 0 los dos).
  - El patio, el césped, los setos, el muro de la linde, el portón y los árboles **siguen `alturaEn(x, z)`**.
  - La piscina entera (agua, borde, solárium, tumbonas y sombrillas) va a **una sola cota**: la mediana de `alturaEn`
    dentro del agua. Con tu solárium allanado a 17,91 m sale ≈ 3,9 m sobre los bloques. `piscina.cota` (sobre el mar) es
    tuya: si alguien la pone, la allanas tú y yo la sigo.
  - `poner({ obra, dibujo, noche })` como en C'Ambrosio. De noche se encienden solo huecos reales (los que tienen «luz»
    en `conjunto.json`), la puerta norte con su aplique y la recepción (cristal, focos del alero). Luces puntuales:
    4 en escritorio, 2 en móvil.
  - `bloque(nombre)` → `{ centro, radio }` en la huella. Nadie lo usa (decisión 2).
  - **Sin texturas**: todo a color medido. No disparo `mazuga:casa-textura`; si Mundo lo escucha, no pasa nada.
- **`data/conjunto.json` para Mundo:**
  - `porton: { xz: [−2,7; −16,2] }` (nuevo; antes daba z −9 sobre la linde). Es el tejadillo de teja en el lindero de la
    calle que se ve en la ortofoto, con los pilares al sur: lo mismo que viste en (−3,5; −17,5).
  - `piscina.xz` = el contorno del solárium (el que ya allanas).
  - `bloqueCliente: null`.
- **Para Web («La casa por dentro»):**
  - Uso tus ganchos tal cual: `#dentro`, `.dentro-lienzo[data-dentro]`, `.dentro-rotulos`, `.dentro-rotulo`,
    `.es-resaltada` y `.con-3d`.
  - Rótulos que creo: un `button.dentro-rotulo.dentro-rotulo--apto` por apartamento, con `aria-pressed`. Al elegirlo, el
    texto pasa a «Nº 3 · 3 dormitorios · 6 plazas» y salen los de sus estancias: `button.dentro-rotulo--estancia` si hay
    foto, `span` si no la hay (cocina del nº 1, dormitorio de matrimonio del nº 1, los segundos baños de 1 y 3).
  - Elegir un apartamento llama `MAZUGA.verApartamento(n)`. Tocar una estancia llama `MAZUGA.abrirFoto(nombre, boton)`.
  - Si quieres estilo propio para los rótulos de estancia (más pequeños), las clases están puestas. A los `span` les pongo
    opacidad .75 y cursor normal en línea.
  - Los 43 nombres de foto de `casa-abierta.json` existen en `data/fotos.json` (lo mira `scripts/casa-dentro-prueba.mjs`).
  - El reparto de cada planta es **inventado**: el aviso «Esquema orientativo hecho con sus fotos, sin plano.» tiene que
    seguir a la vista.

## Método

1. **Fugas y cámara.** `scripts/casa-fugas.py` saca las tres fugas de hab1-10 (LSD + RANSAC). `scripts/casa-camara.py`
   ajusta por mínimos cuadrados la posición, el giro, la focal y las alturas que no se conocen, con 9 esquinas sobre la
   huella del Catastro y las fugas como dato blando. Error medio 7,4 px y máximo 14,3 px (en 1600 × 1200).
2. **Láminas.** Rectificadas con esa cámara (`casa-lamina.py`) o por homografía de 4 puntos (`casa-lamina-h.py`):
   - fachada sur: exteriores-22, casi de frente;
   - fachada norte: recepcion-01 (EuroWeb, **solo para medir**);
   - en hab1-10: hastial, alas y planta baja.
3. **Datos, no código.** Todo lo medido va a `data/conjunto.json` con su fuente. Lo que no sale en ninguna foto lleva
   `"deducido": true` y su razón. `scripts/casa-datos.mjs` lo copia a `js/mundo/casa/datos.js`.
4. **Modelo.** `casa-modelo.js` genera las cajas en el marco de los bloques (u, y, v). El bloque oeste es el este
   trasladado (du −26,63, dv +10,90): el Catastro da diferencias < 2 cm. Su ala oeste es la simétrica de la este respecto
   a u = 13,675. La teja curva es una malla propia (onda de 0,24 m).
5. **Prueba.** `scripts/casa-prueba.py`: vista previa por software desde la cámara de la foto, superpuesta, más vistas.
   `scripts/casa-3d-prueba.mjs`: `crearCasa` con Three.js en Node, sin WebGL.

## La planta (marco de los bloques)

Ejes: u hacia 119,8°, v hacia 209,8°. Paso a la huella: x = u·0,8678 − v·0,4970; z = u·0,4970 + v·0,8678.

| Pieza | u | v | Fuente |
|---|---|---|---|
| Caja (2 plantas + bajo cubierta) | 6,72 – 20,63 | −10,68 – −1,70 | Catastro |
| Ala este (2 plantas) | 20,63 – 23,89 | −8,44 – −3,96 | Catastro part6 |
| Ala oeste | 3,47 – 6,72 | −8,43 – −3,95 | Catastro part2 |
| Paño de sillería norte (vuela 0,5) | 10,97 – 16,36 | −11,18 | Catastro part5 + part7 |
| Buhardillas (frente) | 10,2 – 12,0 y 15,37 – 17,17 | −1,97 | Catastro (los «salientes de 3.ª planta») |
| Recepción (1 planta, en L) | 9,75 – 20,1 | −22,96 – −13,22 | Catastro part1 |

La «3.ª planta» del Catastro es el bajo cubierta con altura: sus bordes interiores (a ≈ 1,5 m de las fachadas) no son
contorno. **Contra el Catastro:** 77 vértices del contorno de las dos parcelas quedan a una mediana de 0,9 cm del modelo,
máximo 27 cm (el frente de las buhardillas). Los otros 39 vértices son esas líneas interiores.

## Alturas y medidas (por foto; LiDAR no disponible)

| Medida | Valor | Fuente |
|---|---|---|
| Zócalo de sillería (toda la planta baja) | 3,24 m | ajuste de cámara hab1-10 |
| Alero del núcleo | 7,16 m | ídem |
| Alero de las alas | 6,08 m | ídem |
| Vértice del hastial | 9,85 m (pendiente 0,56 ≈ 29°) | lámina del hastial en hab1-10 |
| Cumbrera de las alas | 7,45 m | proyección en hab1-10, ±0,15 |
| Buhardillas: ventana / alero / cumbre | 7,95–8,7 / 8,95 / 9,6 m | cámara ajustada |
| Chimeneas | tope 11,4 m | recepcion-01 (escorzo, ±0,4) |
| Hiladas de esquinal | 0,327 m; dientes de 0,32 / 0,18 m | esquina SE de hab1-10 |
| Huecos sur, norte, hastiales y alas | ver `conjunto.json` | láminas |
| Colores | ver `conjunto.json` · colores | medianas en `ref/raw/casa-colores.json` |

**El tejado es a dos aguas con hastiales**, no a cuatro aguas como decía DATOS: lo enseñan hab1-10, exteriores-22 y -24.
Las alas sí van a tres aguas, y la recepción a cuatro.

## Deducido (no sale en ninguna foto) — mínima invención

| Qué | Cómo se ha puesto | Por qué |
|---|---|---|
| Bloque oeste entero | copia trasladada del este | son gemelos en el Catastro (< 2 cm); exteriores-32 lo confirma de lejos |
| Hastial oeste | dos ventanas como el este | exteriores-30 lo enseña de lejos con dos ventanas pequeñas |
| Ala oeste (caras oeste y norte) | espejo del ala este; norte ciega | sin foto |
| Cara norte del ala este | ciega | sin foto |
| Ventana norte de la planta baja más al este | por simetría | la tapa la recepción |
| Forjados a 3,35 y 6,45 m | por los umbrales de los balcones y los alféizares del hastial | no se ven |
| Paños bajos del hastial junto al ala | ciegos | solo salen en escorzo, sin huecos |
| Recepción: dos cubiertas a cuatro aguas y cristal en todo el contorno | lo mínimo que cuadra con su planta en L | la L no sale entera; el rótulo «Cueto Mazuga» **no** se dibuja (decisión 2) |
| Patio: borde sur | cortado en la línea de la fachada norte | no se ve |
| Patio: franjas en diagonal | ángulo ±35° y paso 6 m | a ojo en recepcion-01 (±10°, ±1 m) |
| Muro de la linde | sigue la linde del Catastro | su trazado entero no se ve |
| Portón de la calle | ancho 1,9 m, pilares de 2,55 m | sitio por la ortofoto; medidas a ojo |
| Piscina | contorno de la ortofoto (±0,5 m al sur); 1,5 m de fondo | profundidad y cota supuestas |
| Árboles | sitio de la ortofoto (±1 m), tamaño por su sombra | especie por las fotos del jardín |
| Mobiliario de las terrazas | dos sombrillas y dos mesas por bloque | sombrillas del este situadas por la cámara; el resto, a ojo |
| Ping-pong | junto a la recepción | DATOS lo nombra; sitio a ojo |
| Seto bajo del jardín | tramo al oeste de x = 7,7 | no sale en la foto |
| Qué ventanas se encienden de noche | reparto inventado entre apartamentos | solo para variar; todas son huecos reales |

## Inventado (y dicho): «La casa por dentro»

Todo el reparto interior es **inventado**: `data/casa-abierta.json` lleva `"inventado": true` y su nota. La página dice
«Esquema orientativo hecho con sus fotos, sin plano.».

- Sí sale de fuera o de DATOS:
  - la caja, las alas, las tres plantas y dos apartamentos por planta;
  - la escalera común que entra por la puerta norte;
  - miradores, balcones, buhardillas y ventanas de tejado;
  - qué tiene cada apartamento: dormitorios, camas, baños y plazas.
- Inventado:
  - los impares al oeste y los pares al este;
  - la escalera en el centro norte;
  - las medidas de cada estancia y dónde va cada cama y cada mueble;
  - que no haya puertas.

Cada estancia abre su foto de la galería.

## Presupuesto de triángulos (medido con `scripts/casa-3d-prueba.mjs`)

| | Escritorio | Móvil / `?ligera` |
|---|---|---|
| Cajas instanciadas | 7.779 (≈ 93 k triángulos) | 3.842 (≈ 46 k) |
| Tejados (teja curva + chapa) | 52,6 k | 40,3 k |
| Árboles | ≈ 3 k | ≈ 1 k |
| **Total** | **147,6 k** | **87,2 k** |
| Mallas (llamadas de dibujo) | 25 | 25 |

- Lo que más pesa: el solado del patio (≈ 2.500 losas) y la sillería (≈ 2.400 piezas).
- Si el móvil va justo, lo primero es subir la celda del patio en `rellenar` (`ligera ? 1.2 : .6`).
- «La casa por dentro»: 5,3 k triángulos.

## Las pruebas y sus cifras (no dicen «se ve bien»)

Ficheros que hay que mirar:

- `ref/casa-prueba/superpuesta-fundido.jpg`: el modelo al 50 % sobre hab1-10.
- `superpuesta-bordes.jpg`: contornos del modelo en amarillo y silueta contra el cielo en magenta, sobre la foto.
- `superpuesta-diferencia.jpg`.
- `modelo-desde-la-foto.jpg`.
- `vistas.jpg`: portada desde el SO, sureste, norte con el patio y la recepción, noroeste, cenital y la terraza SE.
- `dentro.jpg`: las cuatro vistas de «La casa por dentro».
- `alambre-hab1-10.jpg` y las láminas.

Cifras:

- **Cámara:** error medio 7,36 px y máximo 14,25 px.
- **Contornos del modelo contra los bordes de la foto** (`cifras.json`): mediana 4,2 px; 40 % a menos de 3 px; 57 % a
  menos de 6 px. Los árboles y el seto de la foto tapan parte del bloque, y la sillería del modelo marca más juntas que la
  foto: esas dos cosas suben la cifra.
- **Cielo / no cielo** en la caja del edificio: coinciden el 92 %.
- **Planta contra el Catastro:** mediana 0,9 cm, máximo 27 cm en el contorno.
- **`casa.js` en Node:** monta en escritorio, en móvil y con terreno y cotas. No hay matrices con NaN.
- **`dentro.js` en Node:**
  - salen 6 rótulos de apartamento;
  - al elegir el nº 3 salen sus 8 estancias y se pide su pestaña;
  - tocar «Salón y mirador» abre `a3-comedor`;
  - 32 estancias con foto y 6 sin foto; 0 fallos.

## Lo que falta ver (nadie lo ha visto pintado con WebGL)

- El conjunto en el mundo, con el sol, las sombras y el terreno de Mundo.
- La rampa del jardín hasta la piscina, ≈ 4 m más alta.
- La noche.
- «La obra» animada.
- El dibujo a línea.
- «La casa por dentro» en un navegador (giro, rótulos sobre el lienzo, móvil en vertical).
- La teja de cerca.

## Cuando lleguen fotos o datos

- **Croquis de las plantas:** se cambia solo `data/casa-abierta.json`.
- **Qué bloque es el suyo:** `bloqueCliente` en `data/conjunto.json`. Hoy no cambia nada en el 3D (decisión 2).
- **Cota real de la piscina:** `piscina.cota` (m sobre el mar; la usa Mundo para allanar y Casa la sigue).
- **Una foto de frente** del hastial oeste, del ala oeste o de la cara norte de un ala: se mide con
  `casa-lamina-h.py` y se quita el «deducido».
- **Fotos de noche:** qué ventanas suelen estar encendidas (hoy es un reparto inventado).

## Qué pedir a la dueña (para Casa)

1. Un croquis de cada planta, aunque sea a mano: qué apartamento está a cada lado y dónde va la escalera.
2. Qué bloque es el suyo, y si la recepción y el patio son comunes.
3. La profundidad de la piscina y si está más alta o más baja que las terrazas. DATOS dice «algo más baja»; el MDT y la
   foto dicen que el jardín sube.
4. Si la mesa de ping-pong y las sombrillas de las terrazas están siempre en su sitio o son de temporada.
