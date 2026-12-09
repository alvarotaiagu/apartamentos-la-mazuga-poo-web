# Distancias reales desde el conjunto (agente Mundo) → data/distancias.json
#   python -I -X utf8 scripts/mundo-distancias.py        (desde la carpeta de la web; después de scripts/terreno.py)
#
# - Sitios: elementos de OpenStreetMap por su id (nombres comprobados en OSM el 2026-12-09; ver «osm» en cada sitio).
# - En coche: OSRM (router.project-osrm.org, perfil coche) desde el origen de data/conjunto-huella.json (Catastro).
#   Los minutos son los de OSRM (optimistas): la web debe decir «unos N min».
# - A pie hasta la playa de Poo: los de data/mundo-camino.json (scripts/terreno.py: grafo peatonal de OSM + OSRM a pie).
# Respuestas guardadas en ref/raw/mundo-osm-sitios-id.json y ref/raw/mundo-osrm-coche-*.json (no se vuelven a pedir).
# User-Agent genérico, sin datos personales. © colaboradores de OpenStreetMap (ODbL); OSRM.
import json, pathlib, sys, time, urllib.parse, urllib.request
sys.stdout.reconfigure(encoding='utf-8')

R = pathlib.Path(__file__).resolve().parent.parent
RAW = R / 'ref' / 'raw'; RAW.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'mapa-relieve-script/1.0 (uso puntual)'}
H = json.loads((R / 'data' / 'conjunto-huella.json').read_text(encoding='utf-8'))
LAT0, LON0 = H['origen']['lat'], H['origen']['lon']
ESPEJOS = ['https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass-api.de/api/interpreter',
           'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']

# (clave, nombre que se enseña, id de OSM, nota). El nombre es el de OSM en castellano (name:es si lo hay).
SITIOS = [
    ('poo', 'Playa de Poo', 'way/303092437', 'la concha de Poo (natural=beach)'),
    ('celorio', 'Playa de Celorio (Palombina)', 'way/1536930660', 'en OSM «Playa de Palombina», la de Celorio; pegada, «Playa de las Cámaras» (way/1536930659)'),
    ('llanes', 'Llanes (centro)', 'node/30157832', 'el centro de la villa (place=town)'),
    ('llanes-puerto', 'Llanes (puerto)', 'way/28818849', 'la calle El Muelle, en el puerto (OSM no tiene el puerto como área con nombre)'),
    ('sablon', 'Playa del Sablón', 'way/42203106', 'en Llanes'),
    ('pria', 'Bufones de Pría', 'node/13041281010', 'natural=blowhole; los aparcamientos están a unos 500–900 m a pie'),
    ('gulpiyuri', 'Playa de Gulpiyuri', 'way/520663412', 'se llega a pie desde la carretera (unos 10 min)'),
    ('ribadesella', 'Ribadesella', 'node/29847633', 'OSM «Ribadesella / Ribeseya»'),
    ('cangas', 'Cangas de Onís', 'node/496068719', "OSM «Cangas de Onís / Cangues d'Onís»"),
    ('covadonga', 'Covadonga', 'node/35833800', 'OSM «Cuadonga / Covadonga»'),
    ('lagos', 'Lagos de Covadonga', 'node/2124894479', 'place=locality junto al lago Enol. En temporada alta el acceso en coche se restringe '
                                                        '(autobús desde Cangas): confirmar fechas antes de publicarlo'),
    ('ovd', 'Aeropuerto de Asturias', 'way/35951935', 'OVD'),
    ('sdr', 'Aeropuerto de Santander', 'way/167056577', 'SDR; OSM «Aeropuerto de Santander-Seve Ballesteros»'),
]


def overpass(q, nombre):
    f = RAW / nombre
    if f.exists() and f.stat().st_size > 200: return json.loads(f.read_text(encoding='utf-8'))
    for url in ESPEJOS * 3:
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers=UA, data=urllib.parse.urlencode({'data': q}).encode()), timeout=180).read()
            j = json.loads(d); f.write_bytes(d); return j
        except Exception as e:                       # 502, 504, una página de error en vez de JSON: el siguiente espejo
            print('  Overpass falla en', url.split('/')[2], str(e)[:80]); time.sleep(6)
    raise SystemExit('Overpass no responde (probar más tarde: los espejos están saturados)')


def osrm(lat, lon, nombre):
    f = RAW / f'mundo-osrm-coche-{nombre}.json'
    if f.exists(): return json.loads(f.read_text(encoding='utf-8'))
    url = f'https://router.project-osrm.org/route/v1/driving/{LON0},{LAT0};{lon},{lat}?overview=false&alternatives=false'
    for k in range(4):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            j = json.loads(d)
            if j.get('code') != 'Ok': raise IOError(j.get('code'))
            f.write_bytes(d); time.sleep(1.2); return j
        except Exception as e:
            print('  OSRM falla', nombre, str(e)[:80]); time.sleep(4 + 6 * k)
    raise SystemExit('OSRM no responde')


partes = ''.join(f'{t}({i});' for t, i in (s[2].split('/') for s in SITIOS))
osm = overpass(f'[out:json][timeout:90];({partes});out center tags;', 'mundo-osm-sitios-id.json')
por_id = {f"{e['type']}/{e['id']}": e for e in osm['elements']}
sitios = []
for clave, nombre, oid, nota in SITIOS:
    e = por_id.get(oid)
    if not e: raise SystemExit(f'No está en OSM: {nombre} ({oid})')
    c = e.get('center', e); t = e.get('tags', {})
    r = osrm(c['lat'], c['lon'], clave)['routes'][0]
    sitios.append({'id': clave, 'nombre': nombre, 'km': round(r['distance'] / 1000, 1), 'minutos': max(1, round(r['duration'] / 60)), 'modo': 'coche',
                   'lat': round(c['lat'], 6), 'lon': round(c['lon'], 6), 'nota': nota,
                   'osm': {'id': oid, 'name': t.get('name'), 'name:es': t.get('name:es')}})
    print(f"{nombre:32s} {r['distance'] / 1000:6.1f} km {r['duration'] / 60:5.0f} min   OSM «{t.get('name')}»")

# a pie hasta la playa de Poo (lo que mide scripts/terreno.py)
cam = json.loads((R / 'data' / 'mundo-camino.json').read_text(encoding='utf-8'))
poo = next(s for s in sitios if s['id'] == 'poo')
pie = {**poo, 'id': 'poo-a-pie', 'modo': 'a pie', 'km': round(cam['metros_mas_corto'] / 1000, 3), 'minutos': cam['minutos'],
       'nota': f"del portón a la arena: {cam['metros_mas_corto']} m por calles y sendas de OSM (OSRM a pie: {cam['metros_osrm_a_pie']} m); "
               f"por el viejo camino de tierra y escaleras, {cam['metros_viejo_camino']} m. Minutos a 80 m/min (scripts/terreno.py)"}
sitios.insert(0, pie)
print(f"{'Playa de Poo a pie':32s} {pie['km'] * 1000:6.0f} m  {pie['minutos']:4d} min")

out = {
    'desde': {'nombre': 'Apartamentos La Mazuga (Poo de Llanes)', 'lat': LAT0, 'lon': LON0, 'fuente': 'data/conjunto-huella.json (Catastro)'},
    'fecha': time.strftime('%Y-%m-%d'),
    'fuente': 'Rutas en coche de OSRM (router.project-osrm.org) y a pie por el grafo peatonal, con datos de OpenStreetMap (ODbL). '
              'Los minutos en coche son los de OSRM: decir «unos».',
    'sitios': [{k: s[k] for k in ('nombre', 'km', 'minutos', 'modo', 'lat', 'lon', 'id', 'nota', 'osm')} for s in sitios],
}
(R / 'data' / 'distancias.json').write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ data/distancias.json')
