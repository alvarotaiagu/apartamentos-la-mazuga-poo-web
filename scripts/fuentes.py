# Letras AUTOALOJADAS (SIL OFL). Baja de Google Fonts los woff2 latin y latin-ext y escribe css/fuentes.css.
#   python -I -X utf8 scripts/fuentes.py
# - Bricolage Grotesque (SIL OFL 1.1, Mathieu Triay): grotesca con ejes de tamaño óptico (12-96), ancho (75-100) y peso
#   (200-800). Una sola familia: titulares estrechos y pesados con sus trampas de tinta (que recuerdan las letras a pincel
#   del rótulo «Cueto Mazuga») y texto a tamaño óptico pequeño. No la usa ninguna de las últimas diez webs de la cartera
#   (Anek Latin en C'Ambrosio, Archivo en Llanes: comprobado el 2026-12-09).
# Comprueba € ñ tildes ¡ ¿ « » · ² ×.
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'
DEST.mkdir(exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [('Bricolage Grotesque', 'family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800', 'bricolage')]


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letras autoalojadas (scripts/fuentes.py). SIL Open Font License 1.1: Bricolage Grotesque (Mathieu Triay).\n   Subconjuntos latin y latin-ext de Google Fonts; ejes de tamaño óptico, ancho y peso. */']
for nombre, consulta, corto in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?' + consulta + '&display=swap').decode('utf-8')
    n = 0
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext'):
            continue
        url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        ancho = re.search(r'font-stretch: ([\d% ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{sub}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{nombre}"; font-style: normal; font-weight: {peso}; font-stretch: {ancho}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        n += 1
    print(nombre, n, 'ficheros')
# reserva con proporciones parecidas (evita el salto al cargar)
css.append('@font-face { font-family: "Bricolage reserva"; src: local("Arial"), local("Helvetica"); size-adjust: 97%; ascent-override: 95%; descent-override: 26%; line-gap-override: 0%; }')
(RAIZ / 'css').mkdir(exist_ok=True)
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·×²'
for f in sorted(DEST.glob('*-latin.woff2')):
    try:
        t = TTFont(f); cmap = t.getBestCmap()
    except Exception as e:
        print(' ', f.name, 'no se puede abrir (¿falta brotli?):', e); continue
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    tnum = 'tnum' in {fr.FeatureTag for fr in t['GSUB'].table.FeatureList.FeatureRecord} if 'GSUB' in t else False
    ejes = [a.axisTag + f'{a.minValue:g}-{a.maxValue:g}' for a in t['fvar'].axes] if 'fvar' in t else []
    print(' ', f.name, f.stat().st_size // 1024, 'KB', ('faltan: ' + ' '.join(faltan)) if faltan else 'glifos bien', '· tnum' if tnum else '· sin tnum', ' '.join(ejes))
print('→ css/fuentes.css, fuentes/*.woff2')
