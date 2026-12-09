"""Comprobación rápida de una cámara: dibuja sobre la foto el alambre de la caja principal, las alas y las líneas
de zócalo con las alturas ajustadas. Uso: python -I -X utf8 scripts/casa-alambre.py hab1-10"""
import json, math, os, sys
import cv2, numpy as np
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
n = sys.argv[1]
cam = json.load(open(P(f'ref/raw/casa-camara-{n}.json'), encoding='utf-8'))
im = cv2.imread(P(cam['foto'])); H, W = im.shape[:2]
R = np.array(cam['R']); C = np.array(cam['pos']); f = cam['f_px']
I = cam['incognitas']
b = math.radians(119.8); U = np.array([math.sin(b), -math.cos(b)]); V = np.array([-U[1], U[0]])
def pr(u, v, y):
    xz = u * U + v * V; X = np.array([xz[0], y, xz[1]]); d = R @ (X - C)
    return (int(f * d[0] / d[2] + W / 2), int(f * d[1] / d[2] + H / 2)) if d[2] > .1 else None
def caja(u0, u1, v0, v1, y0, y1, col):
    for y in (y0, y1):
        q = [pr(u0, v0, y), pr(u1, v0, y), pr(u1, v1, y), pr(u0, v1, y)]
        for i in range(4):
            if q[i] and q[(i + 1) % 4]: cv2.line(im, q[i], q[(i + 1) % 4], col, 2)
    for (u, v) in ((u0, v0), (u1, v0), (u1, v1), (u0, v1)):
        a, c = pr(u, v, y0), pr(u, v, y1)
        if a and c: cv2.line(im, a, c, col, 2)
du, dv = (0, 0) if len(sys.argv) < 3 else map(float, sys.argv[2].split(','))
for (du, dv) in ((0, 0), (-26.63, 10.9)):
    caja(6.72 + du, 20.63 + du, -10.68 + dv, -1.70 + dv, 0, I.get('hc', 7), (255, 0, 255))
    caja(6.72 + du, 20.63 + du, -10.68 + dv, -1.70 + dv, 0, I.get('hz', 3), (0, 255, 255))
    caja(20.63 + du, 23.89 + du, -8.44 + dv, -3.96 + dv, 0, I.get('hw', 6), (0, 255, 0))
    caja(3.47 + du, 6.72 + du, -8.44 + dv, -3.96 + dv, 0, I.get('hw', 6), (0, 255, 0))
    for p in [(10.2, 12.0), (15.37, 17.17)]: caja(p[0] + du, p[1] + du, -3.22 + dv, -1.97 + dv, I.get('hc', 7), I.get('hc', 7) + 1.5, (255, 255, 0))
cv2.imwrite(P(f'ref/casa-prueba/alambre-{n}.jpg'), im, [cv2.IMWRITE_JPEG_QUALITY, 85])
