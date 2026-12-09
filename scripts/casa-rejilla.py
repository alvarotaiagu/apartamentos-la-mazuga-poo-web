"""Recorte de una foto con rejilla de coordenadas (px de la foto original) para medir a ojo con precisión.
Uso: python -I -X utf8 scripts/casa-rejilla.py <foto> x0 y0 x1 y1 <escala> <salida.jpg> [paso]"""
import cv2, sys
f, x0, y0, x1, y1, e, out = sys.argv[1], *map(int, sys.argv[2:6]), float(sys.argv[6]), sys.argv[7]
paso = int(sys.argv[8]) if len(sys.argv) > 8 else 20
im = cv2.imread(f)[y0:y1, x0:x1]
im = cv2.resize(im, None, fx=e, fy=e, interpolation=cv2.INTER_CUBIC)
base = im.copy()
for x in range((x0 // paso + 1) * paso, x1, paso):
    X = int((x - x0) * e); big = x % (paso * 5) == 0
    cv2.line(im, (X, 0), (X, im.shape[0]), (0, 255, 255) if big else (0, 140, 140), 1)
    if big: cv2.putText(im, str(x), (X + 2, 12), cv2.FONT_HERSHEY_SIMPLEX, .4, (0, 255, 255), 1)
for y in range((y0 // paso + 1) * paso, y1, paso):
    Y = int((y - y0) * e); big = y % (paso * 5) == 0
    cv2.line(im, (0, Y), (im.shape[1], Y), (0, 255, 255) if big else (0, 140, 140), 1)
    if big: cv2.putText(im, str(y), (2, Y - 2), cv2.FONT_HERSHEY_SIMPLEX, .4, (0, 255, 255), 1)
im = cv2.addWeighted(base, .55, im, .45, 0)
for x in range((x0 // (paso*5) + 1) * paso*5, x1, paso*5):
    cv2.putText(im, str(x), (int((x - x0) * e) + 2, 14), cv2.FONT_HERSHEY_SIMPLEX, .45, (0, 0, 255), 1)
for y in range((y0 // (paso*5) + 1) * paso*5, y1, paso*5):
    cv2.putText(im, str(y), (2, int((y - y0) * e) - 2), cv2.FONT_HERSHEY_SIMPLEX, .45, (0, 0, 255), 1)
cv2.imwrite(out, im, [cv2.IMWRITE_JPEG_QUALITY, 90])
