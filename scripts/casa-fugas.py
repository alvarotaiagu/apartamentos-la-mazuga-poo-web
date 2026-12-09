"""Puntos de fuga de una foto (LSD + RANSAC), como scripts/casa-camara.py de C'Ambrosio, para fotos que
enseñan DOS caras (tres fugas ortogonales → focal y punto principal). Uso:
python -I -X utf8 scripts/casa-fugas.py <foto> <salida.json> <zona_sur x0,y0,x1,y1> <zona_lado x0,y0,x1,y1>
Las zonas son rectángulos de la foto donde están las líneas horizontales de cada cara."""
import cv2, numpy as np, json, sys
foto, salida = sys.argv[1], sys.argv[2]
zs = [list(map(float, z.split(','))) for z in sys.argv[3:5]]
im = cv2.imread(foto); g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); H, W = g.shape
L = cv2.createLineSegmentDetector(0).detect(g)[0].reshape(-1, 4)
d = np.hypot(L[:, 2] - L[:, 0], L[:, 3] - L[:, 1]); k = d > 25; L, d = L[k], d[k]
ang = np.degrees(np.arctan2(L[:, 3] - L[:, 1], L[:, 2] - L[:, 0])) % 180
mx, my = (L[:, 0] + L[:, 2]) / 2, (L[:, 1] + L[:, 3]) / 2
def recta(l): return np.cross([l[0], l[1], 1.], [l[2], l[3], 1.])
def fuga(sel, umbral=0.7, it=5000):
    S = L[sel]; w = d[sel]
    ls = np.array([recta(l) for l in S]); ls /= np.linalg.norm(ls[:, :2], axis=1)[:, None]
    mids = np.c_[(S[:, 0] + S[:, 2]) / 2, (S[:, 1] + S[:, 3]) / 2]
    dirs = np.c_[S[:, 2] - S[:, 0], S[:, 3] - S[:, 1]]; dirs /= np.linalg.norm(dirs, axis=1)[:, None]
    def coseno(v):
        if abs(v[2]) < 1e-12: t = np.tile(v[:2] / np.linalg.norm(v[:2]), (len(S), 1))
        else: t = v[:2] / v[2] - mids; t /= np.linalg.norm(t, axis=1)[:, None]
        return np.abs((t * dirs).sum(1))
    rng = np.random.default_rng(7); mejor = None
    for _ in range(it):
        i, j = rng.choice(len(S), 2, replace=False); v = np.cross(ls[i], ls[j])
        if np.linalg.norm(v) < 1e-12: continue
        inl = coseno(v) > np.cos(np.radians(umbral)); s = w[inl].sum()
        if mejor is None or s > mejor[0]: mejor = (s, v, inl)
    _, v, inl = mejor
    for _ in range(3):
        A = ls[inl] * np.sqrt(w[inl])[:, None]; v = np.linalg.svd(A)[2][-1]
        inl = coseno(v) > np.cos(np.radians(umbral))
    return v / v[2], int(inl.sum()), S[inl]
def zona(z): return (mx > z[0]) & (mx < z[2]) & (my > z[1]) & (my < z[3])
vv, nv, Sv = fuga((ang > 70) & (ang < 110) & (zona(zs[0]) | zona(zs[1])))
va, na, Sa = fuga(((ang < 40) | (ang > 140)) & zona(zs[0]))
vb, nb, Sb = fuga(((ang < 40) | (ang > 140)) & zona(zs[1]))
# punto principal = ortocentro del triángulo de fugas; focal
def orto(a, b, c):
    A = np.array([[c[0] - b[0], c[1] - b[1]], [c[0] - a[0], c[1] - a[1]]])
    r = np.array([a[0] * (c[0] - b[0]) + a[1] * (c[1] - b[1]), b[0] * (c[0] - a[0]) + b[1] * (c[1] - a[1])])
    return np.linalg.solve(A, r)
pp = orto(vv[:2], va[:2], vb[:2])
fc = lambda p, a, b: float(np.sqrt(max(0, -np.dot(a - p, b - p))))
c = np.array([W / 2, H / 2])
res = {'foto': foto, 'ancho': W, 'alto': H, 'vertical': vv[:2].tolist(), 'cara_a': va[:2].tolist(), 'cara_b': vb[:2].tolist(),
       'segmentos': [nv, na, nb], 'pp_ortocentro': pp.tolist(),
       'f_centro': {'v-a': fc(c, vv[:2], va[:2]), 'v-b': fc(c, vv[:2], vb[:2]), 'a-b': fc(c, va[:2], vb[:2])},
       'f_orto': fc(pp, va[:2], vb[:2])}
print(json.dumps(res, indent=1))
json.dump(res, open(salida, 'w', encoding='utf-8'), indent=1)
out = im.copy()
for S, col in ((Sv, (0, 0, 255)), (Sa, (0, 200, 0)), (Sb, (255, 120, 0))):
    for l in S: cv2.line(out, (int(l[0]), int(l[1])), (int(l[2]), int(l[3])), col, 2)
cv2.imwrite(salida.replace('.json', '.jpg'), cv2.resize(out, (W * 800 // W, H * 800 // W)), [cv2.IMWRITE_JPEG_QUALITY, 85])
