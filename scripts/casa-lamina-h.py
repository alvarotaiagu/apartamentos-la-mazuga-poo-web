"""Lámina por homografía de 4 puntos (para fotos casi de frente sin cámara ajustada, p. ej. euroweb/exteriores-22).
Uso: python -I -X utf8 scripts/casa-lamina-h.py <foto> "u,y:px,py;..." a0 a1 y0 y1 <salida> [px_por_m]"""
import math, sys
import cv2, numpy as np
foto, pares = sys.argv[1], sys.argv[2]
a0, a1, y0, y1 = map(float, sys.argv[3:7]); sg = 1 if a1 > a0 else -1; out = sys.argv[7]; S = float(sys.argv[8]) if len(sys.argv) > 8 else 70
src, dst = [], []
for p in pares.split(';'):
    m, q = p.split(':'); u, y = map(float, m.split(',')); px, py = map(float, q.split(','))
    dst.append([(u - a0) * S * sg, (y1 - y) * S]); src.append([px, py])
Hm = cv2.getPerspectiveTransform(np.float32(src), np.float32(dst)) if len(src) == 4 else cv2.findHomography(np.float32(src), np.float32(dst))[0]
im = cv2.imread(foto)
w, h = int(abs(a1 - a0) * S), int((y1 - y0) * S)
lam = cv2.warpPerspective(im, Hm, (w, h), flags=cv2.INTER_CUBIC)
cv2.imwrite(out.replace('.jpg', '-limpia.png'), lam)
for i in range(math.ceil(min(a0, a1) * 2), math.floor(max(a0, a1) * 2) + 1):
    x = int((i / 2 - a0) * S * sg); cv2.line(lam, (x, 0), (x, h), (0, 255, 255) if i % 2 == 0 else (0, 150, 150), 1)
    if i % 2 == 0: cv2.putText(lam, f'{i/2:g}', (x + 2, 14), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 255), 1)
for i in range(math.ceil(y0 * 2), math.floor(y1 * 2) + 1):
    y = int((y1 - i / 2) * S); cv2.line(lam, (0, y), (w, y), (0, 255, 255) if i % 2 == 0 else (0, 150, 150), 1)
    if i % 2 == 0: cv2.putText(lam, f'{i/2:g}', (2, y - 2), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 255), 1)
cv2.imwrite(out, lam, [cv2.IMWRITE_JPEG_QUALITY, 88])
