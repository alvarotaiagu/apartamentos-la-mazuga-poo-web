"""«La casa por dentro» pintada por software (sin WebGL): corre scripts/casa-dentro-prueba.mjs (dentro.js en Node con un
renderer falso; falla si no monta, si faltan rótulos o si una estancia no abre su foto), pinta cada vista que vuelca
—búfer de profundidad y Lambert a mano, sin vidrios ni sombras— y encima los rótulos donde los pone dentro.js.
Salida: ref/casa-prueba/dentro.jpg (cuatro vistas) y ref/casa-prueba/dentro-cifras.json.
Uso: python -I -X utf8 scripts/casa-dentro-prueba.py"""
import cv2, numpy as np, json, os, subprocess, math, tempfile
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
tmp = os.path.join(tempfile.gettempdir(), 'mazuga-dentro-escena.json')
r = subprocess.run(['node', P('scripts/casa-dentro-prueba.mjs'), tmp], capture_output=True, cwd=RAIZ)
salida = r.stdout.decode('utf-8', 'replace')
if r.returncode: raise SystemExit('la prueba de dentro.js falla:\n' + salida + r.stderr.decode('utf-8', 'replace')[-2000:])
cifras = json.loads(salida)
V = json.load(open(tmp, encoding='utf-8'))['vistas']
SOL = np.array([-.45, .8, .6]); SOL /= np.linalg.norm(SOL)

def pintar(v, W=1280, H=720):
    c = v['cam']; pos = np.array(c['pos']); fw = np.array(c['mira']) - pos; fw /= np.linalg.norm(fw)
    de = np.cross(fw, [0, 1, 0]); de /= np.linalg.norm(de); ar = np.cross(de, fw)
    f = H / 2 / math.tan(math.radians(c['fov']) / 2)
    img = np.full((H, W, 3), (222, 230, 232), np.uint8); zb = np.zeros((H, W))
    T = np.array(v['tris'], float); C = np.array(v['cols'], float)
    d = T - pos; z = d @ fw; ok = (z > .1).all(1)
    x = f * (d @ de) / np.where(z > .1, z, 1) + W / 2; y = H / 2 - f * (d @ ar) / np.where(z > .1, z, 1)
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); nn = np.linalg.norm(n, axis=1); ok &= nn > 1e-12
    n = n / np.maximum(nn, 1e-12)[:, None]; n[((pos - T.mean(1)) * n).sum(1) < 0] *= -1
    col = np.clip(C * (.5 + .5 * np.clip(n @ SOL, 0, None))[:, None], 0, 255)[:, ::-1]
    for i in np.nonzero(ok)[0]:
        X, Y, IZ = x[i], y[i], 1 / z[i]
        x0, x1 = max(0, int(X.min())), min(W - 1, int(math.ceil(X.max()))); y0, y1 = max(0, int(Y.min())), min(H - 1, int(math.ceil(Y.max())))
        if x1 < x0 or y1 < y0: continue
        try: a, b, cc = np.linalg.solve(np.array([[X[0], Y[0], 1], [X[1], Y[1], 1], [X[2], Y[2], 1]]), IZ)
        except np.linalg.LinAlgError: continue
        m = np.zeros((y1 - y0 + 1, x1 - x0 + 1), np.uint8)
        cv2.fillConvexPoly(m, np.round(np.stack([X - x0, Y - y0], 1) * 16).astype(np.int32), 1, cv2.LINE_8, 4)
        ys, xs = np.nonzero(m)
        if not len(ys): continue
        zz = a * (xs + x0 + .5) + b * (ys + y0 + .5) + cc; gy, gx = ys + y0, xs + x0
        k = zz > zb[gy, gx]; zb[gy[k], gx[k]] = zz[k]; img[gy[k], gx[k]] = col[i]
    for rt in v['rotulos']:
        t = rt['texto']; (tw, th), _ = cv2.getTextSize(t, cv2.FONT_HERSHEY_SIMPLEX, .45, 1)
        cx, cy = int(rt['x']), int(rt['y']); fondo = (60, 60, 200) if rt['pulsado'] else (243, 244, 241)
        cv2.rectangle(img, (cx - tw // 2 - 7, cy - th // 2 - 6), (cx + tw // 2 + 7, cy + th // 2 + 6), fondo, -1)
        cv2.rectangle(img, (cx - tw // 2 - 7, cy - th // 2 - 6), (cx + tw // 2 + 7, cy + th // 2 + 6), (40, 40, 40), 1)
        cv2.putText(img, t, (cx - tw // 2, cy + th // 2), cv2.FONT_HERSHEY_SIMPLEX, .45, (255, 255, 255) if rt['pulsado'] else (30, 30, 30), 1, cv2.LINE_AA)
    cv2.putText(img, v['nombre'], (16, 34), cv2.FONT_HERSHEY_SIMPLEX, .8, (30, 30, 30), 2, cv2.LINE_AA)
    return img

imgs = [cv2.resize(pintar(v), (960, 540), interpolation=cv2.INTER_AREA) for v in V]
hoja = np.vstack([np.hstack(imgs[i:i + 2]) for i in range(0, len(imgs), 2)])
cv2.imwrite(P('ref/casa-prueba/dentro.jpg'), hoja, [cv2.IMWRITE_JPEG_QUALITY, 86])
json.dump(cifras, open(P('ref/casa-prueba/dentro-cifras.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps({k: cifras[k] for k in ('fallos', 'apartamentos', 'estanciasConFoto', 'estanciasSinFoto', 'triangulos')}, ensure_ascii=False))
