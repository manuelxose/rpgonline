"""The two sheets of the second proposal: the plan over the game's own view from above, and the palette.
    python docs/art/restos/planos/propuesta.py <folder with plano.jpg, plano.json and the views>
plano.json: where each cell falls on plano.jpg, "x,y": [px, py]. Writes docs/art/restos/propuesta/*.html, to be photographed."""
import base64, io, json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]; sys.path.insert(0, str(ROOT / 'art/scripts/restos'))
from PIL import Image
from lair_plan import DECOY, PIECES, START, THRONE, cells, far, lair, NEAR

V, OUT = Path(sys.argv[1]), ROOT / 'docs/art/restos/propuesta'; p = lair(); C = cells(p); at = json.loads((V / 'plano.json').read_text())
def uri(im, q=88): b = io.BytesIO(); im.convert('RGB').save(b, 'JPEG', quality=q); return 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
def way(a, b, shut=()):
    """The shortest way as the rules walk it."""
    D = far(p, a, shut); q = [b]
    while q[-1] != a:
        x, y = q[-1]; ok = [n for n in ((x + dx, y + dy) for dx, dy in NEAR) if n in D and D[n] < D[q[-1]] and abs(p.level[n[1]][n[0]] - p.level[y][x]) < 2 and not (n[0] != x and n[1] != y and ((n[0], y) not in C or (x, n[1]) not in C))]; q.append(min(ok, key=lambda n: (D[n], abs(n[0] - x) + abs(n[1] - y))))
    return q[::-1]
def line(cs, col, dash=''): return f'<polyline points="{" ".join("%s,%s" % tuple(at[f"{x},{y}"]) for x, y in cs)}" fill="none" stroke="#0008" stroke-width="13" stroke-linejoin="round" stroke-linecap="round"/><polyline points="{" ".join("%s,%s" % tuple(at[f"{x},{y}"]) for x, y in cs)}" fill="none" stroke="{col}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" {dash and f"stroke-dasharray={dash}"}/>'
lv = lambda who: (min(p.level[y][x] for (x, y), v in C.items() if v == who), max(p.level[y][x] for (x, y), v in C.items() if v == who))
svg = line(way(START, DECOY), '#ffd27a') + line(way(DECOY, (12, 15)) + way((12, 15), (17, 3))[1:], '#ffd27a') + line(way(DECOY, THRONE, ('cornisa',)), '#ffd27a') + line(way((40, 15), (45, 8)), '#ffd27a') + line(way((36, 28), (30, 43)), '#ffd27a') + line(way((33, 39), (47, 42)), '#ffd27a') + line(way(DECOY, (32, 38), ('puerta',)), '#58f0d2', '"4 15"')
spot = dict(entrada=(12, 44), puente=(10, 36), emboscada=(6, 22), cruce=(6, 15), ladera=(12, 7), escondite=(21, 20), sala=(38, 19), cueva=(48, 4), abismo=(27, 44))
for who, c in spot.items():
    x, y = at['%d,%d' % c]; n, name, _ = PIECES[who]; a, b = lv(who); w = max(len(name) * 11.4 + (62 if n else 14), 178 if n else 128); svg += f'<g transform="translate({x},{y})"><rect x="{-w / 2}" y="-25" width="{w}" height="50" rx="7" fill="#0b1018e6" stroke="#d9b978" stroke-width="1.5"/>' + (f'<text x="{-w / 2 + 11}" y="8" class="n">{n}</text>' if n else '') + f'<text x="{-w / 2 + (60 if n else 12)}" y="-3" class="t">{name}</text><text x="{-w / 2 + (60 if n else 12)}" y="17" class="h">altura {a if a == b else f"{a}–{b}"}</text></g>'
for c, k, col in (((32, 23), 'A', '#d2303a'), ((41, 13), 'B', '#e0b040'), ((34, 31), 'C', '#e0b040'), ((18, 29), 'D', '#35c9ad')): x, y = at['%d,%d' % c]; svg += f'<circle cx="{x}" cy="{y}" r="19" fill="{col}" stroke="#0b1018" stroke-width="3"/><text x="{x}" y="{y + 8}" class="k">{k}</text>'
im = Image.open(V / 'plano.jpg'); W, H = im.size
order = ['ladera', 'cruce', 'emboscada', 'puente', 'escondite', 'boca', 'sala', 'cueva', 'abismo']; bw, bars = 128, ''
for i, who in enumerate(order): a, b = lv(who); y0, y1 = 190 - b * 8.4, 190 - a * 8.4 + 7; bars += f'<rect x="{i * bw + 6}" y="{y0}" width="{bw - 12}" height="{y1 - y0}" rx="3" fill="{"#7f9a5a" if PIECES[who][2] else "#c9b890"}"/><text x="{i * bw + bw / 2}" y="{y0 - 7}" class="bh">{a if a == b else f"{a}–{b}"}</text><text x="{i * bw + bw / 2}" y="222" class="bt">{ {"emboscada": "Emboscada", "ladera": "Ladera", "boca": "Escalera"}.get(who, PIECES[who][1])}</text>'
css = 'body{margin:0;background:#0b1018;color:#e9e2d2;font:19px/1.45 Georgia,serif}h1{font-size:38px;margin:0;font-weight:400;color:#f0d9a6}.t{font:600 18px Segoe UI;fill:#f3ead6}.h{font:15px Segoe UI;fill:#b9c3cf}.n{font:700 23px Segoe UI;fill:#ffd27a}.k{font:700 22px Segoe UI;fill:#fff;text-anchor:middle}.bh{font:600 16px Segoe UI;fill:#f3ead6;text-anchor:middle}.bt{font:15px Segoe UI;fill:#b9c3cf;text-anchor:middle}b{color:#ffd27a}i.s{display:inline-block;width:30px;height:30px;border-radius:50%;text-align:center;font:700 18px/30px Segoe UI;color:#fff;margin-right:9px}'
key = lambda c, k, t: f'<div style="margin:9px 0"><i class="s" style="background:{c}">{k}</i>{t}</div>'
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'plano.html').write_text(f'''<meta charset="utf8"><style>{css}</style><div id="s" style="width:{W}px"><div style="padding:26px 34px 16px"><h1>De entre los restos · plano propuesto</h1>Vista desde arriba del propio juego. Los números son las piezas de tu libro.</div>
<div style="position:relative"><img src="{uri(im)}" style="display:block"><svg style="position:absolute;inset:0" width="{W}" height="{H}">{svg}</svg></div>
<div style="display:grid;grid-template-columns:430px 1fr;gap:26px;padding:22px 34px 26px"><div>{key('#d2303a', 'A', 'Puerta roja, cerrada con llave')}{key('#e0b040', 'B', 'Puerta de la Cueva')}{key('#e0b040', 'C', 'Puerta del Abismo')}{key('#35c9ad', 'D', 'Cornisa del río (<b>no está en el libro</b>)')}<div style="margin-top:12px"><span style="color:#ffd27a">━━</span> caminos del libro &nbsp; <span style="color:#58f0d2">┅┅</span> camino añadido</div></div>
<div><div style="color:#f0d9a6;font-size:22px">Alturas de cada zona, de la cima al fondo</div><svg width="{bw * 9}" height="232">{bars}</svg></div></div></div>''', encoding='utf8')
view = lambda n, box, w, h: uri(Image.open(V / f'{n}.jpg').crop(box).resize((w, h), Image.LANCZOS))
pal = [('#cdb691', 'Caliza de los Farrow', 'Toda la obra: puente, escaleras, capilla, estatuas'), ('#3d4a72', 'Pizarra azul', 'El dibujo de los suelos de la capilla y lo que cayó de ella'), ('#4c5058', 'Roca del barranco', 'Lo que no se pisa, y el suelo de la cueva'), ('#4d5a32', 'Hierba y musgo', 'El exterior; dentro, solo donde entró la humedad'), ('#23a38c', 'Agua', 'Río, cascada y poza'), ('#ff9a4a', 'Fuego', 'Donde hay alguien o algo que hacer'), ('#c4202a', 'Carmesí Farrow', 'Alfombra, vidrieras, estandartes y el árbol')]
crops = [('general', (560, 190, 1160, 640)), ('sala', (520, 330, 1120, 780)), ('abismo', (380, 60, 980, 510)), ('claro', (560, 160, 1160, 610))]
(OUT / 'paleta.html').write_text(f'''<meta charset="utf8"><style>{css}</style><div id="s" style="width:1500px"><div style="padding:26px 34px 16px"><h1>Una sola paleta para todo el mapa</h1>Siete materiales y colores, cada uno con un único oficio.</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px;padding:0 34px">{''.join(f'<img src="{view(n, b, 352, 264)}" style="width:100%;border-radius:5px">' for n, b in crops)}</div>
<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:12px;padding:20px 34px 30px">{''.join(f'<div><div style="height:96px;background:{c};border-radius:5px"></div><div style="color:#f0d9a6;margin-top:9px;font-size:18px">{t}</div><div style="font:15px/1.4 Segoe UI;color:#b9c3cf">{d}</div></div>' for c, t, d in pal)}</div></div>''', encoding='utf8')
print('ok')
