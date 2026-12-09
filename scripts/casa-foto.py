"""Paso 2 · data/casa-foto.json (la cámara de la foto de la parada 2) a partir del ajuste de casa-camara.py.
Uso: python -I -X utf8 scripts/casa-foto.py hab1-10"""
import json, os, sys, math
import numpy as np
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
n = sys.argv[1] if len(sys.argv) > 1 else 'hab1-10'
c = json.load(open(P(f'ref/raw/casa-camara-{n}.json'), encoding='utf-8'))
R = np.array(c['R']); C = np.array(c['pos'])
out = {
 'foto': c['foto'], 'pos': c['pos'], 'mira': c['mira'], 'fov': c['fov'], 'aspecto': round(c['ancho'] / c['alto'], 5),
 'ancho': c['ancho'], 'alto': c['alto'], 'alabeo_grados': c['alabeo_grados'],
 'marco': 'el de data/conjunto-huella.json: metros desde su origen, x este, y arriba, z sur; y = 0 = suelo de la terraza sur '
          'del bloque este al pie de su esquina SE (= y = 0 del grupo de crearCasa, la cota del conjunto; ver CASA.md «Cotas»)',
 'fov_es': 'vertical, en grados (THREE.PerspectiveCamera.fov); punto principal en el centro de la foto',
 'rumbo_grados': c['rumbo_grados'], 'cabeceo_grados': c['cabeceo_grados'], 'focal_px': c['f_px'],
 'altura_sobre_terraza_m': round(C[1], 2),
 'bloque': 'este (el de la recepción, que asoma a la derecha)',
 'como': 'ajuste por mínimos cuadrados de posición, giro y focal (scripts/casa-camara.py) con 9 esquinas medidas en la foto '
         '(esquinas SE y SO del núcleo y SE y NE del ala este, en suelo, zócalo y alero) sobre la huella del Catastro, más las tres '
         'fugas (scripts/casa-fugas.py) como dato blando. Error medio ' + str(c['error_px']['medio']) + ' px, máximo '
         + str(c['error_px']['max']) + ' px (en 1600 × 1200). Alturas que salen del mismo ajuste: zócalo ' + str(c['incognitas']['hz'])
         + ' m, alero del núcleo ' + str(c['incognitas']['hc']) + ' m, alero del ala ' + str(c['incognitas']['hw']) + ' m.',
 'aviso': 'La cámara está a ' + str(round(C[1], 1)) + ' m sobre la terraza (el fotógrafo, en lo alto del jardín en pendiente). En la parada 2 '
          'no vale la regla «nunca bajo el suelo»: si el terreno de Mundo queda por encima de la cámara, se ve el suelo por dentro; '
          'si queda muy por debajo, no pasa nada. alabeo: camara.rotateZ(alabeo en radianes) después de lookAt.',
 'medido': '2026-12-09',
}
json.dump(out, open(P('data/casa-foto.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps(out, ensure_ascii=False, indent=1))
