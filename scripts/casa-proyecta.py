"""Proyecta puntos (u, v, y) del bloque en una foto con su cámara ajustada. Uso:
python -I -X utf8 scripts/casa-proyecta.py hab1-10 "u,v,y;u,v,y" [du,dv]"""
import json, math, os, sys
import numpy as np
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cam = json.load(open(os.path.join(RAIZ, f'ref/raw/casa-camara-{sys.argv[1]}.json'), encoding='utf-8'))
R = np.array(cam['R']); C = np.array(cam['pos']); f = cam['f_px']; W, H = cam['ancho'], cam['alto']
b = math.radians(119.8); U = np.array([math.sin(b), -math.cos(b)]); V = np.array([-U[1], U[0]])
du, dv = map(float, sys.argv[3].split(',')) if len(sys.argv) > 3 else (0, 0)
for t in sys.argv[2].split(';'):
    u, v, y = map(float, t.split(',')); u += du; v += dv
    xz = u * U + v * V; d = R @ (np.array([xz[0], y, xz[1]]) - C)
    print(t, '→', round(f * d[0] / d[2] + W / 2), round(f * d[1] / d[2] + H / 2))
