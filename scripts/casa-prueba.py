"""La prueba de fidelidad, sin WebGL.
Pinta el conjunto (casa-modelo.js, volcado por scripts/casa-geometria.mjs) por software —búfer de
profundidad (1/z plano por polígono) y Lambert a mano— desde la cámara de la foto (data/casa-foto.json)
y lo superpone a la foto. Además, vistas desde fuera (portada desde el jardín SO, sureste, norte con
el patio y la recepción, noroeste y cenital) en una hoja de contactos.

Salida en ref/casa-prueba/: superpuesta-fundido.jpg (50 %), superpuesta-diferencia.jpg,
superpuesta-bordes.jpg (contornos del modelo en amarillo y silueta contra el cielo en magenta sobre la
foto), modelo-desde-la-foto.jpg, vistas.jpg y cifras.json (las cifras de abajo).

Cifras (solo dicen cuánto casan los contornos; no que «se vea bien»):
  - bordes: distancia de cada píxel de contorno del modelo al borde más cercano de la foto (Canny);
    mediana, media y % a menos de 3 y 6 px (en 1600 × 1200).
  - cielo: en la caja del edificio, % de píxeles en que modelo y foto coinciden en «cielo / no cielo».
Uso: python -I -X utf8 scripts/casa-prueba.py [--rapida]"""
import cv2, numpy as np, json, os, subprocess, math, sys, time
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
RAPIDA = '--rapida' in sys.argv
t0 = time.time()

def cargar(ligera):
    out = subprocess.run(['node', P('scripts/casa-geometria.mjs')] + (['--ligera'] if ligera else []), capture_output=True, cwd=RAIZ)
    if out.returncode: raise SystemExit(out.stderr.decode('utf-8', 'replace'))
    g = json.loads(out.stdout)
    Q = np.array(g['quads'], np.float64)                       # (n, 4, 3)
    qc = np.array([[(c >> 16) & 255, (c >> 8) & 255, c & 255] for c in g['cols']], np.float64)
    T = np.array(g['tris'], np.float64)                        # (m, 3, 3)
    tc = np.array(g['tcol'], np.float64).mean(1) * 255
    return dict(Q=Q, qc=qc, qk=np.array(g['kinds']), T=T, tc=tc, n=g['n'])

def camara(pos, mira, fov, W, H, alabeo=0.0):
    pos = np.array(pos, float); fw = np.array(mira, float) - pos; fw /= np.linalg.norm(fw)
    de = np.cross(fw, [0, 1, 0]); de /= np.linalg.norm(de); ar = np.cross(de, fw)
    a = math.radians(alabeo); de, ar = de * math.cos(a) + ar * math.sin(a), ar * math.cos(a) - de * math.sin(a)
    f = H / 2 / math.tan(math.radians(fov) / 2)
    return pos, fw, de, ar, f, W, H

CIELO = np.array((235, 206, 160), np.uint8)                   # BGR
def pintar(g, cam, sol, fondo=None, sin=('interior',), solo=None):
    pos, fw, de, ar, f, W, H = cam
    img = np.empty((H, W, 3), np.uint8); img[:] = CIELO
    if fondo is not None: img[:] = fondo
    zb = np.zeros((H, W), np.float64)
    marca = np.zeros((H, W), np.uint8)                       # 1 = edificio, 2 = huecos y carpintería
    sol = np.array(sol, float); sol /= np.linalg.norm(sol)
    for polis, cols, kinds, cerrada in ((g['Q'], g['qc'], g['qk'], True), (g['T'], g['tc'], None, False)):
        keep = np.ones(len(polis), bool)
        if kinds is not None:
            for k in sin: keep &= kinds != k
            if solo is not None: keep &= np.isin(kinds, solo)
        elif solo is not None and 'teja' not in solo: continue
        Pp, C = polis[keep], cols[keep]
        K = kinds[keep] if kinds is not None else np.full(len(Pp), 'teja')
        d = Pp - pos; z = d @ fw
        ok = (z > .3).all(1)
        x = f * (d @ de) / np.where(z > .3, z, 1) + W / 2; y = H / 2 - f * (d @ ar) / np.where(z > .3, z, 1)
        ok &= (x.max(1) >= 0) & (x.min(1) <= W) & (y.max(1) >= 0) & (y.min(1) <= H)
        n = np.cross(Pp[:, 1] - Pp[:, 0], Pp[:, 2] - Pp[:, 0]); nn = np.linalg.norm(n, axis=1); ok &= nn > 1e-10
        n = n / np.maximum(nn, 1e-12)[:, None]
        cen = Pp.mean(1); haciaCam = ((pos - cen) * n).sum(1)
        if cerrada:
            ok &= haciaCam > 0                                      # caras de atrás de las cajas, fuera
        else:
            n[haciaCam < 0] *= -1
        luz = .42 + .58 * np.clip(n @ sol, 0, None)
        Cc = np.clip(C * luz[:, None], 0, 255)[:, ::-1]
        for i in np.nonzero(ok)[0]:
            X, Y, IZ = x[i], y[i], 1 / z[i]
            x0, x1 = max(0, int(X.min())), min(W - 1, int(math.ceil(X.max()))); y0, y1 = max(0, int(Y.min())), min(H - 1, int(math.ceil(Y.max())))
            if x1 < x0 or y1 < y0: continue
            # 1/z es afín en pantalla sobre un polígono plano: plano por tres vértices
            A = np.array([[X[0], Y[0], 1], [X[1], Y[1], 1], [X[2], Y[2], 1]])
            try: a, b, c = np.linalg.solve(A, IZ[:3])
            except np.linalg.LinAlgError: continue
            m = np.zeros((y1 - y0 + 1, x1 - x0 + 1), np.uint8)
            cv2.fillConvexPoly(m, np.round(np.stack([X - x0, Y - y0], 1) * 16).astype(np.int32), 1, cv2.LINE_8, 4)
            ys, xs = np.nonzero(m)
            if not len(ys): continue
            zz = a * (xs + x0 + .5) + b * (ys + y0 + .5) + c
            gy, gx = ys + y0, xs + x0
            delante = zz > zb[gy, gx]
            gy, gx = gy[delante], gx[delante]
            zb[gy, gx] = zz[delante]; img[gy, gx] = Cc[i]
            k = K[i]
            marca[gy, gx] = 2 if k in ('vidrio', 'vidrioLuz', 'carpinteria', 'puerta', 'madera', 'cornisa', 'chapa') else (1 if k not in ('losa', 'cesped', 'agua', 'arbol', 'seto', 'piedra', 'tela') else 3)
    return img, marca

def guardar(nombre, img, q=86):
    cv2.imwrite(P('ref/casa-prueba', nombre), img, [cv2.IMWRITE_JPEG_QUALITY, q])

os.makedirs(P('ref/casa-prueba'), exist_ok=True)
G = cargar(False)
GL = cargar(True)
print('geometría', G['n'], 'ligera', GL['n'], f'{time.time() - t0:.0f} s')

# ---- 1. desde la cámara de la foto (hab1-10: mañana, sol del este-sureste)
foto = json.load(open(P('data/casa-foto.json'), encoding='utf-8'))
ph = cv2.imread(P(foto['foto'])); H, W = ph.shape[:2]
cam = camara(foto['pos'], foto['mira'], foto['fov'], W, H, foto.get('alabeo_grados', 0))
SOL_FOTO = (.77, .57, .28)
ren, marca = pintar(G, cam, SOL_FOTO, sin=('interior', 'arbol'))
guardar('modelo-desde-la-foto.jpg', ren)
guardar('superpuesta-fundido.jpg', cv2.addWeighted(ph, .5, ren, .5, 0))
dif = cv2.absdiff(cv2.GaussianBlur(ph, (0, 0), 2), cv2.GaussianBlur(ren, (0, 0), 2))
guardar('superpuesta-diferencia.jpg', cv2.convertScaleAbs(dif, alpha=1.6))
# contornos del modelo: cambios de color en el render, solo en el edificio (marca 1 y 2)
gris = cv2.cvtColor(ren, cv2.COLOR_BGR2GRAY)
bm = cv2.Canny(gris, 30, 90) > 0
edif = cv2.dilate(((marca == 1) | (marca == 2)).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
bm &= edif
cielo_m = (np.abs(ren.astype(int) - CIELO.astype(int)).sum(2) < 4)
sil = cv2.morphologyEx(cielo_m.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
sup = ph.copy(); sup[bm] = (0, 255, 255); sup[sil & edif] = (255, 0, 255)
guardar('superpuesta-bordes.jpg', sup, 90)
# cifras
bf = cv2.Canny(cv2.GaussianBlur(cv2.cvtColor(ph, cv2.COLOR_BGR2GRAY), (0, 0), 1.2), 40, 110)
dist = cv2.distanceTransform((bf == 0).astype(np.uint8), cv2.DIST_L2, 5)
dd = dist[bm]
ys, xs = np.nonzero(edif)
caja = (xs.min(), ys.min(), xs.max(), ys.max())
hsv = cv2.cvtColor(ph, cv2.COLOR_BGR2HSV)
cielo_f = (hsv[..., 0] > 95) & (hsv[..., 0] < 125) & (hsv[..., 1] > 40) & (hsv[..., 2] > 150)
x0, y0, x1, y1 = caja
cb = cielo_f[y0:y1, x0:x1] == cielo_m[y0:y1, x0:x1]
cifras = {
    'foto': foto['foto'], 'polígonos': {'cajas_caras': int(len(G['Q'])), 'tejado_triángulos': int(len(G['T']))},
    'bordes_px': {'mediana': round(float(np.median(dd)), 2), 'media': round(float(dd.mean()), 2),
                  'a_menos_de_3px_%': round(float((dd < 3).mean() * 100), 1), 'a_menos_de_6px_%': round(float((dd < 6).mean() * 100), 1),
                  'píxeles_de_contorno': int(bm.sum())},
    'cielo_coincide_%': round(float(cb.mean() * 100), 1), 'caja_del_edificio_px': [int(v) for v in caja],
    'nota': 'Cifras de contorno: el modelo contra los bordes de la foto (Canny). Los árboles de la foto tapan parte del bloque y suben la distancia; no dicen nada del color ni de cómo se ve.',
}

# ---- 2. vistas desde fuera (ligera, para ir rápido; el jardín y la recepción incluidos)
CENTRO = np.array([1.0, 3.0, 2.0])
SOL = (-.35, .75, .55)
vistas = []
for nombre, az, dist_, alt, mira, fov in [
        ('portada: desde el jardin SO', 205, 52, 14, CENTRO + [0, 0, -3], 40),
        ('sureste', 140, 48, 12, CENTRO, 40),
        ('norte: patio y recepcion', 345, 46, 16, CENTRO + [6, 0, -8], 40),
        ('noroeste', 300, 45, 12, CENTRO, 40),
        ('cenital (norte arriba)', None, 75, 0, CENTRO, 45),
        ('el bloque este desde la terraza SE', 155, 22, 4, np.array([12.0, 4.5, 2.0]), 50)]:
    if az is None:
        pos = CENTRO + [0, dist_, .01]
        c = camara(pos, CENTRO, fov, 900, 600)
    else:
        a = math.radians(az); pos = mira + np.array([math.sin(a) * dist_, alt, -math.cos(a) * dist_])
        c = camara(pos, mira, fov, 900, 600)
    fondo = np.empty((600, 900, 3), np.uint8); fondo[:] = CIELO; fondo[300:] = (110, 135, 120)
    img, _ = pintar(GL, c, SOL, fondo=fondo if az is not None else np.full((600, 900, 3), (110, 135, 120), np.uint8))
    cv2.putText(img, nombre, (14, 32), cv2.FONT_HERSHEY_SIMPLEX, .8, (30, 30, 30), 2, cv2.LINE_AA)
    vistas.append(img)
hoja = np.vstack([np.hstack(vistas[i:i + 2]) for i in range(0, len(vistas), 2)])
guardar('vistas.jpg', hoja)
json.dump(cifras, open(P('ref/casa-prueba/cifras.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps(cifras, ensure_ascii=False))
print(f'hecho en {time.time() - t0:.0f} s')
