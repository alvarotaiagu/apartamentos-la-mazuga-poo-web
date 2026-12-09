"""Rehace solo el final de scripts/terreno.py (12. el raíl, 13. el horizonte, 14. la salida) con el estado que dejó la
última pasada entera en pruebas/3d-fuente/mundo-estado.pkl: para ajustar paradas sin esperar 15 minutos.
Uso: python -I -X utf8 scripts/mundo-rail-rapido.py      (después de una pasada entera de terreno.py)
Si cambia algo de antes del raíl (relieve, caminos, Casa: portón, piscina, bloques), hay que pasar terreno.py entero."""
import ast, pickle, sys
from pathlib import Path

R = Path(__file__).resolve().parent.parent
F = R / 'scripts' / 'terreno.py'
src = F.read_text(encoding='utf-8')
corte = src.index('# ---------- 12. el raíl ----------')
linea = src[:corte].count('\n') + 1
arbol = ast.parse(src)
antes = [n for n in arbol.body if n.lineno < linea and isinstance(n, (ast.Import, ast.ImportFrom, ast.FunctionDef, ast.ClassDef))]
# tras el corte, sin el volcado del estado (las líneas hasta «del _estado»)
fin_volcado = src.index('del _estado', corte)
fin_linea = src[:fin_volcado].count('\n') + 1
despues = [n for n in arbol.body if n.lineno > fin_linea]
g = globals()                     # el __main__ de verdad: el estado guardado tiene objetos de clases de terreno.py
g['__file__'] = str(F)
sys.argv = [str(F)]
exec(compile(ast.Module(body=antes, type_ignores=[]), str(F), 'exec'), g)
g.update(pickle.loads((R / 'pruebas' / '3d-fuente' / 'mundo-estado.pkl').read_bytes()))
exec(compile(ast.Module(body=despues, type_ignores=[]), str(F), 'exec'), g)
