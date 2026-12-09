"""Paso 3 · Lámina rectificada en metros de una cara, desde la cámara ajustada de una foto.
Cara de u constante («u=20.63», recorre v) o de v constante («v=-1.70», recorre u). Rejilla de 0,5 m con números.
Uso: python -I -X utf8 scripts/casa-lamina.py <foto> <cara> a0 a1 y0 y1 <salida> [px_por_m] [du,dv]
     (du,dv: traslado del bloque, p. ej. -26.63,10.9 para el bloque oeste)"""
import json, math, os, sys
import cv2, numpy as np
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
n, cara = sys.argv[1], sys.argv[2]
a0, a1, y0, y1 = map(float, sys.argv[3:7]); out = sys.argv[7]
S = float(sys.argv[8]) if len(sys.argv) > 8 else 100
du, dv = map(float, sys.argv[9].split(',')) if len(sys.argv) > 9 else (0, 0)
cam = json.load(open(P(f'ref/raw/casa-camara-{n}.json'), encoding='utf-8'))
im = cv2.imread(P(cam['foto'])); H, W = im.shape[:2]
R = np.array(cam['R']); C = np.array(cam['pos']); f = cam['f_px']
b = math.radians(119.8); U = np.array([math.sin(b), -math.cos(b)]); V = np.array([-U[1], U[0]])
eje, val = cara.split('='); val = float(val)
w, h = int((a1 - a0) * S), int((y1 - y0) * S)
gx, gy = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5)
A = a0 + gx / S; Y = y1 - gy / S
if eje == 'v': uu, vv = A + du, np.full_like(A, val + dv)
else: uu, vv = np.full_like(A, val + du), A + dv
X = np.stack([uu * U[0] + vv * V[0], Y, uu * U[1] + vv * V[1]], -1) - C
d = X @ R.T
mx = (f * d[..., 0] / d[..., 2] + W / 2).astype(np.float32); my = (f * d[..., 1] / d[..., 2] + H / 2).astype(np.float32)
lam = cv2.remap(im, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
cv2.imwrite(out.replace('.jpg', '-limpia.png'), lam)
for i in range(math.ceil(a0 * 2), math.floor(a1 * 2) + 1):
    x = int((i / 2 - a0) * S); c = (0, 255, 255) if i % 2 == 0 else (0, 150, 150)
    cv2.line(lam, (x, 0), (x, h), c, 1)
    if i % 2 == 0: cv2.putText(lam, f'{i/2:g}', (x + 2, 14), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 255), 1)
for i in range(math.ceil(y0 * 2), math.floor(y1 * 2) + 1):
    y = int((y1 - i / 2) * S); c = (0, 255, 255) if i % 2 == 0 else (0, 150, 150)
    cv2.line(lam, (0, y), (w, y), c, 1)
    if i % 2 == 0: cv2.putText(lam, f'{i/2:g}', (2, y - 2), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 255), 1)
cv2.imwrite(out, lam, [cv2.IMWRITE_JPEG_QUALITY, 88])
