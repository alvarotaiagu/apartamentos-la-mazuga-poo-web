# Datos del mundo 3D de Apartamentos La Mazuga: la costa de Poo de Llanes, de Celorio a Llanes, con la sierra del Cuera
# al sur (agente Mundo). Adaptado del de C'Ambrosio (../apartamentos-cambrosio-somiedo-web/scripts/terreno.py).
#
# Todo en UTM 30 (ETRS89, EPSG:25830), el marco del Catastro y de data/conjunto-huella.json:
#   x = este − E0, z = −(norte − N0), y = cota − COTA (metros, sin exagerar). Origen (E0, N0) = el de conjunto-huella.json
#   (punto medio entre los dos núcleos de 3 plantas). COTA = cota del suelo del bloque este (MDT05), el y = 0 de Casa.
#
# Fuentes (se bajan una vez; User-Agent genérico, sin datos personales):
#   - MDT05 del IGN por WCS (Elevacion4258_5; se remuestrea a la rejilla UTM 30)          → pruebas/3d-fuente/ (no se publica)
#   - Ortofoto PNOA máxima actualidad por WMS en EPSG:25830 (OI.OrthoimageCoverage)       → pruebas/3d-fuente/
#     © Instituto Geográfico Nacional, CC BY 4.0
#   - Edificios del Catastro INSPIRE (wfsBU, BuildingPart, EPSG::25830)                    → ref/raw/mundo-catastro-*.gml
#     © Dirección General del Catastro
#   - Caminos, costa, playas y cumbres de OpenStreetMap (Overpass; espejos si falla)       → ref/raw/mundo-osm-*.json
#     © colaboradores de OpenStreetMap (ODbL)
#
# EL SITIO SE CAMBIA AQUÍ (bloque «el sitio»): la caja (X0, Y0, X1, Y1 en UTM 30), la franja de costa a media resolución
# (COSTA), el parche fino (DET) y, en el bloque «el raíl», las paradas 0–6 en metros relativos al origen.
# Todo lo demás se calcula. Luego: subir VERSION en js/mundo/arranque.js.
#
# Uso (desde la carpeta de la web): python -I -X utf8 scripts/terreno.py [--solo-relieve | --solo-descargas]
import json, math, pathlib, re, sys, time, urllib.error, urllib.parse, urllib.request, heapq
import numpy as np
import cv2
import tifffile
from PIL import Image, ImageEnhance
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
sys.stdout.reconfigure(encoding='utf-8')

R = pathlib.Path(__file__).resolve().parent.parent
FUENTE = R / 'pruebas' / '3d-fuente'
RAW = R / 'ref' / 'raw'
OUT = R / 'img' / 'terreno'
for d in (FUENTE, RAW, OUT, R / 'data'): d.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'mapa-relieve-script/1.0 (uso puntual)'}

# ---------- el sitio ----------
HUELLA = json.loads((R / 'data' / 'conjunto-huella.json').read_text(encoding='utf-8'))
E0, N0 = HUELLA['origen']['utm30']                    # el origen del marco del conjunto (x este, z sur)
LAT0, LON0 = HUELLA['origen']['lat'], HUELLA['origen']['lon']
# la caja: del mar (2,8 km al norte; el horizonte del Cantábrico lo pone el plano del mar) a la vertiente sur del Cuera
# (10 km al sur; Torbina, 1.317 m, a 8 km), de Celorio y Barru (5,2 km al oeste) a Llanes (5,2 km al este)
X0, Y0, X1, Y1 = (round(v) for v in (E0 - 5200, N0 - 10000, E0 + 5200, N0 + 2800))
# la franja de costa a media resolución (mundo, x este, z sur): de Celorio a Llanes, del mar a la vía del tren
COSTA = (-3264, -1632, 3264, 1392)
DET, DET_N = 1400, 351                                # el parche fino (m, centrado en el origen; 4 m): la playa, la ría y Poo
PATIO = 160                                           # el parche del conjunto (m; 1 m entre vértices; la ortofoto más fina)
PLAYA = (43.428202, -4.785011)                        # «Playa de Poo» (OSM way 303092437, centro del arenal)
EX = 1.0                                              # sin exagerar
PARCELAS = ('5898733', '5898732', '5898744')          # las del conjunto: sus edificios los pone Casa (crearCasa)
ancho, alto = X1 - X0, Y1 - Y0
EC, NC = (X0 + X1) / 2, (Y0 + Y1) / 2


def baja(url, destino, minimo=2000, datos=None, timeout=300):
    p = destino
    if p.exists() and (p.stat().st_size > minimo or b'No records' in p.read_bytes()[:900]): return p.read_bytes()
    print('pido', p.name, flush=True)
    for intento in range(5):
        try:
            req = urllib.request.Request(url, headers=UA, data=datos)
            d = urllib.request.urlopen(req, timeout=timeout).read()
            if b'No records founded' in d[:900]: break      # Catastro: tesela sin edificios (el mar)
            if d.lstrip()[:1] == b'<' and (b'Exception' in d[:800] or len(d) < minimo): raise IOError(d[:200])
            break
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, IOError) as e:
            print('  falla', str(e)[:120], flush=True)
            if intento == 4: raise
            time.sleep(6 + 10 * intento)
    p.write_bytes(d); print('  ', p.name, len(d) // 1024, 'KB', flush=True); time.sleep(1)
    return d


# ---------- UTM 30 (Krüger, GRS80) ----------
_a, _f, _k0, _L0 = 6378137.0, 1 / 298.257222101, 0.9996, math.radians(-3)
_n = _f / (2 - _f); _A = _a / (1 + _n) * (1 + _n ** 2 / 4 + _n ** 4 / 64)
_al = [0, _n / 2 - 2 * _n ** 2 / 3 + 5 * _n ** 3 / 16, 13 * _n ** 2 / 48 - 3 * _n ** 3 / 5, 61 * _n ** 3 / 240]
_be = [0, _n / 2 - 2 * _n ** 2 / 3 + 37 * _n ** 3 / 96, _n ** 2 / 48 + _n ** 3 / 15, 17 * _n ** 3 / 480]
_de = [0, 2 * _n - 2 * _n ** 2 / 3 - 2 * _n ** 3, 7 * _n ** 2 / 3 - 8 * _n ** 3 / 5, 56 * _n ** 3 / 15]


def a_utm(lat, lon):
    lat = np.radians(np.asarray(lat, np.float64)); lam = np.radians(np.asarray(lon, np.float64)) - _L0
    c = 2 * np.sqrt(_n) / (1 + _n)
    t = np.sinh(np.arctanh(np.sin(lat)) - c * np.arctanh(c * np.sin(lat)))
    xi = np.arctan2(t, np.cos(lam)); eta = np.arctanh(np.sin(lam) / np.sqrt(1 + t * t))
    E = 500000 + _k0 * _A * (eta + sum(_al[j] * np.cos(2 * j * xi) * np.sinh(2 * j * eta) for j in (1, 2, 3)))
    N = _k0 * _A * (xi + sum(_al[j] * np.sin(2 * j * xi) * np.cosh(2 * j * eta) for j in (1, 2, 3)))
    return E, N


def de_utm(E, N):
    xi = np.asarray(N, np.float64) / (_k0 * _A); eta = (np.asarray(E, np.float64) - 500000) / (_k0 * _A)
    xi_ = xi - sum(_be[j] * np.sin(2 * j * xi) * np.cosh(2 * j * eta) for j in (1, 2, 3))
    eta_ = eta - sum(_be[j] * np.cos(2 * j * xi) * np.sinh(2 * j * eta) for j in (1, 2, 3))
    chi = np.arcsin(np.sin(xi_) / np.cosh(eta_))
    lat = chi + sum(_de[j] * np.sin(2 * j * chi) for j in (1, 2, 3))
    lon = _L0 + np.arctan2(np.sinh(eta_), np.cos(xi_))
    return np.degrees(lat), np.degrees(lon)


assert abs(a_utm(LAT0, LON0)[0] - E0) < .5 and abs(a_utm(LAT0, LON0)[1] - N0) < .5, 'la conversión a UTM 30 no casa con conjunto-huella.json'
# convergencia de meridianos: el norte de la cuadrícula UTM está girado respecto al norte verdadero (al oeste del meridiano
# −3°, negativa: el norte verdadero cae al este del de la cuadrícula)
CONV = math.degrees(math.atan(math.tan(math.radians(LON0) - _L0) * math.sin(math.radians(LAT0))))


def loc(lat, lon):
    """lat/lon → coordenadas del mundo (x este, z sur), en metros desde el origen del conjunto"""
    E, N = a_utm(lat, lon)
    return E - E0, -(N - N0)


# ---------- 1. el relieve: MDT05 en teselas (lat/lon) remuestreado a la rejilla UTM de 5 m ----------
class Raster:
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        sx, sy = p.tags['ModelPixelScaleTag'].value[:2]; tp = p.tags['ModelTiepointTag'].value
        self.O, self.N = tp[3], tp[4]; self.sx, self.sy = sx, sy
        self.E = self.O + sx * self.a.shape[1]; self.S = self.N - sy * self.a.shape[0]
        t.close()


lat_c, lon_c = de_utm(np.array([X0, X0, X1, X1]), np.array([Y0, Y1, Y0, Y1]))
LS, LN, LO, LE = lat_c.min() - .004, lat_c.max() + .004, lon_c.min() - .004, lon_c.max() + .004
TES = []
for i in range(4):
    for j in range(3):
        o = LO + (LE - LO) * i / 4 - .003; e = LO + (LE - LO) * (i + 1) / 4 + .003
        s = LS + (LN - LS) * j / 3 - .003; n = LS + (LN - LS) * (j + 1) / 3 + .003
        f = FUENTE / f'mdt5-{i}{j}.tif'
        baja('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_5'
             f'&SUBSET=Lat({s:.5f},{n:.5f})&SUBSET=Long({o:.5f},{e:.5f})&FORMAT=image/tiff', f, 100_000)
        TES.append(Raster(f))

PASO = 5.0
DW, DH = int(ancho / PASO) + 1, int(alto / PASO) + 1


def remuestrea():
    cache = FUENTE / f'mdt-utm30-{X0}-{Y0}-{X1}-{Y1}.npy'
    if cache.exists(): return np.load(cache)
    out = np.full((DH, DW), np.nan, np.float32)
    for r0 in range(0, DH, 400):
        rr = np.arange(r0, min(DH, r0 + 400))
        EE, NN = np.meshgrid(X0 + np.arange(DW) * PASO, Y1 - rr * PASO)
        la, lo = de_utm(EE, NN)
        blk = np.full(la.shape, np.nan, np.float32)
        for t in TES:
            m = np.isnan(blk) & (la > t.S + 2 * t.sy) & (la < t.N - 2 * t.sy) & (lo > t.O + 2 * t.sx) & (lo < t.E - 2 * t.sx)
            if m.any():
                fil = (t.N - la[m]) / t.sy - .5; col = (lo[m] - t.O) / t.sx - .5
                blk[m] = nd.map_coordinates(t.a, [fil, col], order=1, mode='nearest', prefilter=False)
        out[r0:r0 + len(rr)] = blk
    assert not np.isnan(out).any(), 'faltan teselas del MDT'
    np.save(cache, out)
    return out


dem0 = remuestrea()
print('relieve en bruto', dem0.shape, 'cotas', float(dem0.min()), '–', float(dem0.max()), flush=True)

# ---------- 2. OpenStreetMap: caminos alrededor, costa, playas y cumbres ----------
ESPEJOS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
           'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']


def overpass(q, nombre):
    f = RAW / nombre
    if f.exists() and f.stat().st_size > 500: return json.loads(f.read_text(encoding='utf-8'))
    ultimo = None
    for url in ESPEJOS * 2:
        try:
            print('pido', nombre, 'a', url.split('/')[2], flush=True)
            d = urllib.request.urlopen(urllib.request.Request(url, headers=UA, data=urllib.parse.urlencode({'data': q}).encode()), timeout=180).read()
            j = json.loads(d)
            f.write_bytes(d); return j
        except Exception as e:  # 502, 504, 429, tiempo agotado: el siguiente espejo
            ultimo = e; print('  falla', str(e)[:100], flush=True); time.sleep(4)
    raise SystemExit(f'Overpass no responde en ningún espejo: {ultimo}')


osm_c = overpass(f'[out:json][timeout:120];(way["highway"](around:1600,{LAT0},{LON0}););out geom tags;', 'mundo-osm-caminos.json')
osm_k = overpass('[out:json][timeout:120];(way["natural"~"coastline|beach|water|wetland|cliff|bare_rock|scrub|wood"](43.405,-4.83,43.445,-4.73);'
                 'relation["natural"~"beach|water|wetland|wood"](43.405,-4.83,43.445,-4.73);way["waterway"](43.40,-4.83,43.445,-4.73);'
                 'node["place"](43.30,-4.86,43.46,-4.70);node["natural"~"peak|saddle"](43.30,-4.90,43.40,-4.65););out geom tags;', 'mundo-osm-costa.json')

# ---------- 3. el camino a pie de la playa de Poo al portón (grafo peatonal de OSM + Dijkstra) ----------
CONJ = json.loads((R / 'data' / 'conjunto.json').read_text(encoding='utf-8')) if (R / 'data' / 'conjunto.json').exists() else {}
# el portón del patio (entre pilares, en la calle del norte): de data/conjunto.json si Casa lo da; si no, deducido de la
# ortofoto (la sombra de los pilares en ref/orto-huellas.jpg, sobre la linde de las dos parcelas)
_mu = CONJ.get('muros') or {}
if (CONJ.get('porton') or {}).get('xz'):
    PORTON = tuple(CONJ['porton']['xz'])
elif (_mu.get('porton') or {}).get('z') is not None and _mu.get('linde'):   # Casa: el portón va en el muro de la linde, a su z
    (_ax, _az), (_bx, _bz) = _mu['linde']['de'], _mu['linde']['a']; _t = (_mu['porton']['z'] - _az) / (_bz - _az)
    PORTON = (_ax + _t * (_bx - _ax), _mu['porton']['z'])
else:
    PORTON = (-3.5, -17.5)
A_PIE = {'path', 'footway', 'steps', 'track', 'pedestrian', 'living_street', 'residential', 'unclassified', 'service', 'tertiary', 'cycleway'}
nodos, aristas, tipo_ar = {}, {}, {}
for w in osm_c['elements']:
    t = w.get('tags', {})
    if w['type'] != 'way' or t.get('highway') not in A_PIE or t.get('access') in ('private', 'no'): continue
    pts = [(round(g['lat'], 7), round(g['lon'], 7)) for g in w['geometry']]
    for a, b in zip(pts[:-1], pts[1:]):
        xa, za = loc(*a); xb, zb = loc(*b); dd = math.hypot(xb - xa, zb - za)
        aristas.setdefault(a, []).append((b, dd, t['highway'], w['id'])); aristas.setdefault(b, []).append((a, dd, t['highway'], w['id']))
        nodos[a] = (float(xa), float(za)); nodos[b] = (float(xb), float(zb))

# cabos sueltos: un final de vía que no comparte nodo con nada (huecos de dibujo en OSM, p. ej. la senda vieja de la playa
# que se queda a unos metros de la calle) se une al nodo más cercano de otra vía a menos de 8 m
_cl = list(nodos); _xz = np.array([nodos[k] for k in _cl])
_cosidos = []
for k in _cl:
    if len(aristas[k]) != 1: continue
    wid = aristas[k][0][3]
    d_ = np.hypot(_xz[:, 0] - nodos[k][0], _xz[:, 1] - nodos[k][1])
    for i in np.argsort(d_)[1:6]:
        o = _cl[i]
        if d_[i] > 8: break
        if any(w == wid for _, _, _, w in aristas[o]): continue
        h = aristas[k][0][2]
        aristas[k].append((o, float(d_[i]), h, wid)); aristas[o].append((k, float(d_[i]), h, wid)); _cosidos.append(round(float(d_[i]), 1))
        break
print('cabos sueltos cosidos (m):', _cosidos, flush=True)


def dijkstra(a, coste):
    dist = {a: 0.0}; largo = {a: 0.0}; prev = {}; q = [(0.0, a)]
    while q:
        d, p = heapq.heappop(q)
        if d > dist[p]: continue
        for v, L, h, wid in aristas[p]:
            k = d + L * coste(h, wid)
            if k < dist.get(v, 1e18): dist[v] = k; largo[v] = largo[p] + L; prev[v] = p; heapq.heappush(q, (k, v))
    return dist, largo, prev


def poligono_osm(wid):
    for e in osm_k['elements']:
        if e['type'] == 'way' and e['id'] == wid: return np.array([loc(g['lat'], g['lon']) for g in e['geometry']], np.float64)
    raise SystemExit(f'falta el way {wid} en mundo-osm-costa.json')


ARENAL = poligono_osm(303092437)                     # «Playa de Poo» (natural=beach)


def dist_seg(P, Q):
    """distancia de cada punto P[i] a la polilínea cerrada Q"""
    P = np.asarray(P, np.float64); d = np.full(len(P), np.inf)
    for a, b in zip(Q[:-1], Q[1:]):
        v = b - a; L2 = v @ v or 1e-9
        t = np.clip(((P - a) @ v) / L2, 0, 1)
        d = np.minimum(d, np.hypot(*(P - (a + t[:, None] * v)).T))
    return d


claves = list(nodos)
XZ = np.array([nodos[k] for k in claves])
n_porton = claves[int(np.argmin(np.hypot(XZ[:, 0] - PORTON[0], XZ[:, 1] - PORTON[1])))]
d_porton = float(np.hypot(nodos[n_porton][0] - PORTON[0], nodos[n_porton][1] - PORTON[1]))
# el arenal de la playa (la concha que da al mar, al norte de z = −280); el polígono de OSM sigue además por la ría
# hacia el sur como un brazo de arena: hasta ahí también se mide (M_RIA), pero «a la playa» es a la concha
ARENA_Z = -280
d_arena = dist_seg(XZ, ARENAL)
en_arena = [claves[i] for i in np.flatnonzero((d_arena < 6) & (XZ[:, 1] < ARENA_Z))]
en_ria = [claves[i] for i in np.flatnonzero(d_arena < 6)]
assert en_arena, 'ningún camino de OSM llega al arenal de Poo'
# el más corto (minutos de verdad) y el «viejo camino» (preferir sendas y escaleras a la carretera de la playa)
dist, largo, prev = dijkstra(n_porton, lambda h, w: 1.0)
n_corto = min(en_arena, key=lambda n: dist.get(n, 1e18))
n_ria = min(en_ria, key=lambda n: dist.get(n, 1e18))
M_RIA = float(largo[n_ria]) + float(np.hypot(nodos[n_porton][0] - PORTON[0], nodos[n_porton][1] - PORTON[1]))
print(f'a pie del portón a la arena más cercana (el brazo de arena de la ría, en {nodos[n_ria][0]:.0f}, {nodos[n_ria][1]:.0f}): {M_RIA:.0f} m', flush=True)
SENDA = {'path', 'footway', 'steps', 'track', 'pedestrian'}
# «el viejo camino» del encargo: la senda de tierra (way 41270011) y sus escaleras (41270012) que bajan por la ladera
# desde la calle de arriba hasta la concha; se prefiere a la calle, que es más corta pero va por asfalto
VIEJO = {41270011, 41270012}
dist_v, largo_v, prev_v = dijkstra(n_porton, lambda h, w: .5 if w in VIEJO else 1.0 if h in SENDA else 1.7)
n_viejo = min(en_arena, key=lambda n: dist_v.get(n, 1e18))


def recorre(prev, b, a):
    out = [b]
    while out[-1] != a: out.append(prev[out[-1]])
    return out                                        # de la playa (b) al portón (a)


ruta_v = recorre(prev_v, n_viejo, n_porton)
vias_v = []
for p, q in zip(ruta_v[:-1], ruta_v[1:]):
    h, wid = next((h, wid) for v, L, h, wid in aristas[p] if v == q)
    if not vias_v or vias_v[-1][1] != wid: vias_v.append((h, wid))
M_CORTO, M_VIEJO = float(largo[n_corto]) + d_porton, float(largo_v[n_viejo]) + d_porton
print(f'a pie del portón a la arena: lo más corto {M_CORTO:.0f} m; por el viejo camino {M_VIEJO:.0f} m '
      f'({" → ".join(f"{h} {wid}" for h, wid in vias_v)})', flush=True)

# OSRM a pie (perfil foot de routing.openstreetmap.de) para contrastar
def osrm_pie(a, b, nombre):
    f = RAW / f'mundo-osrm-{nombre}.json'
    if f.exists(): return json.loads(f.read_text(encoding='utf-8'))
    url = f'https://routing.openstreetmap.de/routed-foot/route/v1/driving/{a[1]},{a[0]};{b[1]},{b[0]}?overview=full&geometries=geojson'
    for k in range(4):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read(); j = json.loads(d)
            if j.get('code') != 'Ok': raise IOError(j.get('code'))
            f.write_bytes(d); time.sleep(1.2); return j
        except Exception as e:
            print('  OSRM a pie falla', str(e)[:80]); time.sleep(4 + 6 * k)
    return None


_la_p, _lo_p = de_utm(E0 + PORTON[0], N0 - PORTON[1])
_ll = lambda n: tuple(float(v) for v in de_utm(E0 + nodos[n][0], N0 - nodos[n][1]))
osrm_p = osrm_pie((float(_la_p), float(_lo_p)), _ll(n_corto), f'pie-playa-{PORTON[0]:.1f}_{PORTON[1]:.1f}')
M_OSRM = float(osrm_p['routes'][0]['distance']) if osrm_p else None
print('OSRM a pie hasta el mismo punto de la arena:', M_OSRM, 'm', flush=True)

# el camino que se dibuja y que sigue la cámara: del arenal al portón, densificado a 2 m
cam = np.array([nodos[n] for n in ruta_v] + [PORTON])
seg = np.hypot(*np.diff(cam, axis=0).T); acum = np.concatenate([[0], np.cumsum(seg)])
kk = np.arange(0, acum[-1], 2.0)
CAMINO = np.c_[np.interp(kk, acum, cam[:, 0]), np.interp(kk, acum, cam[:, 1])]

# ---------- 4. edificios del Catastro (BuildingPart) en teselas de 900 m alrededor (Poo, la playa, Celorio y Llanes de cerca) ----------
CAT = (-2700, -1350, 2700, 1350)                       # rectángulo (mundo) con edificios


def edificios_catastro():
    partes = {}
    for x in range(CAT[0], CAT[2], 900):
        for z in range(CAT[1], CAT[3], 900):
            e0, e1 = E0 + x, E0 + x + 900; n1, n0 = N0 - z, N0 - z - 900
            f = RAW / f'mundo-catastro-{int(e0)}-{int(n0)}.gml'
            xml = baja('https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature'
                       f'&typenames=BU:BuildingPart&srsname=EPSG::25830&bbox={e0:.0f},{n0:.0f},{e1:.0f},{n1:.0f}', f, 250).decode('latin-1')
            if 'No records founded' in xml[:900]: continue
            if 'ExceptionReport' in xml[:600]: raise SystemExit('Catastro: ' + xml[:400])
            for m in re.finditer(r'<bu-ext2d:BuildingPart gml:id="ES\.SDGC\.BU\.([^"]+)"(.*?)</bu-ext2d:BuildingPart>', xml, re.S):
                lid, cuerpo = m.group(1), m.group(2)
                pis = re.search(r'numberOfFloorsAboveGround>(\d+)<', cuerpo)
                pl = re.search(r'<gml:posList[^>]*>([^<]+)</gml:posList>', cuerpo)
                if not pl: continue
                v = list(map(float, pl.group(1).split()))
                anillo = [(v[i] - E0, -(v[i + 1] - N0)) for i in range(0, len(v), 2)]
                partes[lid] = {'id': lid, 'pisos': int(pis.group(1)) if pis else 1, 'anillo': anillo}
    return list(partes.values())


partes = [p for p in edificios_catastro() if not p['id'].startswith(PARCELAS)]
print('edificios del Catastro (partes, sin el conjunto):', len(partes), flush=True)

# ---------- 5. ortofotos PNOA (WMS en UTM 30) ----------
WMS = 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:25830&FORMAT=image/jpeg'


def orto(x0, z0, x1, z1, w, h, nombre):
    """ortofoto de un rectángulo del mundo (x este, z sur) a w × h px; fila 0 = norte"""
    f = FUENTE / nombre
    baja(f'{WMS}&BBOX={E0 + x0:.2f},{N0 - z1:.2f},{E0 + x1:.2f},{N0 - z0:.2f}&WIDTH={w}&HEIGHT={h}', f, 800)
    return np.array(Image.open(f).convert('RGB'))


def orto_teselas(x0, z0, x1, z1, mpx, nombre, lado=3000):
    W = round((x1 - x0) / mpx); H = round((z1 - z0) / mpx)
    out = np.zeros((H, W, 3), np.uint8)
    for j in range(0, H, lado):
        for i in range(0, W, lado):
            w = min(lado, W - i); h = min(lado, H - j)
            out[j:j + h, i:i + w] = orto(x0 + i * mpx, z0 + j * mpx, x0 + (i + w) * mpx, z0 + (j + h) * mpx, w, h, f'{nombre}-{x0:.0f}-{z0:.0f}-{mpx:g}-{i}-{j}.jpg')
    return out


xg0, zg0 = X0 - E0, N0 - Y1                           # la caja entera en coordenadas del mundo
OG = orto_teselas(xg0, zg0, xg0 + ancho, zg0 + alto, 2.5, 'pnoa-caja', 2600)
PX0, PZ0, PX1, PZ1 = COSTA
MPX_P = 1.25
OP = orto_teselas(PX0, PZ0, PX1, PZ1, MPX_P, 'pnoa-costa')
MPX_D = .25
OD = orto_teselas(-DET / 2, -DET / 2, DET / 2, DET / 2, MPX_D, 'pnoa-detalle')
MPX_T = 1 / 16
OT = orto_teselas(-PATIO / 2, -PATIO / 2, PATIO / 2, PATIO / 2, MPX_T, 'pnoa-patio', 2560)
print('ortofotos', OG.shape, OP.shape, OD.shape, OT.shape, flush=True)
if len(sys.argv) > 1 and sys.argv[1] == '--solo-descargas':
    raise SystemExit(0)

# ---------- 6. el mar y la ría: lo que el MDT05 da a 0 m y toca el borde norte es mar; la ría, por la ortofoto ----------
NIVEL = 0.0                                           # nivel medio del mar (el cero del MDT, Alicante); sin marea (dicho en MUNDO.md)
mar0 = dem0 <= .05
lab, nlab = nd.label(mar0)
borde = set(np.unique(lab[0])) | set(np.unique(lab[:, 0][:200])) | set(np.unique(lab[:, -1][:200]))
borde.discard(0)
MAR = np.isin(lab, list(borde))
# la ría de Poo: el cauce con agua en la ortofoto fina (azul o verde oscuro sobre arena), por debajo de 2,5 m y a menos de
# 700 m de la playa (no se cuela un tejado azul): se baja 0,6 m bajo el nivel para que asome el plano del agua
def agua_orto(img):
    a = img.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (b > r + 18) & (g > r + 6) & (a.mean(axis=2) < 150)


cc_ = (np.arange(DW) * PASO + X0 - E0); rr_ = (N0 - (Y1 - np.arange(DH) * PASO))
GX, GZ = np.meshgrid(cc_, rr_)
px_x, pz_x = loc(*PLAYA)
ria_zona = (np.hypot(GX - px_x, GZ - pz_x) < 700) & (np.abs(GX) < DET / 2 - 4) & (np.abs(GZ) < DET / 2 - 4) & (dem0 < 2.5) & ~MAR
ia = np.clip(((GX - (-DET / 2)) / MPX_D).astype(int), 0, OD.shape[1] - 1); ja = np.clip(((GZ - (-DET / 2)) / MPX_D).astype(int), 0, OD.shape[0] - 1)
agua_d = cv2.dilate(cv2.erode(agua_orto(OD).astype(np.uint8), np.ones((5, 5), np.uint8)), np.ones((9, 9), np.uint8)).astype(bool)
RIA = ria_zona & agua_d[ja, ia]
# profundidad: 1,5 m en la orilla y bajando con la distancia (hasta 25 m), para que el agua transparente enseñe la orilla
dmar = nd.distance_transform_edt(MAR) * PASO
dem = dem0.copy()
dem[MAR] = NIVEL - np.minimum(25, 1.2 + dmar[MAR] * .06)
dem[RIA] = np.minimum(dem[RIA], NIVEL - .6)
dem = nd.gaussian_filter(dem, 1.0)                     # el WCS viene en metros enteros: quitar escalones
print(f'mar {MAR.mean() * 100:.0f} % de la caja · ría {RIA.sum() * 25:.0f} m² con agua en la ortofoto', flush=True)


def cota_utm(E, N, src=None):
    """cota (bilineal) en coordenadas UTM; admite arrays"""
    c = (np.asarray(E, np.float64) - X0) / PASO; r = (Y1 - np.asarray(N, np.float64)) / PASO
    return nd.map_coordinates(dem if src is None else src, [np.atleast_1d(r), np.atleast_1d(c)], order=1, mode='nearest')


def cota_xz(x, z, src=None): return cota_utm(np.asarray(x) + E0, N0 - np.asarray(z), src)


# ---------- 7. el conjunto: cada bloque allanado a su cota (y la piscina, si Casa da su contorno) ----------
def dist_poligono(X, Z, P):
    """distancia (m) de cada punto al polígono P (0 dentro)"""
    X = np.asarray(X, np.float64); Z = np.asarray(Z, np.float64)
    d = np.full(X.shape, np.inf); dentro = np.zeros(X.shape, bool)
    for i in range(len(P)):
        ax, az = P[i - 1]; bx, bz = P[i]
        vx, vz = bx - ax, bz - az; L2 = vx * vx + vz * vz or 1e-9
        t = np.clip(((X - ax) * vx + (Z - az) * vz) / L2, 0, 1)
        d = np.minimum(d, np.hypot(X - (ax + t * vx), Z - (az + t * vz)))
        cruza = ((az > Z) != (bz > Z)) & (X < (bx - ax) * (Z - az) / ((bz - az) or 1e-9) + ax)
        dentro ^= cruza
    return np.where(dentro, 0.0, d)


PIEZAS = [p for p in HUELLA['piezas'] if p['tipo'] == 'edificio']
BLOQUES = {}
for b in ('oeste', 'este'):
    pol = [np.array(p['xz'][:-1], np.float64) for p in PIEZAS if p['bloque'] == b]
    todos = np.concatenate(pol)
    gx_, gz_ = np.meshgrid(np.arange(todos[:, 0].min(), todos[:, 0].max(), .5), np.arange(todos[:, 1].min(), todos[:, 1].max(), .5))
    den = np.min([dist_poligono(gx_, gz_, P) for P in pol], axis=0) == 0
    c_ = cota_xz(gx_[den], gz_[den], dem0)
    BLOQUES[b] = {'pol': pol, 'cota_mdt': round(float(np.median(c_)), 2), 'rango': [round(float(c_.min()), 1), round(float(c_.max()), 1)]}
# y = 0 del mundo = y = 0 del grupo de Casa = el suelo de la terraza sur del bloque ESTE (CASA.md, «Para Mundo y Web»): el
# bloque este va allanado a su cota y su terraza cae dentro del allanado (2 m alrededor de la planta)
COTA = BLOQUES['este']['cota_mdt']
ALLANA = [(P, BLOQUES[b]['cota_mdt'], 2.0, 5.0) for b in BLOQUES for P in BLOQUES[b]['pol']]
_pis = CONJ.get('piscina') or {}
_pol_pis = _pis.get('solarium') or _pis.get('agua') or _pis.get('xz')
PISCINA = None
if _pol_pis:                                           # el solárium de la piscina (de Casa): allanado a la cota del MDT dentro
    Pp = np.array(_pol_pis, np.float64)
    gx_, gz_ = np.meshgrid(np.arange(Pp[:, 0].min(), Pp[:, 0].max(), .5), np.arange(Pp[:, 1].min(), Pp[:, 1].max(), .5))
    den = dist_poligono(gx_, gz_, Pp) == 0
    cp = _pis.get('cota') or round(float(np.median(cota_xz(gx_[den], gz_[den], dem0))), 2)
    PISCINA = {'cota': float(cp), 'y': round(float(cp) - BLOQUES['este']['cota_mdt'], 2), 'que': 'solarium' if _pis.get('solarium') else 'agua'}
    ALLANA.append((Pp, float(cp), .5, 4.0))
print('cota del conjunto', COTA, '·', {b: (v['cota_mdt'], v['rango']) for b, v in BLOQUES.items()}, '· piscina', PISCINA, '· portón', PORTON, flush=True)


def allana(X, Z, Hh):
    out = Hh.copy()
    for P, cota, lleno, bordeA in ALLANA:
        d = dist_poligono(X, Z, P)
        w = np.clip(1 - (d - lleno) / bordeA, 0, 1); w = w * w * (3 - 2 * w)
        out = out * (1 - w) + cota * w
    return out
if len(sys.argv) > 1 and sys.argv[1] == '--solo-relieve':
    raise SystemExit(0)

# ---------- 8. las rejillas de alturas (los vértices caen justo en las esquinas de cada malla) ----------
def muestrea(x0, z0, x1, z1, nx, nz, suav):
    X, Z = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(z0, z1, nz))
    src = nd.gaussian_filter(dem, suav) if suav > .3 else dem
    c = (X + E0 - X0) / PASO; r = (Y1 - (N0 - Z)) / PASO
    return X, Z, nd.map_coordinates(src, [r, c], order=1, mode='nearest').astype(np.float64)


# el binario guarda (cota + 100) × 10 en Uint16: el fondo del mar va por debajo de 0 (terreno.js resta los 100)
DESPL = 100.0


def guarda_alturas(nombre, Hh):
    (OUT / nombre).write_bytes(np.round(np.clip(Hh + DESPL, 0, 6500) * 10).astype('<u2').tobytes())


MALLAS = []
REJ = {}
for nx in (320, 448):
    nz = round(nx * alto / ancho)
    _, _, Hg = muestrea(xg0, zg0, xg0 + ancho, zg0 + alto, nx, nz, ancho / nx / PASO / 2)
    guarda_alturas(f'alturas-{nx}x{nz}.bin', Hg); MALLAS.append([nx, nz]); REJ[('g', nx)] = (xg0, zg0, xg0 + ancho, zg0 + alto, nx, nz, Hg)
PAS = []
for paso in (24, 12):                                          # móvil, escritorio
    nx = int((PX1 - PX0) / paso) + 1; nz = int((PZ1 - PZ0) / paso) + 1
    assert (nz - 1) % 2 == 0, 'la franja de costa tiene que partirse en dos mitades por una fila de vértices'
    _, _, Hp = muestrea(PX0, PZ0, PX1, PZ1, nx, nz, paso / PASO / 2.5)
    guarda_alturas(f'pasillo-alturas-{nx}x{nz}.bin', Hp); PAS.append([nx, nz]); REJ[('p', paso)] = (PX0, PZ0, PX1, PZ1, nx, nz, Hp)
Xd, Zd, Hd = muestrea(-DET / 2, -DET / 2, DET / 2, DET / 2, DET_N, DET_N, 0)
Hd = allana(Xd, Zd, Hd)
guarda_alturas('detalle-alturas.bin', Hd); REJ['d'] = (-DET / 2, -DET / 2, DET / 2, DET / 2, DET_N, DET_N, Hd)
PATIO_N = PATIO + 1                                            # 1 m entre vértices
Xt, Zt, Ht = muestrea(-PATIO / 2, -PATIO / 2, PATIO / 2, PATIO / 2, PATIO_N, PATIO_N, 0)
Ht = allana(Xt, Zt, Ht)
guarda_alturas('patio-alturas.bin', Ht); REJ['t'] = (-PATIO / 2, -PATIO / 2, PATIO / 2, PATIO / 2, PATIO_N, PATIO_N, Ht)


def bilineal(rej, x, z):
    x0, z0, x1, z1, nx, nz, Hh = rej
    fx = np.clip((np.asarray(x, np.float64) - x0) / (x1 - x0) * (nx - 1), 0, nx - 1.001)
    fz = np.clip((np.asarray(z, np.float64) - z0) / (z1 - z0) * (nz - 1), 0, nz - 1.001)
    i = fx.astype(int); j = fz.astype(int); a = fx - i; b = fz - j
    return (Hh[j, i] * (1 - a) + Hh[j, i + 1] * a) * (1 - b) + (Hh[j + 1, i] * (1 - a) + Hh[j + 1, i + 1] * a) * b


def suelo(x, z, movil=False):
    """la cota del suelo que pinta el navegador (la malla más fina que cubre el punto), como alturaEn de terreno.js; con el agua
    por encima (no se vuela por debajo del mar)"""
    x = np.atleast_1d(np.asarray(x, np.float64)); z = np.atleast_1d(np.asarray(z, np.float64))
    h = bilineal(REJ[('g', 320 if movil else 448)], x, z)
    m = (x > PX0) & (x < PX1) & (z > PZ0) & (z < PZ1)
    h[m] = bilineal(REJ[('p', 24 if movil else 12)], x[m], z[m])
    m = (np.abs(x) < DET / 2) & (np.abs(z) < DET / 2); h[m] = bilineal(REJ['d'], x[m], z[m])
    m = (np.abs(x) < PATIO / 2) & (np.abs(z) < PATIO / 2); h[m] = bilineal(REJ['t'], x[m], z[m])
    return np.maximum(h, NIVEL)


# ---------- 9. los edificios: alturas, eje del tejado y color del tejado medido en la ortofoto ----------
def rect_min(P):
    P = np.asarray(P); best = None
    for g in np.radians(np.arange(0, 180, 1.0)):
        c, s_ = math.cos(g), math.sin(g)
        u = P[:, 0] * c + P[:, 1] * s_; v = -P[:, 0] * s_ + P[:, 1] * c
        a = np.ptp(u) * np.ptp(v)
        if best is None or a < best[0]: best = (a, g, np.ptp(u), np.ptp(v))
    a, g, lu, lv = best
    if lv > lu: g += math.pi / 2; lu, lv = lv, lu
    return g, lu, lv


def px_de(x0, z0, mpx):
    return lambda P: np.round((np.asarray(P) - [x0, z0]) / mpx).astype(np.int32)


def mascara(shape, P, a_px, dil_px=0):
    m = np.zeros(shape[:2], np.uint8)
    cv2.fillPoly(m, [a_px(P)], 1)
    if dil_px > 0: m = cv2.dilate(m, np.ones((2 * dil_px + 1, 2 * dil_px + 1), np.uint8))
    if dil_px < 0: m = cv2.erode(m, np.ones((-2 * dil_px + 1, -2 * dil_px + 1), np.uint8))
    return m.astype(bool)


a_det = px_de(-DET / 2, -DET / 2, MPX_D); a_pas = px_de(PX0, PZ0, MPX_P)
EDIF = []
cuenta = {'teja': 0, 'pizarra': 0, 'chapa': 0}
for p in partes:
    P = np.array(p['anillo'][:-1] if p['anillo'][0] == p['anillo'][-1] else p['anillo'])
    if len(P) < 3 or p['pisos'] < 1: continue
    area = .5 * abs(np.dot(P[:, 0], np.roll(P[:, 1], 1)) - np.dot(P[:, 1], np.roll(P[:, 0], 1)))
    if area < 6: continue
    cx_, cz_ = P.mean(axis=0)
    if abs(cx_) < DET / 2 - 20 and abs(cz_) < DET / 2 - 20: img, apx, er = OD, a_det, 4
    elif PX0 + 20 < cx_ < PX1 - 20 and PZ0 + 20 < cz_ < PZ1 - 20: img, apx, er = OP, a_pas, 1
    else: continue
    m = mascara(img.shape, P, apx, -er)
    if m.sum() < 4: m = mascara(img.shape, P, apx, 0)
    col = np.median(img[m], axis=0) if m.any() else np.array([150, 90, 70])
    r_, g_, b_ = (float(v) for v in col); lum = (r_ + g_ + b_) / 3
    if r_ > g_ + 14 and r_ > b_ + 22: tipo = 'teja'
    elif lum < 105 and max(r_, g_, b_) - min(r_, g_, b_) < 34: tipo = 'pizarra'
    else: tipo = 'chapa'
    cuenta[tipo] += 1
    eje, lu, lv = rect_min(P)
    base = float(suelo(P[:, 0], P[:, 1]).min())
    EDIF.append({'a': [[round(float(x), 2), round(float(z), 2)] for x, z in P], 'y': round(base - COTA - .4, 2),
                 'h': round(p['pisos'] * 2.85 + .55, 2), 'c': '#%02x%02x%02x' % tuple(int(v) for v in col), 't': tipo,
                 'e': round(eje, 4), 'p': {'teja': .47, 'pizarra': .58, 'chapa': .24}[tipo], 'n': p['pisos']})
print('edificios', len(EDIF), cuenta, flush=True)


# ---------- 10. las ortofotos publicadas: sin los tejados (van en 3D) ni sus sombras ----------
def sin_tejados(img, x0, z0, mpx, extra=()):
    apx = px_de(x0, z0, mpx)
    H_, W_ = img.shape[:2]
    lum = img.mean(axis=2)
    mk = np.zeros((H_, W_), np.uint8)
    lista = [(np.array(e['a']), e['h']) for e in EDIF] + list(extra)
    for P, h in lista:
        if P[:, 0].max() < x0 - 20 or P[:, 0].min() > x0 + W_ * mpx + 20 or P[:, 1].max() < z0 - 20 or P[:, 1].min() > z0 + H_ * mpx + 20: continue
        q = apx(P)
        cv2.fillPoly(mk, [q], 1)
        # la sombra del vuelo (sol al sur, ~60°): hacia el norte, hasta 0,6 × la altura, solo donde está oscuro
        sm = np.zeros_like(mk)
        for d in np.arange(.5, .6 * h + .01, .5):
            cv2.fillPoly(sm, [q - [0, int(round(d / mpx))]], 1)
        mk |= (sm.astype(bool) & (lum < 80)).astype(np.uint8)
    k = max(1, int(round(1.0 / mpx)))
    mk = cv2.dilate(mk, np.ones((2 * k + 1, 2 * k + 1), np.uint8))
    return cv2.inpaint(img, mk * 255, max(3, int(round(2.0 / mpx))), cv2.INPAINT_TELEA)


CONJUNTO_PLANTA = [(np.array(p['xz'][:-1], np.float64), 3 * 2.85 + 3 if p['plantas'] >= 3 else p['plantas'] * 2.85 + 1.5) for p in PIEZAS]
t0 = time.time()
OPl = sin_tejados(OP, PX0, PZ0, MPX_P, CONJUNTO_PLANTA)
ODl = sin_tejados(cv2.resize(OD, (2048, 2048), interpolation=cv2.INTER_AREA), -DET / 2, -DET / 2, DET / 2048, CONJUNTO_PLANTA)
OTl = sin_tejados(cv2.resize(OT, (1024, 1024), interpolation=cv2.INTER_AREA), -PATIO / 2, -PATIO / 2, PATIO / 1024, CONJUNTO_PLANTA)
print(f'tejados borrados de las ortofotos ({time.time() - t0:.0f} s)', flush=True)


def guarda_img(a, nombre, q=52, ajusta=True):
    im = Image.fromarray(a)
    if ajusta: im = ImageEnhance.Contrast(im).enhance(1.06); im = ImageEnhance.Color(im).enhance(.96)
    im.save(OUT / (nombre + '.webp'), quality=q, method=6)
    return im.size


for lado, q in ((2048, 50), (3072, 50)):
    guarda_img(cv2.resize(OG, (lado, round(lado * alto / ancho)), interpolation=cv2.INTER_AREA), f'orto-{lado}', q)
PAS_ORTO = {}
for clave, mpx, q in (('m', 3.0, 50), ('e', 1.5, 52)):
    W_ = round((PX1 - PX0) / mpx); H_ = round((PZ1 - PZ0) / mpx)
    a = cv2.resize(OPl, (W_, H_), interpolation=cv2.INTER_AREA)
    mitad = H_ // 2
    for k, trozo in enumerate((a[:mitad], a[mitad:])):
        guarda_img(np.ascontiguousarray(trozo), f'pasillo-orto-{clave}-{k}', q)
    PAS_ORTO[clave] = [W_, H_, mitad]
guarda_img(ODl, 'detalle-orto-2048', 54); guarda_img(cv2.resize(ODl, (1024, 1024), interpolation=cv2.INTER_AREA), 'detalle-orto-1024', 54)
guarda_img(OTl, 'patio-orto-1024', 60); guarda_img(cv2.resize(OTl, (512, 512), interpolation=cv2.INTER_AREA), 'patio-orto-512', 60)

# el agua (para mar.js): profundidad bajo el nivel medio, 0 en la orilla y 1 desde 12 m, en la caja entera (1024 px de ancho)
MAR_W = 1024; MAR_H = round(MAR_W * alto / ancho)
prof = np.clip((NIVEL - dem) / 12, 0, 1)
prof[~(MAR | RIA)] = 0
agua_img = cv2.resize(prof.astype(np.float32), (MAR_W, MAR_H), interpolation=cv2.INTER_AREA)
mascara_agua = cv2.resize((MAR | RIA).astype(np.float32), (MAR_W, MAR_H), interpolation=cv2.INTER_AREA)
Image.fromarray(np.dstack([np.round(agua_img * 255), np.round(mascara_agua * 255), np.zeros_like(agua_img)]).astype(np.uint8)).save(OUT / 'agua-1024.png', optimize=True)

# ---------- 11. árboles: donde la ortofoto tiene bosque (encinas de la ría, setos y sebes), cerca del camino y de Poo ----------
celda = 5.0
nxA = int((PX1 - PX0) / celda); nzA = int((PZ1 - PZ0) / celda)
Ac = cv2.resize(OP, (nxA, nzA), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
lumA = Ac.mean(axis=2)
# el bosque de la costa sale en la PNOA verde oscuro tirando a azul (más azul que verde: la bruma del mar), los prados
# verde claro: verde bastante por encima del rojo, oscuro y con textura de copas (medido en la ortofoto, 2026-12-09:
# bosque (0,11 0,25 0,31) / (0,23 0,36 0,38), loma de la playa (0,14 0,23 0,29), prado (0,31 0,54 0,43))
verdeA = Ac[..., 1] > Ac[..., 0] * 1.3
textura = nd.generic_filter(lumA, np.std, size=3)
bosque = verdeA & (lumA < .34) & (lumA > .1) & (textura > .01)
bosque = nd.binary_opening(bosque, iterations=1)
XA, ZA = np.meshgrid(PX0 + (np.arange(nxA) + .5) * celda, PZ0 + (np.arange(nzA) + .5) * celda)
# la sombra de los acantilados también es verde oscura: nada a menos de 15 m del agua
_aguaA = (suelo(XA.ravel(), ZA.ravel()) <= NIVEL + .05).reshape(XA.shape)
bosque &= nd.distance_transform_edt(~_aguaA) * celda > 15
print('bosque en la franja de costa', f'{bosque.mean() * 100:.1f} %', flush=True)
libre = np.ones_like(bosque)
apA = px_de(PX0, PZ0, celda)
mE = np.zeros(bosque.shape, np.uint8)
for e in EDIF: cv2.fillPoly(mE, [apA(np.array(e['a']))], 1)
for P, _ in CONJUNTO_PLANTA: cv2.fillPoly(mE, [apA(P)], 1)
# las tres parcelas del conjunto: su jardín lo pone Casa
for p in HUELLA['piezas']:
    if p['tipo'] == 'parcela': cv2.fillPoly(mE, [apA(np.array(p['xz']))], 1)
libre &= ~cv2.dilate(mE, np.ones((3, 3), np.uint8)).astype(bool)
from scipy.spatial import cKDTree
arbolCamino = cKDTree(CAMINO)
dC, _ = arbolCamino.query(np.c_[XA.ravel(), ZA.ravel()]); dC = dC.reshape(XA.shape)
libre &= dC > 3.5
libre &= suelo(XA.ravel(), ZA.ravel()).reshape(XA.shape) > NIVEL + 1.5     # nada en el agua ni en el arenal
zona = np.hypot(XA, ZA) < 1500
rng = np.random.default_rng(11)
cand = np.argwhere(bosque & libre & zona)
arboles = []
for i, j in cand:
    if rng.random() < .55:
        x = XA[i, j] + rng.uniform(-2.2, 2.2); z = ZA[i, j] + rng.uniform(-2.2, 2.2)
        arboles.append((x, z, rng.uniform(.6, 1.05)))       # encinas, laureles y castaños de costa: más bajos que las hayas
arboles = np.array(arboles).reshape(-1, 3)
assert len(arboles) > 1000, f'solo {len(arboles)} árboles: revisar la clasificación del bosque'
orden = np.argsort(np.hypot(arboles[:, 0], arboles[:, 1]) + rng.uniform(0, 400, len(arboles)) * (np.hypot(arboles[:, 0], arboles[:, 1]) > 300))
arboles = arboles[orden][:14000]
(OUT / 'arboles.bin').write_bytes(np.c_[np.round(arboles[:, 0] * 2), np.round(arboles[:, 1] * 2), np.round(arboles[:, 2] * 100)].astype('<i2').tobytes())
print('árboles', len(arboles), '· a menos de 300 m del conjunto', int((np.hypot(arboles[:, 0], arboles[:, 1]) < 300).sum()), flush=True)

# ---------- 12. el raíl ----------
# el estado hasta aquí, para scripts/mundo-rail-rapido.py (rehace el raíl, el horizonte y terreno.json en segundos)
import pickle, types
_estado = {}
for _k, _v in list(globals().items()):
    if _k.startswith('__') or isinstance(_v, (types.ModuleType, types.FunctionType, type)): continue
    try: pickle.dumps(_v, protocol=4); _estado[_k] = _v
    except Exception: pass
(R / 'pruebas' / '3d-fuente').mkdir(parents=True, exist_ok=True)
with open(R / 'pruebas' / '3d-fuente' / 'mundo-estado.pkl', 'wb') as _f: pickle.dump(_estado, _f, protocol=4)
del _estado
FOTO = R / 'data' / 'casa-foto.json'
FOTO_PROV = R / 'data' / 'casa-foto-provisional.json'
foto = json.loads((FOTO if FOTO.exists() else FOTO_PROV).read_text(encoding='utf-8'))
FOTO_FUENTE = 'data/casa-foto.json' if FOTO.exists() else 'data/casa-foto-provisional.json'
# Marco: x este, z sur, y sobre la cota del conjunto (COTA). rel(): cámara a «sobre» metros del suelo, mirando a un punto con
# su y sobre COTA. La portada no gira la cámara: rail.js corre el conjunto a un lado del título con setViewOffset.
HERO_C = (0.5, 5.0, 1.0)                                       # el centro del conjunto (entre los dos núcleos, a media altura)
HERO_RUMBO, HERO_D, HERO_SOBRE = 200.0, 66.0, 24.0             # desde el conjunto (0 = N), m en horizontal, m sobre el suelo
_r = math.radians(HERO_RUMBO)
_hx, _hz = HERO_C[0] + math.sin(_r) * HERO_D, HERO_C[2] - math.cos(_r) * HERO_D
HERO = {'p': [_hx, float(suelo(_hx, _hz)[0]) + HERO_SOBRE, _hz], 'm': [HERO_C[0], COTA + HERO_C[1], HERO_C[2]], 'parada': 0}
LLEGAR = {'p': [-330.0, COTA + 150, -1150.0], 'm': [-60.0, COTA - 40, 150.0], 'parada': 1}


def rel(dx, dz, sobre, mira, parada=None):
    y = float(suelo(dx, dz)[0]) + sobre
    return {'p': [dx, y, dz], 'm': [mira[0], COTA + mira[1], mira[2]], 'parada': parada}


# el camino a pie: de la arena al portón, la cámara unos metros por encima, mirando 45 m más adelante por el camino
L_CAM = len(CAMINO) * 2.0
CAMINO_RAIL = []
for d_ in np.arange(0, L_CAM - 10, 38.0):
    i = int(d_ / 2); j = min(len(CAMINO) - 1, int((d_ + 45) / 2))
    x, z = CAMINO[i]; mx, mz = CAMINO[j]
    sobre = 9.0 if d_ < 40 else 6.0
    CAMINO_RAIL.append({'p': [float(x), float(suelo(x, z)[0]) + sobre, float(z)], 'm': [float(mx), float(suelo(mx, mz)[0]) + 2.5, float(mz)], 'parada': None,
                        'camino': round(float(d_), 1)})
fx, fy, fz = foto['pos']; mx_, my_, mz_ = foto['mira']
PARADAS = [
    HERO,                                                      # 0 · portada: el conjunto desde el jardín (SSO), el mar detrás
    LLEGAR,                                                    # 1 · cómo llegar: alta sobre la ría y la playa de Poo
    rel(-300, -560, 45, (-200, 2, -260)),                      # 1→2 · baja sobre la boca de la ría, hacia el arenal
    *CAMINO_RAIL,                                              # … el viejo camino, de la arena al portón
    rel(PORTON[0], PORTON[1] - 4, 4.5, (1.0, 3.5, 0)),          # … en el portón, mirando al patio
    rel(0.7, -9, 4.0, (0.7, 3.5, 12)),                         # … cruza el patio y pasa entre los dos bloques…
    rel(0.9, 7, 4.5, (8, 3.5, 22)),
    rel(12, 22, 5.0, (14, 4, 2)),                              # … y se vuelve en el jardín a la fachada de los miradores
    {'p': [fx, COTA + fy, fz], 'm': [mx_, COTA + my_, mz_], 'parada': 2},   # 2 · la foto
    rel(6, 17, 2.6, (9, 4, 2), 3),                             # 3 · ante la fachada (la hoja tapa el mundo)
    rel(40, -120, 60, (100, 20, -800)),                        # 3→4 · sube por encima del pueblo hacia el mar
    None,                                                      # 4 · el entorno (abajo)
    rel(4, 12, 12, (0, 2, 28)),                                # 4→5 · vuelve y baja entre los bloques, hacia la piscina
    rel(6, 33.5, 1.7, (-6, 1, 22), 5),                         # 5 · servicios: en el solárium, al atardecer (al este hay
                                                               #     una casa vecina del Catastro pegada al seto)
    rel(0, 18, 20, (2, 3, -10)),                               # 5→6 · por encima de los tejados, entre los bloques
    rel(-4, -34, 2.6, (16, 3.5, -7), 6),                       # 6 · reservar: de noche, desde la calle, la recepción y el patio
]
# 4 · el entorno: sobre el mar, 1,6 km al norte y 150 m sobre el agua, mirando a tierra (212°, 1° abajo): delante la
# costa (la concha de Poo, la ría y el conjunto en el centro, Celorio a la derecha) y detrás el Cuera (Torbina a 173°).
# Desde ahí cabe todo en 71° de acimut (Torbina 177°, Celorio 248°); desde tierra, costa y sierra quedan a más de 110°.
_r4 = math.radians(212 - CONV)                                  # rumbo verdadero → cuadrícula
_u = np.array([math.sin(_r4), -math.cos(_r4)])
_c = np.array([300.0, -1600.0])
_cy = 150.0                                                     # m sobre el mar (la cota, no sobre COTA)
_i4 = PARADAS.index(None)
PARADAS[_i4] = {'p': [float(_c[0]), _cy, float(_c[1])], 'm': [float(_c[0] + _u[0] * 1000), _cy - 1000 * math.tan(math.radians(1)), float(_c[1] + _u[1] * 1000)], 'parada': 4}
rail = PARADAS
for r_ in rail:
    r_['p'] = [round(float(v), 2) for v in r_['p']]; r_['m'] = [round(float(v), 2) for v in r_['m']]


# Catmull-Rom centrípeta como THREE.CatmullRomCurve3 (para comprobar el raíl que pinta el navegador)
def catmull(P, n_por=40):
    P = np.asarray(P, np.float64); L = len(P); out = []
    for k in range(L - 1):
        p0 = P[k - 1] if k > 0 else 2 * P[0] - P[1]
        p1, p2 = P[k], P[k + 1]
        p3 = P[k + 2] if k + 2 < L else 2 * P[L - 1] - P[L - 2]
        d0 = np.sum((p1 - p0) ** 2) ** .25; d1 = np.sum((p2 - p1) ** 2) ** .25; d2 = np.sum((p3 - p2) ** 2) ** .25
        if d1 < 1e-4: d1 = 1.0
        if d0 < 1e-4: d0 = d1
        if d2 < 1e-4: d2 = d1
        t1 = ((p1 - p0) / d0 - (p2 - p0) / (d0 + d1) + (p2 - p1) / d1) * d1
        t2 = ((p2 - p1) / d1 - (p3 - p1) / (d1 + d2) + (p3 - p2) / d2) * d1
        c0, c1, c2, c3 = p1, t1, -3 * p1 + 3 * p2 - 2 * t1 - t2, 2 * p1 - 2 * p2 + t1 + t2
        for t in np.linspace(0, 1, n_por, endpoint=False):
            out.append((c0 + c1 * t + c2 * t * t + c3 * t ** 3, k + t))
    out.append((P[-1], L - 1.0))
    return np.array([o[0] for o in out]), np.array([o[1] for o in out])


curva, tseg = catmull([[r_['p'][0], r_['p'][1] - COTA, r_['p'][2]] for r_ in rail])
alto_sobre = curva[:, 1] - (suelo(curva[:, 0], curva[:, 2]) - COTA)
i_p = {r_['parada']: i for i, r_ in enumerate(rail) if r_['parada'] is not None}
en_vuelo = (tseg >= i_p[0]) & (tseg <= i_p[1])
print(f"raíl: {len(rail)} puntos; de la portada a «Cómo llegar», el punto más bajo va a {alto_sobre[en_vuelo].min():.1f} m del suelo; "
      f"en todo el raíl, a {alto_sobre.min():.2f} m", flush=True)
assert alto_sobre[en_vuelo].min() > 8, 'el vuelo de la portada a «Cómo llegar» se mete en el relieve'
# en la parada 2 manda la foto (la cámara de Casa, 5,4 m sobre la terraza, en el jardín que sube): ahí no se exige
_foto = np.abs(tseg - i_p[2]) < .6
_k = int(np.argmin(np.where(_foto, 1e9, alto_sobre)))
print(f'raíl fuera de la foto: lo más bajo, {alto_sobre[_k]:.2f} m en el tramo {tseg[_k]:.2f} ({curva[_k, 0]:.1f}, {curva[_k, 2]:.1f}); '
      f'en la foto, {alto_sobre[_foto].min():.2f} m', flush=True)
assert alto_sobre[~_foto].min() > .9, 'el raíl se mete en el suelo'

# ---------- 13. horizonte real desde el conjunto (plan B): ángulo de lo más alto, por acimut y por distancia ----------
ojo = COTA + 6                                                   # a la altura de la primera planta
ACIM = list(range(80, 282, 2))
BANDAS = ((25, 1500), (1500, 5000), (5000, 12000))
horizonte = []
for lim in BANDAS:
    fila = []
    for az in ACIM:
        a = math.radians(az - CONV)                              # acimut verdadero → cuadrícula UTM
        ds = np.arange(lim[0], lim[1], 10 if lim[0] < 1500 else 25)
        x = math.sin(a) * ds; z = -math.cos(a) * ds
        ok = (x + E0 > X0) & (x + E0 < X1) & (N0 - z > Y0) & (N0 - z < Y1)
        ang = np.degrees(np.arctan2(cota_xz(x[ok], z[ok]) - ojo - ds[ok] ** 2 / (2 * 6371000 / .87), ds[ok])) if ok.any() else np.array([-30.0])
        fila.append(round(float(ang.max()), 2))
    horizonte.append(fila)

# las cumbres del Cuera que se ven desde el conjunto (OSM natural=peak con nombre; se ve si nada la tapa)
CUMBRES = []
for e in osm_k['elements']:
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('natural') == 'peak' and t.get('name') and t.get('ele'):
        x, z = (float(v) for v in loc(e['lat'], e['lon'])); d = math.hypot(x, z)
        if not (X0 < x + E0 < X1 and Y0 < N0 - z < Y1) or d > 12000: continue
        ds = np.arange(30, d - 60, 15.0); u = np.array([x, z]) / d
        ele = float(t['ele']); ang = math.degrees(math.atan2(ele - ojo - d * d / (2 * 6371000 / .87), d))
        tapa = np.degrees(np.arctan2(cota_xz(u[0] * ds, u[1] * ds) - ojo - ds ** 2 / (2 * 6371000 / .87), ds)).max() if len(ds) else -90
        CUMBRES.append({'nombre': t['name'], 'ele': round(ele), 'km': round(d / 1000, 2), 'xz': [round(x), round(z)],
                        'rumbo': round((math.degrees(math.atan2(x, -z)) + CONV) % 360, 1), 'se_ve': bool(ang > tapa - .05), 'osm': f"node/{e['id']}"})
CUMBRES.sort(key=lambda c: -c['ele'])
print('cumbres:', ', '.join(f"{c['nombre']} {c['ele']} m ({'se ve' if c['se_ve'] else 'tapada'})" for c in CUMBRES[:8]), flush=True)

# ---------- 14. salida ----------
# dónde corta la costa los bordes oeste y este de la caja (z del último píxel de mar, de norte a sur): mar.js no deja pasar
# el agua más al sur fuera de la caja
COSTA_BORDES = [round(float(zg0 + np.flatnonzero(MAR[:, c_]).max() * PASO), 1) if MAR[:, c_].any() else round(float(zg0), 1) for c_ in (1, DW - 2)]
uv = lambda x, z: [round(float((x + E0 - X0) / ancho), 4), round(float((Y1 - (N0 - z)) / alto), 4)]
MIN_PIE = max(2, math.ceil(M_CORTO / 80))                       # 80 m por minuto, mínimo 2 (feedback_callejero_osm_canvas)
meta = {
    'caja': {'utm30': [X0, Y0, X1, Y1], 's': round(float(lat_c.min()), 5), 'n': round(float(lat_c.max()), 5), 'o': round(float(lon_c.min()), 5), 'e': round(float(lon_c.max()), 5)},
    'ancho': ancho, 'alto': alto, 'mallas': MALLAS, 'exageracion': EX, 'despl': DESPL, 'min': round(float(dem.min()), 1), 'max': round(float(dem.max()), 1),
    'casa': {'xz': [round(E0 - EC, 2), round(NC - N0, 2)], 'cota': COTA, 'latlon': [LAT0, LON0], 'utm30': [E0, N0], 'centro': [0.5, 1.0],
             'bloques': {b: {'cota': v['cota_mdt'], 'y': round(v['cota_mdt'] - COTA, 2), 'rango_mdt': v['rango']} for b, v in BLOQUES.items()},
             'convergencia': round(CONV, 3), 'porton': [round(PORTON[0], 2), round(PORTON[1], 2)], 'piscina': PISCINA},
    'pasillo': {'x0': PX0, 'z0': PZ0, 'x1': PX1, 'z1': PZ1, 'mallas': PAS, 'orto': PAS_ORTO, 'que': 'la franja de costa de Celorio a Llanes'},
    'detalle': {'lado': DET, 'n': DET_N}, 'patio': {'lado': PATIO, 'n': PATIO_N},
    'mar': {'nivel': NIVEL, 'y': round(NIVEL - COTA, 2), 'textura': 'agua-1024.png', 'formato': 'R = profundidad (0 orilla … 1 desde 12 m), G = agua (mar y ría)',
            'marea': 'sin marea: nivel medio del mar (el cero del MDT05)', 'costa': COSTA_BORDES},
    'rail': rail, 'foto': {'fuente': FOTO_FUENTE, **foto},
    'camino': {'puntos': [[round(float(x), 1), round(float(z), 1)] for x, z in CAMINO[::2]], 'metros': round(M_VIEJO), 'metros_corto': round(M_CORTO),
               'metros_osrm': round(M_OSRM) if M_OSRM else None, 'minutos': MIN_PIE, 'vias': [{'highway': h, 'osm': f'way/{wid}'} for h, wid in vias_v],
               'desde': 'el portón del conjunto', 'hasta': 'la arena de la playa de Poo (OSM way 303092437)'},
    'edificios': EDIF, 'muros': [], 'arboles': {'n': int(len(arboles)), 'archivo': 'arboles.bin', 'formato': 'Int16 LE: x·2, z·2, escala·100'},
    'carretera': [[round(float(x), 1), round(float(z), 1)] for x, z in CAMINO[::2]],
    'cumbres': CUMBRES,
    'horizonte': {'acimut': ACIM, 'bandas': horizonte, 'desde': 'el conjunto, a 6 m sobre el suelo'},
    'ruta_uv': [uv(x, z) for x, z in CAMINO[::10]],
    'fuente': 'MDT05 y ortofoto PNOA © Instituto Geográfico Nacional (CC BY 4.0) · edificios © Dirección General del Catastro · caminos y costa © colaboradores de OpenStreetMap (ODbL)',
}
(OUT / 'terreno.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
(OUT / 'horizonte.json').write_text(json.dumps({'horizonte': meta['horizonte'], 'ruta_uv': meta['ruta_uv'], 'casa_uv': uv(0, 0), 'cumbres': [c for c in CUMBRES if c['se_ve']][:12], 'fuente': meta['fuente']}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
(R / 'data' / 'mundo-camino.json').write_text(json.dumps({
    'nota': 'El camino a pie del conjunto a la playa de Poo (agente Mundo, scripts/terreno.py). Metros por el grafo peatonal de OSM (Dijkstra); minutos = ceil(m / 80), mínimo 2.',
    'desde': meta['camino']['desde'], 'hasta': meta['camino']['hasta'], 'metros_viejo_camino': round(M_VIEJO), 'metros_mas_corto': round(M_CORTO),
    'metros_osrm_a_pie': round(M_OSRM) if M_OSRM else None, 'minutos': MIN_PIE, 'vias': meta['camino']['vias'],
    'metros_a_la_arena_de_la_ria': round(M_RIA), 'nota_ria': 'el polígono de la playa en OSM sigue por la ría como un brazo de arena; hasta su punto más cercano hay menos, pero «la playa» es la concha que da al mar',
    'fuente': '© colaboradores de OpenStreetMap (ODbL); OSRM a pie (routing.openstreetmap.de)', 'fecha': time.strftime('%Y-%m-%d')}, ensure_ascii=False, indent=1), encoding='utf-8')
viejos = [f for f in OUT.iterdir() if f.name.startswith(('alturas-', 'pasillo-alturas-')) and f.name not in {f'alturas-{a}x{b}.bin' for a, b in MALLAS} | {f'pasillo-alturas-{a}x{b}.bin' for a, b in PAS}]
viejos += [OUT / n for n in ('orto-2048.jpg', 'orto-4096.jpg', 'orto-4096.webp', 'detalle-orto-2048.jpg') if (OUT / n).exists()]
for f in viejos: f.unlink()
print('cota del conjunto', COTA, '· raíl', len(rail), 'puntos · edificios', len(EDIF), '· árboles', len(arboles), f'· a pie {M_CORTO:.0f} m ({MIN_PIE} min)')
tot = 0
for p in sorted(OUT.iterdir()):
    tot += p.stat().st_size; print(f'{p.name:30} {p.stat().st_size // 1024:6} KB')
print(f'total img/terreno: {tot / 1048576:.1f} MB')
