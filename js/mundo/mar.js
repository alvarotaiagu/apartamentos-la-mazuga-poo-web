/* ------------------------------------------------------------------
   El Cantábrico y la ría de Poo: un plano de agua al nivel medio del mar
   (sin marea: el cero del MDT05; dicho en MUNDO.md).
   - Llega hasta el horizonte por el norte (40 km) y, por el sur, solo
     hasta la costa en los bordes de la caja del relieve (fuera de la caja
     no hay tierra y el agua no puede asomar tierra adentro).
   - Transparente en la orilla y opaco en lo hondo: deja ver la ortofoto
     (la espuma y el turquesa de verdad) donde cubre poco. La profundidad
     sale de img/terreno/agua-1024.png (R = 0 orilla … 1 desde 12 m;
     G = es agua), que deja scripts/terreno.py para la caja entera.
   - Oleaje suave: la normal se ondula con unas pocas ondas largas que
     vienen del noroeste (el mar de fondo del Cantábrico). Avanza solo
     cuando se pinta un fotograma (tick): en reposo no fuerza a pintar.
   - Reflejo del cielo: el color del horizonte por Fresnel.
   Colores en sRGB (THREE.Color('#…')). Sin transmisión (vidrio) ni nada caro.
   ------------------------------------------------------------------ */
export function crearMar(THREE, { meta, agua, movil }) {
  const M = meta.mar || { y: -meta.casa.cota };
  const y = M.y;
  const [cx, cz] = meta.casa.xz;
  const gx0 = -cx - meta.ancho / 2, gz0 = -cz - meta.alto / 2, gx1 = gx0 + meta.ancho, gz1 = gz0 + meta.alto;
  // el contorno del agua (x, z): dentro de la caja llega hasta el borde sur (el relieve tapa lo que no es mar); fuera, solo
  // hasta la línea de costa de cada borde (meta.mar.costa = [z en el borde oeste, z en el borde este])
  const [co, ce] = M.costa || [gz0 + 2000, gz0 + 2000];
  const LEJOS = 40000;
  const contorno = [
    [-LEJOS, -LEJOS], [LEJOS, -LEJOS], [LEJOS, ce - 30], [gx1, ce - 30], [gx1, gz1], [gx0, gz1], [gx0, co - 30], [-LEJOS, co - 30],
  ];
  const forma = new THREE.Shape(contorno.map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(forma);
  g.rotateX(-Math.PI / 2);                                   // (x, −z) en el plano → (x, 0, z)
  g.computeVertexNormals();

  const u = {
    uAgua: { value: agua },
    uCaja: { value: new THREE.Vector4(gx0, gz0, meta.ancho, meta.alto) },
    uT: { value: 0 },
    uCielo: { value: new THREE.Color('#c8dbef') },
    uPoco: { value: new THREE.Color('#5c9e98') },            // agua somera sobre arena (medido a ojo en la ortofoto de la ría)
    uHondo: { value: new THREE.Color('#1f4a57') },           // el Cantábrico hondo, verde azulado
  };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .32, metalness: 0, transparent: true, depthWrite: false });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec2 vMarXZ;\n' + sh.vertexShader
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vMarXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = `uniform sampler2D uAgua; uniform vec4 uCaja; uniform float uT; uniform vec3 uCielo, uPoco, uHondo;
varying vec2 vMarXZ;
float hondo() {
  vec2 uv = (vMarXZ - uCaja.xy) / uCaja.zw;
  uv.y = 1.0 - uv.y;                                       // la fila 0 de la imagen es el norte (flipY de TextureLoader)
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return 1.0;
  vec4 a = texture2D(uAgua, uv);
  return a.g < .5 ? 1.0 : a.r;
}
vec2 olas(vec2 p) {
  // derivadas de una suma de ondas (dirección, longitud de onda en m, amplitud relativa)
  vec2 d = vec2(0.0);
  const int N = 4;
  vec3 W[4];
  W[0] = vec3(.62, .78, 46.0); W[1] = vec3(.35, .94, 21.0); W[2] = vec3(.86, .5, 9.5); W[3] = vec3(-.2, .98, 5.2);
  for (int i = 0; i < N; i++) {
    vec2 dir = normalize(W[i].xy);
    float k = 6.2832 / W[i].z, c = sqrt(9.8 / k);
    float f = k * (dot(dir, p) - c * uT);
    d += dir * cos(f) * k * (.06 * W[i].z / 46.0 + .012);
  }
  return d;
}
` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  float hM = hondo();
  diffuseColor.rgb = mix(uPoco, uHondo, smoothstep(.0, .6, hM));
  diffuseColor.a = mix(.28, .96, smoothstep(.0, .45, hM));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {
    float lejos = smoothstep(300.0, 4000.0, length(vViewPosition));
    vec2 dO = olas(vMarXZ) * (1.0 - .75 * lejos);
    vec3 nW = normalize(vec3(-dO.x, 1.0, -dO.y));
    normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
  }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
    totalEmissiveRadiance += uCielo * (.06 + .55 * fres) * smoothstep(.0, .3, hM);
  }`);
  };
  mat.customProgramCacheKey = () => 'mar-cantabrico';
  const malla = new THREE.Mesh(g, mat);
  malla.position.y = y;
  malla.renderOrder = 1;
  malla.frustumCulled = false;
  malla.receiveShadow = !movil;
  malla.name = 'mar';
  return {
    malla, y,
    /** avanza el oleaje (solo cuando se pinta un fotograma) */
    tick(dt) { u.uT.value = (u.uT.value + dt) % 3600; },
    /** el color del horizonte (sRGB, 0–1) que refleja el agua */
    cielo(rgb) { u.uCielo.value.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace); },
  };
}
