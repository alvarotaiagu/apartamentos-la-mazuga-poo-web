"""Vista previa POR SOFTWARE del mundo 3D (agente Mundo): marcha de rayos con numpy sobre el relieve que pinta el
navegador (las cuatro mallas de img/terreno/, la más fina que cubre cada punto, como alturaEn de terreno.js), con la
ortofoto de cada malla, los edificios del Catastro (volúmenes con su tejado a dos aguas, como pueblo.js), el muro del
los árboles cercanos, el mar (plano a su nivel, color por la profundidad de agua-1024.png, como mar.js) y el conjunto
como volúmenes de las piezas del Catastro (data/conjunto-huella.json) con las alturas de Casa (data/conjunto.json).
Sin WebGL ni navegador. Las cámaras salen de ref/raw/mundo-previa/poses.json, que escribe scripts/mundo-prueba.mjs con
el MISMO raíl de rail.js (three.js), así que el encuadre es el que pinta el navegador.
Sirve para ELEGIR encuadres y comprobar qué tapa a qué; NO es el aspecto final: sin sombreado de piedras, sin ventanas
encendidas, sin olas, sin estación (la ortofoto es de verano), sin la obra (el conjunto sale entero o no sale), sin
tejados en el conjunto (cajas a la altura del alero; la del bajo cubierta, a la cumbrera).
Uso: node scripts/mundo-prueba.mjs && python -I -X utf8 scripts/mundo-previa.py [ancho=480] [solo=1,2]
     [poses=otro.json salida=otra/carpeta]   (otras cámaras, p. ej. para probar encuadres; mismo formato)
Sale en ref/raw/mundo-previa/: una imagen por pose, la hoja de contactos y la comparación de la parada 2 con la foto.
"""
import json, math, sys, time
from pathlib import Path
import numpy as np
import cv2

R = Path(__file__).resolve().parent.parent
T = R / 'img' / 'terreno'
args = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a)
OUT = Path(args['salida']) if 'salida' in args else R / 'ref' / 'raw' / 'mundo-previa'
ANCHO = int(args.get('ancho', 480))

meta = json.loads((T / 'terreno.json').read_text(encoding='utf-8'))
PO = json.loads((Path(args['poses']) if 'poses' in args else OUT / 'poses.json').read_text(encoding='utf-8'))
COTA = meta['casa']['cota']
DESPL = meta.get('despl', 0); EX = meta.get('exageracion', 1)
MAR_Y = meta['mar']['y']
lin = lambda c: np.where(np.asarray(c) <= .04045, np.asarray(c) / 12.92, ((np.asarray(c) + .055) / 1.055) ** 2.4)


def bin_(n, w, h):
    return (np.frombuffer((T / n).read_bytes(), '<u2').astype(np.float32).reshape(h, w) / 10 - DESPL - COTA) * EX


def img(n):
    a = cv2.imread(str(T / n), cv2.IMREAD_COLOR)
    return lin(a[:, :, ::-1].astype(np.float32) / 255).astype(np.float32)


# ---------- relieve: las cuatro mallas de escritorio ----------
nx, nz = meta['mallas'][1]
P = meta['pasillo']; pnx, pnz = P['mallas'][1]
D, TT = meta['detalle'], meta['patio']
cx, cz = meta['casa']['xz']
gx0, gz0 = -cx - meta['ancho'] / 2, -cz - meta['alto'] / 2
G = [  # (alturas, x0, z0, x1, z1, ortofotos [(img, z0, z1)])
    (bin_(f'alturas-{nx}x{nz}.bin', nx, nz), gx0, gz0, gx0 + meta['ancho'], gz0 + meta['alto'], [(img('orto-3072.webp'), gz0, gz0 + meta['alto'])]),
    (bin_(f'pasillo-alturas-{pnx}x{pnz}.bin', pnx, pnz), P['x0'], P['z0'], P['x1'], P['z1'],
     [(img('pasillo-orto-e-0.webp'), P['z0'], (P['z0'] + P['z1']) / 2), (img('pasillo-orto-e-1.webp'), (P['z0'] + P['z1']) / 2, P['z1'])]),
    (bin_('detalle-alturas.bin', D['n'], D['n']), -D['lado'] / 2, -D['lado'] / 2, D['lado'] / 2, D['lado'] / 2, [(img('detalle-orto-2048.webp'), -D['lado'] / 2, D['lado'] / 2)]),
    (bin_('patio-alturas.bin', TT['n'], TT['n']), -TT['lado'] / 2, -TT['lado'] / 2, TT['lado'] / 2, TT['lado'] / 2, [(img('patio-orto-1024.webp'), -TT['lado'] / 2, TT['lado'] / 2)]),
]


def bil(a, fx, fy):
    h, w = a.shape[:2]
    fx = np.clip(fx, 0, w - 1.001); fy = np.clip(fy, 0, h - 1.001)
    i = fx.astype(np.int32); j = fy.astype(np.int32); u = fx - i; v = fy - j
    if a.ndim == 3: u = u[:, None]; v = v[:, None]
    return (a[j, i] * (1 - u) + a[j, i + 1] * u) * (1 - v) + (a[j + 1, i] * (1 - u) + a[j + 1, i + 1] * u) * v


def cual(x, z):
    k = np.zeros(x.shape, np.int8)
    for n, (a, x0, z0, x1, z1, _) in enumerate(G[1:], 1):
        k[(x > x0) & (x < x1) & (z > z0) & (z < z1)] = n
    return k


AG = cv2.imread(str(T / meta['mar']['textura']), cv2.IMREAD_COLOR)[:, :, ::-1].astype(np.float32) / 255   # R hondo, G agua
G0 = G[0]


def hondo(x, z):
    """0 orilla … 1 hondo (12 m), como mar.js; 1 fuera de la caja"""
    a, x0, z0, x1, z1, _ = G0
    fu = (x < x0) | (x > x1) | (z < z0) | (z > z1)
    r = bil(AG[:, :, 0], (x - x0) / (x1 - x0) * (AG.shape[1] - 1), (z - z0) / (z1 - z0) * (AG.shape[0] - 1))
    return np.where(fu, 1.0, r)


def suelo_t(x, z):
    a, x0, z0, x1, z1, _ = G0
    fu = (x < x0) | (x > x1) | (z < z0) | (z > z1)
    h = suelo0(np.clip(x, x0, x1), np.clip(z, z0, z1))
    return np.where(fu & (z < z0 + 50), MAR_Y - 30, h)            # al norte, fuera de la caja: el mar


def suelo(x, z):
    return suelo_t(x, z)


def suelo0(x, z):
    k = cual(x, z); h = np.empty(x.shape, np.float32)
    for n, (a, x0, z0, x1, z1, _) in enumerate(G):
        m = k == n
        if m.any():
            hh, ww = a.shape
            h[m] = bil(a, (x[m] - x0) / (x1 - x0) * (ww - 1), (z[m] - z0) / (z1 - z0) * (hh - 1))
    return h


def orto(x, z):
    k = cual(x, z); c = np.zeros(x.shape + (3,), np.float32)
    for n, (a, x0, z0, x1, z1, ims) in enumerate(G):
        m0 = k == n
        for im, za, zb in ims:
            m = m0 & (z >= za) & (z <= zb)
            if m.any():
                hh, ww = im.shape[:2]
                c[m] = bil(im, (x[m] - x0) / (x1 - x0) * (ww - 1), (z[m] - za) / (zb - za) * (hh - 1))
    return c


# ---------- lo que se levanta: rejillas de altura encima del relieve ----------
class Capa:
    """rejilla [x0, x0 + n·paso) con la altura de lo que hay encima (−1e9 = nada), el alero y un color"""
    def __init__(s, x0, z0, n, paso):
        s.x0, s.z0, s.n, s.p = x0, z0, n, paso
        s.top = np.full((n, n), -1e9, np.float32); s.alero = np.full((n, n), 1e9, np.float32)
        s.cm = np.zeros((n, n, 3), np.float32); s.cr = np.zeros((n, n, 3), np.float32); s.fach = np.zeros((n, n), bool)

    def celdas(s, P_):
        P_ = np.asarray(P_, np.float64)
        i0 = max(0, int((P_[:, 0].min() - s.x0) / s.p) - 1); i1 = min(s.n, int((P_[:, 0].max() - s.x0) / s.p) + 2)
        j0 = max(0, int((P_[:, 1].min() - s.z0) / s.p) - 1); j1 = min(s.n, int((P_[:, 1].max() - s.z0) / s.p) + 2)
        if i1 <= i0 or j1 <= j0: return None
        m = np.zeros((j1 - j0, i1 - i0), np.uint8)
        cv2.fillPoly(m, [np.round(((P_ - [s.x0 + i0 * s.p, s.z0 + j0 * s.p]) / s.p - .5) * 8).astype(np.int32)], 1, shift=3)
        jj, ii = np.nonzero(m)
        return jj + j0, ii + i0, s.x0 + (ii + i0 + .5) * s.p, s.z0 + (jj + j0 + .5) * s.p

    def poner(s, c, top, alero, cm, cr, fach=None):
        j, i = c[0], c[1]
        m = top > s.top[j, i]
        j, i = j[m], i[m]
        s.top[j, i] = top[m]; s.alero[j, i] = (alero[m] if np.ndim(alero) else alero)
        s.cm[j, i] = cm; s.cr[j, i] = cr
        if fach is not None: s.fach[j, i] = fach[m]

    def mira(s, x, z):
        i = np.floor((x - s.x0) / s.p).astype(np.int64); j = np.floor((z - s.z0) / s.p).astype(np.int64)
        ok = (i >= 0) & (j >= 0) & (i < s.n) & (j < s.n)
        t = np.full(x.shape, -1e9, np.float32)
        t[ok] = s.top[j[ok], i[ok]]
        return t, ok, i, j


CERCA = Capa(-60, -60, 480, .25)      # ±60 m a 25 cm
LEJOS = Capa(-600, -600, 1200, 1.0)   # ±600 m a 1 m
hexc = lambda h: lin(np.array([int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)], np.float32) / 255)
MUROS = ['#a89a86', '#8f877c', '#b7aa92', '#d9d2c2', '#9b8a74', '#c8bfae']
rng = np.random.default_rng(1661)
for E in meta['edificios']:
    A = np.array(E['a'], np.float64); c0 = A.mean(0)
    if np.abs(c0).max() > 590: continue
    ca, sa = math.cos(E['e']), math.sin(E['e'])
    v = -(A[:, 0] - c0[0]) * sa + (A[:, 1] - c0[1]) * ca
    v0, hw = (v.min() + v.max()) / 2, (v.max() - v.min()) / 2
    cm = hexc(MUROS[rng.integers(len(MUROS))]); cr = hexc(E['c'])
    for capa in (CERCA, LEJOS):
        c = capa.celdas(A)
        if c is None: continue
        vv = -(c[2] - c0[0]) * sa + (c[3] - c0[1]) * ca
        top = (E['y'] + E['h'] + min(E['p'], 4.5 / max(hw, .1)) * np.maximum(0, hw - np.abs(vv - v0))).astype(np.float32)   # como pueblo.js
        capa.poner(c, top, np.float32(E['y'] + E['h']), cm, cr)

# el conjunto (volúmenes; el de verdad lo pone casa.js): las piezas del Catastro, cada una a la altura de su número de
# plantas (1 → el zócalo, 2 → el alero, 3 → la cumbrera: la «3.ª planta» es el bajo cubierta con altura; CASA.md)
CJ = PO['conjunto']
HU = json.loads((R / 'data' / 'conjunto-huella.json').read_text(encoding='utf-8'))
ALT_PL = {1: 3.24, 2: CJ.get('alero', 7.16), 3: CJ['cumbre']}
for pz_ in HU['piezas']:
    if pz_['tipo'] != 'edificio': continue
    y0 = CJ['bloques'][pz_['bloque']]['y']
    top = y0 + ALT_PL.get(pz_['plantas'], 7.16)
    for capa in (CERCA, LEJOS):
        c = capa.celdas(np.array(pz_['xz'], np.float64))
        if c is None: continue
        capa.poner(c, np.full(len(c[0]), top, np.float32), np.float32(top + .01), hexc('#d9a68e'), hexc('#3a3d44'))

# el muro del prado
for M in meta['muros']:
    Lm = np.array(M['linea'], np.float64)
    for a, b in zip(Lm[:-1], Lm[1:]):
        d = (b - a) / np.linalg.norm(b - a); n_ = np.array([-d[1], d[0]]) * M['grueso'] / 2
        c = CERCA.celdas(np.array([a + n_, b + n_, b - n_, a - n_]))
        if c is None: continue
        y = suelo(np.array([a[0], b[0]], np.float32), np.array([a[1], b[1]], np.float32)).min() - .25
        top = np.full(len(c[0]), y + M['alto'] + .25, np.float32)
        CERCA.poner(c, top, np.float32(1e9), hexc('#9a8f80'), hexc('#b9b4aa'))

# los árboles cercanos (copas como casquetes, como entorno.js: 12·k de alto, 3,4·k de radio)
arb = np.frombuffer((T / 'arboles.bin').read_bytes(), '<i2').reshape(-1, 3).astype(np.float32)
ax, az_, ak = arb[:, 0] / 2, arb[:, 1] / 2, arb[:, 2] / 100
cerca_ = np.hypot(ax, az_) < 580
ay = suelo(ax[cerca_], az_[cerca_])
VERDE = hexc('#3d5a2c')
for x, z, k, y in zip(ax[cerca_], az_[cerca_], ak[cerca_], ay):
    rh = 3.4 * k * 1.25; cy = y + 12 * k * .6
    for capa in ((CERCA, LEJOS) if abs(x) < 60 and abs(z) < 60 else (LEJOS,)):
        c = capa.celdas(np.array([[x - rh, z - rh], [x + rh, z - rh], [x + rh, z + rh], [x - rh, z + rh]]))
        if c is None: continue
        d = np.hypot(c[2] - x, c[3] - z) / rh
        top = np.where(d < 1, cy + 3.4 * k * np.sqrt(np.maximum(0, 1 - d * d)), -1e9).astype(np.float32)
        tono = VERDE * (.8 + .4 * rng.random())
        capa.poner(c, top, np.float32(-1e9), tono, tono)


def alto(x, z):
    h = np.maximum(suelo(x, z), MAR_Y)
    t1, ok1, _, _ = LEJOS.mira(x, z); t2, ok2, _, _ = CERCA.mira(x, z)
    return np.maximum(h, np.maximum(t1, t2))


# ---------- la cámara y la luz de cada pose ----------
def render(pz, W, H):
    t0 = time.time()
    pos = np.array(pz['pos'], np.float64); mira = np.array(pz['mira'], np.float64)
    fw = mira - pos; fw /= np.linalg.norm(fw)
    rt = np.cross(fw, [0, 1, 0]); rt /= np.linalg.norm(rt); up = np.cross(rt, fw)
    a = math.radians(pz.get('alabeo', 0))
    rt, up = rt * math.cos(a) + up * math.sin(a), up * math.cos(a) - rt * math.sin(a)
    th = math.tan(math.radians(pz['fov']) / 2)
    # centro óptico (fracción de la pantalla; el encaje de rail.js con setViewOffset): por defecto, el centro
    cx, cy = (c * n for c, n in zip(pz.get('centro', (.5, .5)), (W, H)))
    jj, ii = np.mgrid[0:H, 0:W]
    px = (ii + .5 - cx) / (H / 2) * th; py = (cy - (jj + .5)) / (H / 2) * th
    d = (fw[None, None] + px[..., None] * rt + py[..., None] * up).reshape(-1, 3)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    N = len(d)
    t = np.full(N, .3); hit = np.zeros(N, bool); vivo = np.ones(N, bool)
    ymax = meta['max'] - COTA + 50
    act = np.arange(N)
    tprev = t.copy()
    for paso in range(4000):
        if not len(act): break
        p = pos + d[act] * t[act, None]
        h = alto(p[:, 0], p[:, 2])
        dentro = p[:, 1] < h
        fuera = (t[act] > 26000) | ((p[:, 1] > ymax) & (d[act, 1] > 0))
        hit[act[dentro]] = True
        quedan = ~(dentro | fuera)
        tprev[act[quedan]] = t[act[quedan]]
        act = act[quedan]
        t[act] += np.clip(t[act] * .007, .04, 60)
    # afinar (bisección) entre el último paso fuera y el primero dentro
    idx = np.nonzero(hit)[0]
    lo, hi = tprev[idx].copy(), t[idx].copy()
    for _ in range(10):
        mid = (lo + hi) / 2; p = pos + d[idx] * mid[:, None]
        den = p[:, 1] < alto(p[:, 0], p[:, 2])
        hi = np.where(den, mid, hi); lo = np.where(den, lo, mid)
    th_ = hi
    P_ = pos + d[idx] * th_[:, None]
    x, y, z = P_[:, 0], P_[:, 1], P_[:, 2]
    # qué se ha tocado
    hs = suelo(x, z)
    col = orto(x, z)
    agua = (hs < MAR_Y - .03) & (y < MAR_Y + .02)            # el rayo dio en el plano del mar (como mar.js, sin olas)
    if agua.any():
        k_ = np.clip(hondo(x[agua], z[agua]), 0, 1)[:, None]
        col[agua] = lin(np.array([.36, .62, .6], np.float32)) * (1 - k_) + lin(np.array([.12, .29, .34], np.float32)) * k_
    e = .6
    nrm = np.stack([alto(x - e, z) - alto(x + e, z), np.full(len(x), 2 * e), alto(x, z - e) - alto(x, z + e)], 1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    nrm[agua] = [0, 1, 0]
    for capa in (LEJOS, CERCA):
        tp, ok, i, j = capa.mira(x, z)
        m = ok & (tp > hs + .05) & (y > hs + .02)
        if not m.any(): continue
        ii_, jj_ = i[m], j[m]
        pared = y[m] < capa.alero[jj_, ii_] - .05
        c = np.where(pared[:, None], capa.cm[jj_, ii_], capa.cr[jj_, ii_])
        col[m] = c
        # paredes: normal horizontal hacia la cámara
        nn = nrm[m]; wn = -d[idx][m] * [1, 0, 1]; wn /= np.maximum(1e-6, np.linalg.norm(wn, axis=1, keepdims=True))
        nn[pared] = wn[pared]; nrm[m] = nn
    # luz (como cielo.js: sol o luna direccional, cielo hemisférico ×(1,8 + 0,8·noche), niebla exponencial²)
    L = pz['luz']; sol = pz['sol']; conv = CJ['convergencia']
    deLuna = sol['alt'] < -4 and pz['luna']['alt'] > 2
    az_l, alt_l = (pz['luna']['az'], pz['luna']['alt']) if deLuna else (sol['az'], sol['alt'])
    ar, er = math.radians(az_l - conv), math.radians(alt_l)
    dl = np.array([math.sin(ar) * math.cos(er), math.sin(er), -math.cos(ar) * math.cos(er)])
    I = (.12 + .38 * pz['luna']['fraccion']) if deLuna else L['i']
    csol = lin([.66, .74, .92]) if deLuna else lin(L['sol'])
    lam = np.clip(nrm @ dl, 0, None)
    if alt_l > 0 and I > .05:   # sombra: un rayo hacia la luz
        sombra = np.zeros(len(x), bool); ts = np.full(len(x), .4); a2 = np.arange(len(x))
        o = P_ + nrm * .15
        for _ in range(700):
            if not len(a2): break
            q = o[a2] + dl * ts[a2, None]
            den = q[:, 1] < alto(q[:, 0], q[:, 2])
            sombra[a2[den]] = True
            seg = ~den & (ts[a2] < 3000) & (q[:, 1] < ymax)
            a2 = a2[seg]; ts[a2] += np.clip(ts[a2] * .02, .1, 40)
        lam = lam * ~sombra
    else: lam = lam * 0
    hemi = (lin(L['hc']) * (nrm[:, 1:2] + 1) / 2 + lin(L['hs']) * (1 - nrm[:, 1:2]) / 2) * L['hi'] * (1.8 + .8 * L['noche'])
    rgb = col * (I * csol * lam[:, None] + hemi) / math.pi * 1.0
    fog = lin(L['hor']) * .92
    f = 1 - np.exp(-(1.15e-4 * (1 + .5 * L['noche']) * th_) ** 2)
    rgb = rgb * (1 - f[:, None]) + fog * f[:, None]
    # cielo
    out = np.zeros((N, 3), np.float32)
    sk = ~hit
    h_ = d[sk, 1]
    cs = lin(L['cen']); chh = lin(L['hor'])
    k = np.clip((h_ + .02) / .57, 0, 1); k = (k * k * (3 - 2 * k)) ** .62
    sky = chh * (1 - k[:, None]) + cs * k[:, None]
    ars, ers = math.radians(sol['az'] - conv), math.radians(sol['alt'])
    ds = np.array([math.sin(ars) * math.cos(ers), math.sin(ers), -math.cos(ars) * math.cos(ers)])
    sd = np.clip(d[sk] @ ds, 0, None)
    sky += lin(L['brillo']) * (sd ** 5 * .32 + sd ** 48 * .5)[:, None] * min(1, max(0, (sol['alt'] + 8) / 8))
    out[sk] = sky
    out[idx] = rgb
    # ACES (aprox. de Narkowicz) con la exposición de luz.js, a sRGB
    v = out * L['exp'] * .6
    v = np.clip((v * (2.51 * v + .03)) / (v * (2.43 * v + .59) + .14), 0, 1)
    v = np.where(v <= .0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - .055)
    im = (v.reshape(H, W, 3)[:, :, ::-1] * 255).clip(0, 255).astype(np.uint8)
    print(f"  s = {pz['s']}: {W}×{H}, {time.time() - t0:.1f} s", flush=True)
    return im


OUT.mkdir(parents=True, exist_ok=True)
hojas = []
SOLO = [float(v) for v in args['solo'].split(',')] if 'solo' in args else None
for pz in PO['poses']:
    if SOLO is not None and pz['s'] not in SOLO: continue
    a = pz['aspecto']
    W = ANCHO if a >= 1 else int(ANCHO * .75 * a)
    H = int(round(W / a))
    im = render(pz, W, H)
    nombre = pz.get('nombre') or f"s{pz['s']:.2f}-{'vertical' if a < 1 else 'apaisada'}.png"
    cv2.imwrite(str(OUT / nombre), im)
    et = pz.get('etiqueta') or f"s {pz['s']} · {pz['hora']} · sol {pz['sol']['alt']:.0f}"
    cv2.putText(im, et, (6, 16), cv2.FONT_HERSHEY_SIMPLEX, .42, (0, 0, 0), 3, cv2.LINE_AA)
    cv2.putText(im, et, (6, 16), cv2.FONT_HERSHEY_SIMPLEX, .42, (255, 255, 255), 1, cv2.LINE_AA)
    hojas.append(im)
    if pz['s'] == 2:   # la parada 2 contra la foto: mitad y mitad, y fundido al 50 %
        _ff = [R / PO['foto'].get('foto', ''), R / 'ref' / 'origen' / 'mrplan' / Path(PO['foto'].get('foto', '')).name]
        _ff = [q for q in _ff if q.is_file()]
        F = cv2.imread(str(_ff[0])) if _ff else None
        if F is not None:
            F = cv2.resize(F, (W, H), interpolation=cv2.INTER_AREA)
            mix = cv2.addWeighted(im, .5, F, .5, 0)
            par = np.concatenate([im, F, mix], 1)
            cv2.imwrite(str(OUT / 'parada2-contra-la-foto.jpg'), par, [cv2.IMWRITE_JPEG_QUALITY, 88])
if SOLO is not None: sys.exit(0)
# hoja de contactos: filas de 4 a 270 px de alto
Hh = int(ANCHO * 9 / 16)
fil, fila, ancho_f = [], [], 0
for im in hojas:
    im = cv2.resize(im, (int(im.shape[1] * Hh / im.shape[0]), Hh))
    if ancho_f + im.shape[1] > ANCHO * 4 and fila:
        fil.append(fila); fila, ancho_f = [], 0
    fila.append(im); ancho_f += im.shape[1]
if fila: fil.append(fila)
Wt = max(sum(i.shape[1] for i in f) for f in fil)
hoja = np.concatenate([np.concatenate(f + [np.zeros((Hh, Wt - sum(i.shape[1] for i in f), 3), np.uint8)], 1) for f in fil], 0)
cv2.imwrite(str(OUT / 'hoja-de-contactos.jpg'), hoja, [cv2.IMWRITE_JPEG_QUALITY, 85])
print('hoja de contactos:', OUT / 'hoja-de-contactos.jpg')
