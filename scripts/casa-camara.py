"""Paso 1 · La cámara de una foto, por ajuste (PnP con alturas libres).
Lee ref/raw/casa-puntos-<foto>.json: puntos de la foto (px) con su sitio en el bloque (u, v en metros, marco del
bloque: u a lo largo de las caras largas hacia 119,8°, v hacia 209,8°, el de data/conjunto.json) y su altura, que es
un número o el nombre de una incógnita («hz», «hc»…). Ajusta por mínimos cuadrados la cámara (posición, giro,
focal; punto principal en el centro) y las incógnitas. Las fugas de casa-fugas.py entran como dato blando.
Escribe ref/raw/casa-camara-<foto>.json (cámara en el marco de la huella) y la hoja de residuos.
Uso: python -I -X utf8 scripts/casa-camara.py hab1-10"""
import json, math, os, sys
import numpy as np
from scipy.optimize import least_squares
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(RAIZ, *a)
nombre = sys.argv[1]
D = json.load(open(P(f'ref/raw/casa-puntos-{nombre}.json'), encoding='utf-8'))
W, H = D['ancho'], D['alto']
b = math.radians(D.get('rumbo_u', 119.8))
U = np.array([math.sin(b), -math.cos(b)]); V = np.array([-U[1], U[0]])
def a_huella(u, v, y, bloque):
    o = D['bloques'][bloque]
    xz = (u - o[0]) * U + (v - o[1]) * V if False else u * U + v * V
    return np.array([xz[0], y, xz[1]])
incog = D['incognitas']                       # {"hz": 3.0, ...} valores de partida
kn = list(incog)
pts = D['puntos']

def rot(a):   # vector de Rodrigues → matriz
    th = np.linalg.norm(a)
    if th < 1e-12: return np.eye(3)
    k = a / th; Kx = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + math.sin(th) * Kx + (1 - math.cos(th)) * Kx @ Kx

def proyecta(x, X):
    C = x[:3]; R = rot(x[3:6]); f = x[6]
    d = (R @ (X - C).T).T                          # marco cámara: x derecha, y abajo, z delante
    return np.c_[f * d[:, 0] / d[:, 2] + W / 2, f * d[:, 1] / d[:, 2] + H / 2], d[:, 2]

def mundo(x):
    val = dict(zip(kn, x[7:]))
    return np.array([a_huella(p['u'], p['v'], val[p['y']] if isinstance(p['y'], str) else p['y'], p.get('bloque', D['bloque'])) for p in pts])

FUGAS = D.get('fugas')   # {"u": [x, y], "v": [x, y], "arriba": [x, y], "peso": px por grado}
def fuga_res(x):
    if not FUGAS: return []
    R = rot(x[3:6]); f = x[6]; out = []
    dirs = {'u': np.array([U[0], 0, U[1]]), 'v': np.array([V[0], 0, V[1]]), 'arriba': np.array([0, 1., 0])}
    for k, vp in FUGAS.items():
        if k == 'peso': continue
        d = R @ dirs[k]
        # en varios puntos de la foto, el ángulo entre la dirección hacia la fuga medida y la del modelo
        for (px, py) in ((W * .25, H * .4), (W * .75, H * .4), (W * .5, H * .75)):
            p0 = np.array([(px - W / 2) / f, (py - H / 2) / f, 1.])
            # punto 3D en el rayo, desplazado en d: su proyección da la dirección del modelo
            a = p0 * 10; b2 = a + d * .5
            qa = np.array([a[0] / a[2], a[1] / a[2]]); qb = np.array([b2[0] / b2[2], b2[1] / b2[2]])
            dm = qb - qa; dm /= np.linalg.norm(dm)
            dv = np.array(vp, float) - np.array([px, py]); dv /= np.linalg.norm(dv)
            ang = math.degrees(math.asin(max(-1, min(1, dm[0] * dv[1] - dm[1] * dv[0]))))
            out.append(ang * FUGAS.get('peso', 3))
    return out

def residuos(x):
    q, z = proyecta(x, mundo(x))
    r = (q - np.array([p['px'] for p in pts])).ravel()
    return np.r_[r, np.minimum(z, 0) * 100, fuga_res(x)]

# arranque: cámara a 25 m de la esquina indicada, mirando a ella
C0 = np.array(D['arranque']['pos'], float); M0 = np.array(D['arranque']['mira'], float)
fw = M0 - C0; fw /= np.linalg.norm(fw)
de = np.cross(fw, [0, 1., 0]); de /= np.linalg.norm(de)     # derecha
ab = np.cross(fw, de)                                       # abajo
Rm = np.array([de, ab, fw])                                 # filas: derecha, abajo, delante
# Rodrigues de Rm
th = math.acos(max(-1, min(1, (np.trace(Rm) - 1) / 2)))
r0 = np.zeros(3) if th < 1e-9 else th / (2 * math.sin(th)) * np.array([Rm[2, 1] - Rm[1, 2], Rm[0, 2] - Rm[2, 0], Rm[1, 0] - Rm[0, 1]])
x0 = np.r_[C0, r0, D.get('f0', 1200), [incog[k] for k in kn]]
mejor = None
for intento in range(int(os.environ.get("INTENTOS", 6))):
    xi = x0.copy()
    if intento: xi[:3] += np.random.default_rng(intento).normal(0, 4, 3); xi[3:6] += np.random.default_rng(100 + intento).normal(0, .15, 3)
    s = least_squares(residuos, xi, loss='soft_l1', f_scale=4)
    if mejor is None or s.cost < mejor.cost: mejor = s
x = mejor.x
q, z = proyecta(x, mundo(x))
err = np.hypot(*(q - np.array([p['px'] for p in pts])).T)
C = x[:3]; R = rot(x[3:6]); f = x[6]
fwd = R[2]; der = R[0]; arr = -R[1]
fov = math.degrees(2 * math.atan(H / 2 / f))
rumbo = (math.degrees(math.atan2(fwd[0], -fwd[2])) + 360) % 360
cab = math.degrees(math.asin(fwd[1]))
alabeo = math.degrees(math.atan2(der[1], arr[1]))
val = dict(zip(kn, x[7:].tolist()))
out = {'foto': D['foto'], 'ancho': W, 'alto': H, 'pos': C.round(3).tolist(), 'mira': (C + fwd * 20).round(3).tolist(),
       'f_px': round(f, 1), 'fov': round(fov, 3), 'rumbo_grados': round(rumbo, 2), 'cabeceo_grados': round(cab, 2),
       'alabeo_grados': round(alabeo, 2), 'incognitas': {k: round(v, 3) for k, v in val.items()},
       'error_px': {'medio': round(float(err.mean()), 2), 'max': round(float(err.max()), 2)},
       'puntos': [{'nombre': p['nombre'], 'error_px': round(float(e), 1)} for p, e in zip(pts, err)], 'R': R.tolist()}
json.dump(out, open(P(f'ref/raw/casa-camara-{nombre}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(json.dumps({k: v for k, v in out.items() if k not in ('R',)}, ensure_ascii=False, indent=1))
