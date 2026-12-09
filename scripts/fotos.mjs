// Fotos de la web: SOLO las suyas sin marca (decisión 6 del ENCARGO): las de su motor MrPlan (ref/origen/mrplan/, 1600×1200
// que el servidor amplió de originales pequeños: blandas) y la mayor de su WordPress (P1080702, 4000×3000). Ni una de EuroWeb.
//   node scripts/fotos.mjs
// - Mejora sin inventar: un balance de blancos PARCIAL (gris medio al 35 %, ganancias entre 0,9 y 1,1: siguen cálidas, que
//   la madera y el barro lo son), un estirado suave de niveles (0,5–99,5 %) y un enfoque ligero. Nada se pinta ni se quita.
//   Las verticales no se tocan aquí (el agente Casa rectifica la fachada para el 3D).
// - Nunca se amplía: se mide la nitidez (detalle fino a escala completa frente a la mitad: < 0,5 = ampliada) del ORIGINAL a
//   1600, 1200 y 1000 px y se sirve hasta el mayor ancho que ya no está ampliado (mínimo 800). AVIF, WebP y JPEG.
// - Escribe data/fotos.json (la galería y el visor salen de ahí, por NOMBRE) y deja la de la parada 2 aparte (`fachada`).
// - Duplicados del motor fuera: hab2-06 = hab2-01, hab2-08 = hab2-02, hab2-09 = hab2-03. Fuera también hab1-12 (una flor
//   desenfocada tapa media foto) y hab7-06 (doble exposición de un cuadro: no enseña el apartamento).
// - El número de cada apartamento sale del ORDEN de su motor (hab2 = nº 1 … hab7 = nº 6). Cuadra con lo que se ve (las
//   buhardillas en hab6 y hab7 = segunda planta; el balcón de hierro sobre el jardín en hab4 = el nº 3, primera planta;
//   las puertas al jardín en hab2), pero está POR CONFIRMAR con la dueña.
// Usa `sharp` de ../alvarotaiagu.github.io/node_modules (no hay npm en esta carpeta).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const sharp = require('sharp');
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MR = path.join(RAIZ, 'ref/origen/mrplan');
const WP = path.join(RAIZ, 'ref/origen/wordpress');
const DEST = path.join(RAIZ, 'img/fotos');
fs.mkdirSync(DEST, { recursive: true });

// apto: 0 = fuera (jardín, piscina, terrazas); 1…6 = el apartamento. estancia: la del índice. El orden es el de la página.
const F = (apto, estancia, nombre, origen, alt) => ({ apto, estancia, nombre, origen, alt });
const FOTOS = [
  // fuera
  F(0, 'jardin', 'fuera-fachada-sur', 'wp:P1080702', 'La fachada al jardín: revoco rojo, sillería gris en las esquinas, dos miradores de madera y, delante, azaleas blancas en flor'),
  F(0, 'jardin', 'fuera-jardin', 'hab1-10', 'Uno de los bloques desde el jardín: el césped en pendiente, las terrazas de la planta baja con sus sombrillas y los miradores de la primera'),
  F(0, 'jardin', 'fuera-flores', 'hab1-15', 'El jardín en primavera, con margaritas amarillas delante de la fachada y una sombrilla en la terraza'),
  F(0, 'terrazas', 'fuera-terraza-1', 'hab1-11', 'Una terraza de la planta baja: suelo de baldosa, mesa y sillas de hierro y la puerta acristalada del apartamento'),
  F(0, 'terrazas', 'fuera-terraza-2', 'hab1-13', 'La terraza bajo una sombrilla de madera, junto al zócalo de piedra gris'),
  F(0, 'piscina', 'fuera-piscina-1', 'hab1-16', 'La piscina de forma libre con su borde de losa gris, tumbonas azules y sombrillas blancas'),
  F(0, 'piscina', 'fuera-piscina-2', 'hab1-17', 'La escalera de la piscina, el agua y, detrás, el seto y las sombrillas del solárium'),
  F(0, 'piscina', 'fuera-piscina-3', 'hab1-18', 'La piscina vista desde arriba, entre los árboles del jardín'),
  F(0, 'piscina', 'fuera-solarium', 'hab1-19', 'El paseo de losa que lleva al solárium, con una barandilla de cristal y las sombrillas al fondo'),
  F(0, 'recepcion', 'fuera-recepcion-noche', 'portada-recepcion', 'La recepción acristalada encendida de noche, con lluvia sobre el patio y, detrás, uno de los bloques'),
  // nº 1 (hab2): planta baja, salida al jardín
  F(1, 'salon', 'a1-salon', 'hab2-03', 'El salón: sofá de flores rojas, mesa baja de cristal y paredes de fibra natural con cuadros'),
  F(1, 'salon', 'a1-comedor', 'hab2-07', 'El comedor junto al salón: mesa de cristal, sillas de madera de respaldo alto y la puerta de entrada'),
  F(1, 'salon', 'a1-espejo', 'hab2-04', 'Un espejo grande con marco de madera que refleja el aparador del salón'),
  F(1, 'dormitorios', 'a1-dormitorio', 'hab2-02', 'Un dormitorio con dos camas y cabecero de madera oscura, con luz de la ventana'),
  F(1, 'bano', 'a1-bano', 'hab2-05', 'El baño: bañera, azulejo terroso y toallas blancas'),
  F(1, 'jardin', 'a1-ventana-jardin', 'hab2-01', 'Una ventana de madera abierta al jardín: césped y un muro de piedra'),
  // nº 2 (hab3): planta baja
  F(2, 'salon', 'a2-salon', 'hab3-07', 'El salón: mesa de comedor de madera torneada, sofá de flores y un cuadro de flores sobre la pared'),
  F(2, 'salon', 'a2-aparador', 'hab3-08', 'El aparador de madera del salón, reflejado en un espejo, con una lámpara de cristal verde'),
  F(2, 'cocina', 'a2-cocina', 'hab3-02', 'La cocina: horno y microondas empotrados, frigorífico y la puerta al pasillo'),
  F(2, 'dormitorios', 'a2-dormitorio-1', 'hab3-01', 'Un dormitorio: cama con colcha de rayas, mesilla con lámpara y armario de madera con espejo'),
  F(2, 'dormitorios', 'a2-dormitorio-2', 'hab3-05', 'El otro dormitorio: dos camas bajo un cabecero de madera y dos cuadros'),
  F(2, 'bano', 'a2-bano-1', 'hab3-06', 'Un baño de azulejo terroso: bañera, inodoro, bidé y lavabo'),
  F(2, 'bano', 'a2-bano-2', 'hab3-03', 'El lavabo de cerámica sobre una encimera de madera, en el otro baño'),
  F(2, 'pasillo', 'a2-pasillo', 'hab3-04', 'El pasillo, con suelo de madera y las puertas de las habitaciones'),
  // nº 3 (hab4): primera planta, tres dormitorios
  F(3, 'salon', 'a3-comedor', 'hab4-03', 'El comedor: mesa y sillas de madera, un aparador con vitrina y la puerta de cristal al pasillo'),
  F(3, 'salon', 'a3-orejero', 'hab4-08', 'Un sillón orejero de flores junto a la ventana, con una mesita de cristal'),
  F(3, 'salon', 'a3-cuadro', 'hab4-02', 'Un bodegón de flores sobre la mesa del comedor, en la pared de color terracota'),
  F(3, 'cocina', 'a3-cocina', 'hab4-07', 'La cocina: encimera blanca, tabla de cortar, fregadero y azulejos con cenefa de flores'),
  F(3, 'dormitorios', 'a3-dormitorio-1', 'hab4-05', 'Un dormitorio de matrimonio con cabecero de madera y colcha de flores'),
  F(3, 'dormitorios', 'a3-dormitorio-2', 'hab4-09', 'Otro dormitorio de matrimonio, con la ventana abierta al prado'),
  F(3, 'dormitorios', 'a3-dormitorio-3', 'hab4-04', 'La puerta de un dormitorio abierta a la luz de su ventana'),
  F(3, 'balcon', 'a3-balcon', 'hab4-06', 'Una puerta-ventana con balcón de hierro sobre el jardín'),
  F(3, 'bano', 'a3-bano', 'hab4-01', 'Un baño: mampara de cristal, dos lavabos, azulejo blanco con cenefa y ventana de madera'),
  // nº 4 (hab5): primera planta
  F(4, 'salon', 'a4-salon', 'hab5-05', 'El salón: sofá y sillón de cuadros, mesa baja de madera y la ventana con su cortina'),
  F(4, 'salon', 'a4-comedor', 'hab5-07', 'El comedor: mesa redonda de cristal y cuatro sillas de madera'),
  F(4, 'cocina', 'a4-cocina', 'hab5-08', 'La cocina, blanca, con la ventana al fondo'),
  F(4, 'dormitorios', 'a4-dormitorio-1', 'hab5-06', 'Un dormitorio de matrimonio con cabecero de madera y dos cuadros'),
  F(4, 'dormitorios', 'a4-dormitorio-2', 'hab5-04', 'La puerta de un dormitorio abierta: una cama con cabecero tallado y lámpara roja'),
  F(4, 'bano', 'a4-bano-1', 'hab5-02', 'El baño: lavabo blanco, bañera con mampara y azulejo de piedra'),
  F(4, 'bano', 'a4-bano-2', 'hab5-03', 'El lavabo del otro baño, con azulejo terroso'),
  F(4, 'pasillo', 'a4-pasillo', 'hab5-01', 'El pasillo, con suelo de madera y las puertas de madera abiertas'),
  // nº 5 (hab6): segunda planta, abuhardillado
  F(5, 'salon', 'a5-salon', 'hab6-04', 'El salón bajo cubierta: sofá y sillón rojos, televisión, una mesa con dos sillas y la luz de la ventana de tejado'),
  F(5, 'salon', 'a5-cuadro', 'hab6-07', 'Una mesa de madera bajo un cuadro grande de hojas verdes'),
  F(5, 'cocina', 'a5-cocina', 'hab6-05', 'La cocina bajo la pendiente del tejado, con su ventana de tejado y un carrito de madera'),
  F(5, 'dormitorios', 'a5-dormitorio-1', 'hab6-03', 'Un dormitorio con dos camas bajo el techo inclinado y una ventana de tejado'),
  F(5, 'dormitorios', 'a5-dormitorio-2', 'hab6-06', 'El otro dormitorio, abuhardillado: una cama, un sillón rojo y una ventana de madera'),
  F(5, 'dormitorios', 'a5-dormitorio-3', 'hab6-02', 'Una cama con colcha de flores blancas, lámpara y cuadros'),
  F(5, 'bano', 'a5-bano', 'hab6-01', 'El baño bajo la ventana de tejado: lavabo oscuro, bidé y azulejo claro'),
  // nº 6 (hab7): segunda planta, abuhardillado
  F(6, 'salon', 'a6-salon', 'hab7-05', 'El salón abuhardillado: un sofá de flores, un sillón y una lámpara de pie bajo la ventana'),
  F(6, 'cocina', 'a6-cocina', 'hab7-04', 'La cocina en L con muebles de madera, placa, cafetera y suelo de baldosa oscura'),
  F(6, 'dormitorios', 'a6-dormitorio', 'hab7-02', 'El dormitorio: dos camas bajo el techo inclinado y la ventana de tejado'),
  F(6, 'dormitorios', 'a6-armario', 'hab7-03', 'Un armario de madera oscura con espejo que refleja la ventana de la buhardilla'),
  F(6, 'bano', 'a6-bano', 'hab7-01', 'El baño: lavabo, bidé y la bañera bajo la ventana de tejado'),
];
// La de la parada 2 (la elige Casa en data/casa-foto.json, campo «foto»): mientras no lo diga, la fachada sur de día del motor
const FACHADA_DEFECTO = 'hab1-10';

async function nitidez(buf) {
  const lap = (d, w, h) => { let s = 0, n = 0; for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) { const i = y * w + x; s += Math.abs(d[i - 1] + d[i + 1] + d[i - w] + d[i + w] - 4 * d[i]); n++; } return s / n; };
  const a = await sharp(buf).greyscale().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(buf).greyscale().resize(Math.round(a.info.width / 2)).raw().toBuffer({ resolveWithObject: true });
  return +(lap(a.data, a.info.width, a.info.height) / Math.max(1e-6, lap(b.data, b.info.width, b.info.height))).toFixed(2);
}

function fichero(origen) {
  if (origen.startsWith('wp:')) return path.join(WP, origen.slice(3) + '.jpg');
  if (origen.startsWith('ruta:')) return path.join(RAIZ, origen.slice(5));
  return path.join(MR, origen + '.jpg');
}

async function mejorar(buf) {
  const st = await sharp(buf).stats();
  const m = st.channels.slice(0, 3).map(c => c.mean), gris = (m[0] + m[1] + m[2]) / 3;
  const g = m.map(v => Math.min(1.1, Math.max(.9, (gris / v) ** .35)));
  return sharp(buf).linear(g, [0, 0, 0]).normalise({ lower: .5, upper: 99.5 }).sharpen({ sigma: .6, m1: .4, m2: 1.2 }).toBuffer();
}

async function una(f) {
  const orig = await sharp(fichero(f.origen)).rotate().toBuffer();
  const meta = await sharp(orig).metadata();
  // el mayor ancho que ya no está ampliado (o el de 1600 si el original es más grande y nítido)
  let tope = 800;
  for (const w of [1600, 1200, 1000]) {
    if (w > meta.width) continue;
    const n = await nitidez(await sharp(orig).resize({ width: w }).toBuffer());
    if (n >= .5) { tope = w; break; }
  }
  const anchos = [...new Set([800, tope].map(w => Math.min(w, meta.width)))];
  const buf = await mejorar(orig);
  const salida = [];
  for (const w of anchos) {
    const base = sharp(buf).resize({ width: w, withoutEnlargement: true });
    const h = Math.round(meta.height * w / meta.width);
    await base.clone().avif({ quality: 52, effort: 6 }).toFile(path.join(DEST, `${f.nombre}-${w}.avif`));
    await base.clone().webp({ quality: 78, effort: 5 }).toFile(path.join(DEST, `${f.nombre}-${w}.webp`));
    await base.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(path.join(DEST, `${f.nombre}-${w}.jpg`));
    salida.push({ w, h });
  }
  return { ...f, ancho: meta.width, alto: meta.height, anchos: salida, nitidez: await nitidez(orig), fuente: path.relative(RAIZ, fichero(f.origen)).replace(/\\/g, '/') };
}

const datos = {
  generado: new Date().toISOString().slice(0, 10),
  nota: 'Fotos suyas: las de su motor MrPlan (1600×1200 ampliadas por su servidor: blandas) y la mayor de su WordPress. Ninguna de EuroWeb. Color y niveles corregidos sin pintar nada; nunca se sirve un ancho que esté ampliado (nitidez medida). El número de cada apartamento sale del orden de su motor (hab2 = nº 1 … hab7 = nº 6): por confirmar.',
  galeria: [], fachada: null,
};
// las que ya están hechas no se rehacen (--todas para rehacerlas)
const todas = process.argv.includes('--todas');
const previo = fs.existsSync(path.join(RAIZ, 'data/fotos.json')) ? JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/fotos.json'), 'utf8')) : null;
for (const f of FOTOS) {
  const ya = previo && previo.galeria.find(x => x.nombre === f.nombre && x.origen === f.origen);
  const d = ya && !todas && ya.anchos.every(a => fs.existsSync(path.join(DEST, `${f.nombre}-${a.w}.jpg`))) ? { ...ya, ...f } : await una(f);
  datos.galeria.push(d);
  console.log(d.nombre.padEnd(22), `${d.ancho}×${d.alto}`, 'nitidez', d.nitidez, '→', d.anchos.map(a => a.w).join('/'));
}
// la de la parada 2: la que diga Casa (data/casa-foto.json, «foto»), si es una de las publicables; si no, la de por defecto
let fOrigen = FACHADA_DEFECTO;
try {
  const cf = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/casa-foto.json'), 'utf8'));
  const foto = String(cf.foto || '');
  if (/euroweb/i.test(foto)) console.log('AVISO: casa-foto.json apunta a una foto de EuroWeb: NO se publica; se usa', FACHADA_DEFECTO);
  else if (foto && fs.existsSync(path.join(RAIZ, foto))) fOrigen = 'ruta:' + foto;
} catch (e) { /* sin casa-foto.json todavía */ }
datos.fachada = await una(F(0, 'parada-2', 'fachada', fOrigen, ''));
console.log('fachada', datos.fachada.fuente, `${datos.fachada.ancho}×${datos.fachada.alto}`, 'nitidez', datos.fachada.nitidez, '→', datos.fachada.anchos.map(a => a.w).join('/'));
fs.writeFileSync(path.join(RAIZ, 'data/fotos.json'), JSON.stringify(datos, null, 1) + '\n');
console.log('→ img/fotos/ (' + (datos.galeria.length + 1) + ' fotos), data/fotos.json');
