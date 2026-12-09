"""Colores medidos: mediana RGB de recortes (al sol y a la sombra) en fotos de MrPlan y de EuroWeb (EuroWeb solo para medir).
El color propio de cada material (data/conjunto.json, «colores») se elige con el TONO y la SATURACIÓN de la mediana de
las muestras y una luminosidad entre la cara al sol y la de sombra (el render pone la luz). Salida: ref/raw/casa-colores.json
Uso: python -I -X utf8 scripts/casa-colores.py"""
import json, os, colorsys
import cv2, numpy as np
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
E, M = 'ref/origen/euroweb/', 'ref/origen/mrplan/'
MUESTRAS = {
 'revoco': [(E + 'exteriores-22.jpg', 1180, 640, 1240, 660, 'sol, ala'), (M + 'hab1-10.jpg', 1300, 430, 1390, 600, 'sol rasante, ala E'),
            (E + 'exteriores-30.jpg', 950, 120, 1200, 300, 'sol'), (E + 'recepcion-01.jpg', 470, 260, 560, 320, 'sombra, norte'),
            (E + 'exteriores-22.jpg', 420, 450, 560, 480, 'sombra de la cornisa'), (M + 'hab1-10.jpg', 700, 350, 830, 400, 'sombra, sur')],
 'sillar': [(M + 'hab1-10.jpg', 900, 720, 950, 880, 'sol'), (E + 'recepcion-01.jpg', 780, 360, 830, 460, 'sombra'),
            (E + 'exteriores-30.jpg', 950, 420, 1250, 620, 'sombra'), (E + 'exteriores-22.jpg', 250, 705, 360, 760, 'sombra')],
 'teja': [(M + 'hab1-10.jpg', 1000, 300, 1150, 330, 'sol'), (E + 'exteriores-22.jpg', 620, 350, 880, 390, 'sol, con juntas')],
 'madera_mirador': [(E + 'exteriores-22.jpg', 400, 680, 600, 700, 'sol'), (E + 'exteriores-22.jpg', 700, 672, 860, 700, 'sol')],
 'cornisa': [(E + 'exteriores-22.jpg', 300, 413, 1000, 422, 'sombra')],
 'terraza': [(M + 'hab1-11.jpg', 300, 1000, 520, 1150, 'sol, mojada'), (M + 'hab1-10.jpg', 720, 1000, 860, 1040, 'sombra')],
 'patio_losa': [(E + 'recepcion-01.jpg', 120, 650, 380, 720, 'sombra')],
 'patio_franja': [(E + 'recepcion-01.jpg', 600, 800, 640, 812, 'sol')],
 'patio_canto': [(E + 'recepcion-01.jpg', 600, 835, 720, 870, 'sol')],
 'chapa': [(E + 'recepcion-01.jpg', 220, 402, 440, 420, 'reflejo del cielo')],
 'agua': [(M + 'hab1-16.jpg', 400, 800, 900, 950, 'sol')],
 'cesped': [(M + 'hab1-10.jpg', 100, 950, 400, 1100, 'sol')],
}
out = {}
for k, lista in MUESTRAS.items():
    out[k] = []
    for f, x0, y0, x1, y1, luz in lista:
        im = cv2.imread(P(f)); r = im[y0:y1, x0:x1].reshape(-1, 3); b, g, rr = np.median(r, 0)
        h, l, s = colorsys.rgb_to_hls(rr / 255, g / 255, b / 255)
        out[k].append({'foto': os.path.basename(f), 'recorte': [x0, y0, x1, y1], 'luz': luz,
                       'hex': '#%02x%02x%02x' % (int(rr), int(g), int(b)), 'tono': round(h * 360, 1), 'sat': round(s, 2), 'lum': round(l, 2)})
    print(k, [(m['hex'], m['tono'], m['sat'], m['lum']) for m in out[k]])
json.dump(out, open(P('ref/raw/casa-colores.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
