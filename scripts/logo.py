# Su rótulo, redibujado en vector: el emblema pintado a pincel (cielo, la ría, los dos prados y la roca de La Mazuga) con
# «Cueto Mazuga» y «APARTAMENTOS». Fuente: el logo.png de su motor MrPlan (ref/raw/web-logo-mrplan.png, 1300×250; el
# rótulo ocupa 290×150 px). Se lee bien, así que se CALCA fiel (no se reinventa): cada color por separado, ampliado ×8 en
# bicúbico, cada píxel al color de su paleta más cercano (en Lab), la máscara suavizada y cortada al 50 % y trazada con
# potrace. Las letras de «Cueto Mazuga» son de pincel (bordes irregulares a propósito): el calco las respeta.
# «APARTAMENTOS» son mayúsculas de palo seco de 7 px de alto en el original: se calcan igual (a tamaño de cabecera no se
# leen; en la web va como texto aparte cuando hace falta).
#   python -I -X utf8 scripts/logo.py
# Salida: img/logo.svg (completo), img/logo-emblema.svg (solo el emblema) y la paleta medida en ref/raw/web-logo-paleta.json.
import json
from pathlib import Path
import numpy as np
import cv2
import potrace
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
im = np.array(Image.open(RAIZ / 'ref/raw/web-logo-mrplan.png').convert('RGB'))[44:194, 56:346]
K = 8
big = cv2.resize(im, None, fx=K, fy=K, interpolation=cv2.INTER_CUBIC)
lab = cv2.cvtColor(big, cv2.COLOR_RGB2LAB).astype(np.float32)

# paleta: semillas a ojo sobre el k-means y luego se MIDE cada color como mediana de sus píxeles «puros»
SEMILLAS = {
    'fondo': (253, 254, 252),
    'cielo': (91, 175, 249),
    'ria': (6, 108, 216),
    'prado': (78, 160, 42),       # el prado oscuro de la izquierda
    'lima': (151, 192, 16),       # el prado claro de la derecha
    'roca': (106, 117, 111),      # la roca y las letras
}
nombres = list(SEMILLAS)
sem = np.array([cv2.cvtColor(np.uint8([[c]]), cv2.COLOR_RGB2LAB)[0, 0] for c in SEMILLAS.values()], np.float32)
d = ((lab[:, :, None, :] - sem[None, None]) ** 2).sum(-1)
cls = d.argmin(-1)
# el prado oscuro y el claro solo se distinguen bien por el sitio: la izquierda del emblema es el oscuro
H, W = cls.shape
medido = {}
small_cls = cv2.resize(cls.astype(np.uint8), (im.shape[1], im.shape[0]), interpolation=cv2.INTER_NEAREST)
for i, n in enumerate(nombres):
    m = (small_cls == i)
    m = cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8)).astype(bool)
    if m.sum() < 5:
        m = small_cls == i
    medido[n] = '#%02x%02x%02x' % tuple(int(v) for v in np.median(im[m], 0))
# las letras «APARTAMENTOS» son azules (como el cielo, algo más oscuras): se miden aparte en su franja
fr = im[128:150]
azul = (fr[:, :, 2].astype(int) - fr[:, :, 0] > 60)
medido['apartamentos'] = '#%02x%02x%02x' % tuple(int(v) for v in np.median(fr[azul], 0))
print('paleta medida', medido)

# franjas: emblema (arriba), «Cueto Mazuga», «APARTAMENTOS»
y_emb = int(78 * K)       # el emblema acaba hacia y = 75 del recorte
y_apt = int(126 * K)


def trazar(mask, alpha=1.0, turd=40, blando=False):
    m = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), K * .55) > (.42 if blando else .5)
    bm = potrace.Bitmap(~m)   # potracer: «encendido» = False
    plist = bm.trace(turdsize=turd, alphamax=alpha, opticurve=True, opttolerance=.3)
    partes = []
    for c in plist:
        s = c.start_point
        p = [f'M{s.x / K:.2f} {s.y / K:.2f}']
        for seg in c.segments:
            if seg.is_corner:
                p.append(f'L{seg.c.x / K:.2f} {seg.c.y / K:.2f}L{seg.end_point.x / K:.2f} {seg.end_point.y / K:.2f}')
            else:
                p.append(f'C{seg.c1.x / K:.2f} {seg.c1.y / K:.2f} {seg.c2.x / K:.2f} {seg.c2.y / K:.2f} {seg.end_point.x / K:.2f} {seg.end_point.y / K:.2f}')
        partes.append(''.join(p) + 'Z')
    return ''.join(partes)


yy = np.arange(H)[:, None]
xx = np.arange(W)[None, :]
capas = []
emb = yy < y_emb
cx = W * .42   # el prado oscuro queda a la izquierda de aquí
for n, color in [('cielo', medido['cielo']), ('ria', medido['ria']), ('prado', medido['prado']), ('lima', medido['lima']), ('roca', medido['roca'])]:
    i = nombres.index(n)
    m = (cls == i) & emb
    if n in ('prado', 'lima'):
        verde = ((cls == nombres.index('prado')) | (cls == nombres.index('lima'))) & emb
        m = verde & ((xx < cx) if n == 'prado' else (xx >= cx))
    # fuera los flecos de un píxel que deja el suavizado del JPG entre dos colores (apertura de 1 px del original)
    m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(K * 1.4), int(K * 1.4)))).astype(bool)
    capas.append((n, color, trazar(m, turd=40 if n != 'cielo' else 900)))
letras = (cls == nombres.index('roca')) & (yy >= y_emb) & (yy < y_apt)
capas.append(('letras', medido['roca'], trazar(letras, alpha=1.0, turd=60)))
# «APARTAMENTOS»: azul y pequeño. Se toma lo que no es fondo en su franja
fondo = (cls == nombres.index('fondo'))
# las letras miden 1 px de trazo en el original: se toma el «azul» continuo (B − R) de la ampliación y se corta bajo
# para no adelgazarlas; solo en la caja del texto (a la derecha asoma el borde de la banda verde del motor)
azulado = np.clip((big[:, :, 2].astype(np.float32) - big[:, :, 0]) / 140, 0, 1)
apt = (azulado > .33) & (yy >= y_apt) & (xx < 240 * K)
# a 7 px de alto el calco rompe las letras: se COMPONEN con la misma caja, mayúsculas de palo seco finas y espaciadas
# (Bricolage Grotesque a peso 380, la letra de la web) y se reparten en el ancho exacto que ocupan en el original.
ys_, xs_ = np.where(apt)
ax0, ax1, ay0, ay1 = xs_.min() / K, xs_.max() / K, ys_.min() / K, ys_.max() / K
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
fnt = instancer.instantiateVariableFont(TTFont(RAIZ / 'fuentes/bricolage-latin.woff2'), {'wght': 380, 'wdth': 100, 'opsz': 14})
gs = fnt.getGlyphSet(); cmap = fnt.getBestCmap(); cap = fnt['OS/2'].sCapHeight
TXT = 'APARTAMENTOS'
esc = (ay1 - ay0) / cap
anchos = [gs[cmap[ord(c)]].width * esc for c in TXT]
hueco = ((ax1 - ax0) - sum(anchos)) / (len(TXT) - 1)
pen = SVGPathPen(gs); x = ax0
for c, w in zip(TXT, anchos):
    gs[cmap[ord(c)]].draw(TransformPen(pen, (esc, 0, 0, -esc, x, ay1)))
    x += w + hueco
capas.append(('apartamentos', medido['apartamentos'], pen.getCommands()))
fondo = fondo | ((yy >= y_apt) & (xx >= 240 * K))

# caja de cada parte (para recortar el emblema solo)
def caja(mask):
    ys, xs = np.where(mask)
    return xs.min() / K, ys.min() / K, xs.max() / K, ys.max() / K

x0, y0, x1, y1 = caja((~fondo))
xe0, ye0, xe1, ye1 = caja((~fondo) & emb)
pad = 2


def svg(vb, partes, titulo):
    g = '\n'.join(f'  <path class="logo-{n}" fill="{c}" fill-rule="evenodd" d="{d}"/>' for n, c, d in partes)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="{titulo}">\n'
            f'  <title>{titulo}</title>\n{g}\n</svg>\n')


vb_todo = f'{x0 - pad:.1f} {y0 - pad:.1f} {x1 - x0 + 2 * pad:.1f} {y1 - y0 + 2 * pad:.1f}'
vb_emb = f'{xe0 - pad:.1f} {ye0 - pad:.1f} {xe1 - xe0 + 2 * pad:.1f} {ye1 - ye0 + 2 * pad:.1f}'
(RAIZ / 'img').mkdir(exist_ok=True)
(RAIZ / 'img/logo.svg').write_text(svg(vb_todo, capas, 'Cueto Mazuga, apartamentos'), encoding='utf-8')
(RAIZ / 'img/logo-emblema.svg').write_text(svg(vb_emb, capas[:5], 'Cueto Mazuga'), encoding='utf-8')
(RAIZ / 'ref/raw/web-logo-paleta.json').write_text(json.dumps({'fuente': 'ref/raw/web-logo-mrplan.png (su motor MrPlan)', 'paleta': medido, 'viewBox': vb_todo, 'viewBoxEmblema': vb_emb, 'capas': {n: d for n, c, d in capas}}, ensure_ascii=False, indent=1), encoding='utf-8')
for n, c, dd in capas:
    print(f'  {n:13s} {c} {len(dd):6d} car.')
print('→ img/logo.svg', vb_todo, '· img/logo-emblema.svg', vb_emb)
