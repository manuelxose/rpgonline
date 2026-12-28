"""Saradyn in flames: the plan. The book's rooms in a ring round the cloister that fell in, and the Depths at the bottom of the hole.
    python art/scripts/saradyn/saradyn_plan.py
Checks the layout, then writes packages/game-core/src/content/saradyn-plans.ts and docs/art/saradyn/planta.png.

One level is half a cell. Every room of the book is a PIECE: it is what comes down when Alric leaves it."""
import heapq
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent; ROOT = HERE.parents[2]
sys.path.insert(0, str(HERE.parent / 'crisol'))
from plan import LV, NEAR, Plan

LV.update({n: chr(55 + n) for n in range(10, 36)})
W, H = 42, 43
# id: (number in the book, name, ground letter)
PIECES = {
    'entrada': ('', 'Entrada', 'n'), 'escalera': ('19B', 'La escalera de los novicios', 'n'), 'camara': ('10B', 'Cámara funeraria', 'e'), 'cruce': ('16B', 'El cruce de la hoguera', 'c'),
    'cueva': ('9B', 'La cueva de los huesos', 'h'), 'pasadizo': ('20B', 'El pasadizo de hiedra', 'x'), 'aranas': ('15B', 'Cubil de arañas', 't'), 'aljibe': ('21B', 'La sala del aljibe', 'l'),
    'galeria': ('25B', 'La galería de los santos', 'u'), 'codo': ('17B', 'El codo azul', 'l'), 'incendio': ('5B', 'La sala en llamas', 'x'), 'profundidades': ('1B', 'Profundidades', 'e'), 'salida': ('', 'Salida', 'n'),
}
SAFE = ('profundidades', 'salida')  # never come down
# what touches what in the book: nothing else may
BOOK = [('entrada', 'escalera'), ('escalera', 'camara'), ('camara', 'cruce'), ('cruce', 'cueva'), ('cruce', 'aranas'), ('cruce', 'aljibe'), ('cueva', 'pasadizo'), ('pasadizo', 'incendio'), ('aranas', 'incendio'),
        ('aljibe', 'galeria'), ('galeria', 'codo'), ('codo', 'incendio'), ('profundidades', 'salida')]
YELLOW = {'camara': (15, 8), 'cueva': (10, 14), 'aranas': (15, 19), 'incendio': (18, 34), 'codo': (26, 39)}
RED = [(27, 19), (28, 19)]
PRIESTS = [(12, 4), (3, 14), (14, 18), (35, 12), (37, 24), (20, 24), (7, 38), (14, 40)]
SEARCH = [((18, 7), 2), ((4, 8), 2), ((39, 33), 3), ((21, 41), 4), ((23, 20), 0), ((32, 20), 0), ((32, 31), 0)]
RETURN = [(27, 25), (28, 25), (27, 26), (28, 26)]
FOES = [('Lady Eliza Farrow', (27, 30))]
START = [(35, 4), (36, 4), (35, 5), (36, 5)]


def monastery():
    p = Plan(W, H, 'n'); p.piece = [[''] * W for _ in range(H)]
    def put(who, x0, y0, x1, y1, lv, ch='.', where=lambda x, y: True):
        p.fill(x0, y0, x1, y1, ch, lv, PIECES[who][2], where)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if where(x, y): p.piece[y][x] = who
    # down from the gatehouse, along the north side
    put('entrada', 34, 3, 37, 6, 16)
    put('escalera', 28, 2, 32, 6, 16), put('escalera', 33, 3, 33, 5, 16), put('escalera', 21, 2, 22, 6, 11)
    for i in range(5): put('escalera', 23 + i, 2, 23 + i, 6, 11 + i, 's')
    put('camara', 11, 2, 19, 7, 11), put('escalera', 20, 3, 20, 5, 11), put('camara', 15, 8, 15, 8, 11, 'D')
    # the crossroads and its pit of fire
    put('cruce', 14, 9, 16, 9, 11), put('cruce', 14, 10, 16, 10, 10, 's')
    put('cruce', 12, 11, 18, 17, 10, where=lambda x, y: abs(x - 15) + abs(y - 14) < 6), put('cruce', 14, 13, 16, 15, 9, 'b')
    put('cruce', 14, 18, 16, 18, 10), put('cruce', 19, 13, 20, 15, 10), put('cruce', 11, 13, 11, 15, 10)
    # west: the cave the monks built over, and the long way round
    put('cueva', 10, 14, 10, 14, 10, 'D')
    put('cueva', 2, 10, 9, 17, 10, where=lambda x, y: (x, y) not in {(2, 10), (3, 10), (2, 11), (9, 10), (8, 10), (9, 11), (2, 17), (9, 17), (8, 17), (9, 16)}), put('cueva', 4, 8, 6, 9, 10), put('cueva', 3, 18, 5, 18, 10)
    put('pasadizo', 2, 19, 7, 21, 10), put('pasadizo', 2, 22, 4, 27, 10), put('pasadizo', 2, 28, 4, 28, 9, 's'), put('pasadizo', 2, 29, 4, 29, 8, 's'), put('pasadizo', 2, 30, 4, 37, 8), put('pasadizo', 2, 38, 8, 40, 8), put('pasadizo', 9, 38, 12, 40, 8)
    # south: the spiders
    put('aranas', 15, 19, 15, 19, 10, 'D'), put('aranas', 14, 20, 16, 23, 10), put('aranas', 14, 24, 20, 28, 10), put('aranas', 17, 29, 19, 29, 10), put('aranas', 17, 30, 19, 30, 9, 's'), put('aranas', 17, 31, 19, 31, 8, 's'), put('aranas', 17, 32, 19, 33, 8)
    # east: the cistern, the saints, the corner
    put('aljibe', 21, 12, 35, 16, 10), put('aljibe', 22, 12, 25, 16, 9, '~'), put('aljibe', 36, 13, 36, 15, 10)
    put('galeria', 37, 12, 39, 25, 10)
    put('codo', 37, 26, 39, 27, 10), put('codo', 37, 28, 39, 28, 9, 's'), put('codo', 37, 29, 39, 29, 8, 's'), put('codo', 37, 30, 39, 40, 8), put('codo', 27, 38, 36, 40, 8), put('codo', 26, 39, 26, 39, 8, 'D')
    # the hall on fire
    put('incendio', 13, 35, 25, 41, 8), put('incendio', 18, 34, 18, 34, 8, 'D')
    # the Depths: the crypt under the cloister, its dais to the south, the way out to the north
    put('profundidades', 23, 20, 32, 31, 0), put('profundidades', 21, 25, 22, 27, 0), put('profundidades', 33, 25, 34, 27, 0)
    put('profundidades', 24, 29, 31, 31, 1, where=lambda x, y: (x, y) not in {(24, 29), (31, 29)})
    for c in RED: put('salida', *c, *c, 0, 'G')
    put('salida', 27, 17, 28, 18, 0)
    # what stands on the floors
    p.at('b', (13, 5), (16, 3), (17, 5), (4, 12), (6, 11), (29, 16), (31, 12), (39, 14), (39, 17), (39, 20), (39, 23), (14, 28), (20, 26), (16, 38), (20, 36), (23, 39), (24, 37), (27, 31), (28, 31))
    p.at('P', (24, 22), (31, 22), (24, 27), (31, 27), (30, 14), (33, 14))
    return close(p)


def close(p):
    """Walls behind the rooms; nothing on the side of the hole, where the cloister's arcade stands open."""
    floor = {(x, y) for y in range(H) for x in range(W) if p.piece[y][x]}
    hole = {(x, y) for y in range(H) for x in range(W) if 20 < x < 37 and 16 < y < 38 or 4 < x < 14 and 18 < y < 38 or 13 < x < 26 and 28 < y < 35 or 16 < x < 21 and 18 < y < 24 or 20 < x < 34 and 6 < y < 11 or 8 < x < 12 and y > 40}
    hole -= {(17, 34), (19, 34)}  # the jambs of the spiders' door
    p.hole = hole - floor
    for y in range(H):
        for x in range(W):
            if (x, y) in floor: assert 0 < x < W - 1 and 0 < y < H - 1, (x, y); continue
            near = [(x + dx, y + dy) for dx, dy in NEAR if (x + dx, y + dy) in floor]; deep = [c for c in near if p.piece[c[1]][c[0]] in SAFE]
            if deep: p.rows[y][x], p.level[y][x] = '#', 0
            elif near and (x, y) not in hole: p.rows[y][x], p.level[y][x] = '#', max(p.level[b][a] for a, b in near)
            else: p.level[y][x] = 0
    return p


def cells(p): return {(x, y): p.piece[y][x] for y in range(H) for x in range(W) if p.piece[y][x]}


def far(p, start, shut=(), water=2):
    """Steps to every cell from one, doors open."""
    C = cells(p); D, q = {start: 0}, [(0, start)]
    while q:
        d, (x, y) = heapq.heappop(q)
        if d > D[x, y]: continue
        for dx, dy in NEAR:
            n = (x + dx, y + dy)
            if n not in C or p.rows[n[1]][n[0]] in 'bP' or C[n] in shut or abs(p.level[n[1]][n[0]] - p.level[y][x]) > 1: continue
            if dx and dy and ((x + dx, y) not in C or (x, y + dy) not in C): continue  # not through a corner
            k = d + (water if p.rows[n[1]][n[0]] == '~' else 1)
            if k < D.get(n, 1e9): D[n] = k; heapq.heappush(q, (k, n))
    return D


def check(p):
    C = cells(p); touch = {tuple(sorted((C[x, y], C[x + dx, y + dy]))) for x, y in C for dx, dy in NEAR if C.get((x + dx, y + dy), C[x, y]) != C[x, y] and abs(p.level[y][x] - p.level[y + dy][x + dx]) < 3}
    want = {tuple(sorted(b)) for b in BOOK}; assert touch == want, ('de más', touch - want, 'faltan', want - touch)
    up, down = far(p, START[0]), far(p, (27, 24)); lost = [c for c in C if p.rows[c[1]][c[0]] not in 'bP' and c not in up and c not in down]; assert not lost, ('aisladas', lost)
    assert not set(up) & set(down), 'se baja a las Profundidades andando'
    for who, (x, y) in [('sacerdote', c) for c in PRIESTS] + [('búsqueda', c) for c, _ in SEARCH] + [('vuelta', c) for c in RETURN] + [('héroe', c) for c in START] + [(n, c) for n, c in FOES]: assert (x, y) in C and p.rows[y][x] in '.s', (who, x, y)
    for y in range(H):
        for x in range(W):
            if p.rows[y][x] == 's': assert any(C.get((x + dx, y + dy)) and p.level[y + dy][x + dx] == p.level[y][x] + 1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))), ('escalón', x, y)
    free = sum(p.rows[y][x] not in 'bP' for x, y in C); print(f'{len(C)} casillas, {free} pisables')
    for who, (n, name, _) in PIECES.items(): print(f'  {n:4}{name:30}{sum(v == who for v in C.values()):4} casillas')
    door = far(p, YELLOW['cruce'] if 'cruce' in YELLOW else (15, 11)); goal = (19, 36)
    ways = {'cubil de arañas': ('cueva', 'pasadizo', 'aljibe', 'galeria', 'codo'), 'cueva y pasadizo': ('aranas', 'aljibe', 'galeria', 'codo'), 'aljibe y galería': ('aranas', 'cueva', 'pasadizo')}
    print('pasos: entrada → cruce', up[15, 11]); [print(f'  cruce → sala en llamas por {k}: {far(p, (15, 11), v)[goal]}') for k, v in ways.items()]
    print('  por las piezas hasta la última ficha:', {n: up[c] for n, c in zip('camara cueva cruce aljibe galeria aranas pasadizo incendio'.split(), PRIESTS)}); print('  aparición → dosel', far(p, RETURN[0])[27, 28], '· aparición → puerta roja', far(p, RETURN[0])[27, 20]); return up


def rects(p):
    """Each piece as rectangles, for the engine's areas: the first bears its name."""
    left = cells(p); out = []
    for who in PIECES:
        mine = {c for c, v in left.items() if v == who}; n = 0
        while mine:
            best = None
            for x0, y0 in sorted(mine, key=lambda c: (c[1], c[0])):
                x1 = x0
                while (x1 + 1, y0) in mine: x1 += 1
                y1 = y0
                while all((x, y1 + 1) in mine for x in range(x0, x1 + 1)): y1 += 1
                if best is None or (x1 - x0 + 1) * (y1 - y0 + 1) > best[0]: best = ((x1 - x0 + 1) * (y1 - y0 + 1), x0, y0, x1, y1)
            _, x0, y0, x1, y1 = best; n += 1; out.append((who if n == 1 else f'{who}_{n}', PIECES[who][1], x0, y0, x1, y1)); mine -= {(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)}
    return out


def write(p):
    q = lambda s: "'" + s.replace("'", "\\'") + "'"
    s = '// Drawn by art/scripts/saradyn/saradyn_plan.py: change it there.\nimport type { MapDef } from \'../map\';\n\n' + p.lines('MONASTERY') + 'export const MONASTERY_AREAS: MapDef[\'areas\'] = [\n' + ''.join(f'  {{ id: {q(i)}, name: {q(n)}, rect: {{ x0: {a}, y0: {b}, x1: {c}, y1: {d} }}{"" if i in PIECES else f", of: {q(i.rsplit(chr(95), 1)[0])}"} }},\n' for i, n, a, b, c, d in rects(p)) + '];\n'
    (ROOT / 'packages/game-core/src/content/saradyn-plans.ts').write_text(s, encoding='utf8', newline='\n')


def picture(p, path):
    """The plan as one reads it: rooms and their numbers, heights, doors, tokens, and what may come down."""
    from PIL import Image, ImageDraw, ImageFont
    S, L, T = 36, 40, 150; im = Image.new('RGB', (W * S + 2 * L, H * S + T + 250), '#efe6d2'); d = ImageDraw.Draw(im); F = lambda n, b='': ImageFont.truetype(f'C:/Windows/Fonts/georgia{b}.ttf', n); C = cells(p); at = lambda x, y: (L + x * S, T + y * S)
    hue = dict(entrada='#c9b48a', escalera='#c4ac7c', camara='#a9b3c4', cruce='#e0b070', cueva='#a08c70', pasadizo='#a3b57c', aranas='#c3bfae', aljibe='#7fbfa6', galeria='#c7b29a', codo='#9fbcd0', incendio='#e58a4c', profundidades='#d9bf62', salida='#f4efdc')
    for x, y in p.hole: d.rectangle((*at(x, y), *at(x + 1, y + 1)), fill='#2b2320')
    for y in range(H):
        for x in range(W):
            if p.rows[y][x] == '#': d.rectangle((*at(x, y), *at(x + 1, y + 1)), fill='#6d5b48')
    for (x, y), who in C.items():
        c, ch = p.rows[y][x], hue[who]; a, b = at(x, y); d.rectangle((a, b, a + S, b + S), fill=ch, outline='#00000030')
        if c == '~': d.rectangle((a, b, a + S, b + S), fill='#2f8f74')
        if c in 'bP': d.ellipse((a + 7, b + 7, a + S - 7, b + S - 7), fill='#7a4a24' if who != 'cruce' else '#d8431a')
        if c == 's': [d.line((a + k * S / 4, b, a + k * S / 4, b + S) if who == 'escalera' else (a, b + k * S / 4, a + S, b + k * S / 4), fill='#5b4a34', width=2) for k in range(1, 4)]
        d.rectangle((a, b, a + S, b + S), outline='#8a785c'); d.text((a + 3, b + 1), str(p.level[y][x]), font=F(11), fill='#4a3d2c')
    for (x, y), who in C.items():  # where one piece ends and the next begins
        for dx, dy, l in ((1, 0, (1, 0, 1, 1)), (0, 1, (0, 1, 1, 1))):
            o = C.get((x + dx, y + dy))
            if o and o != who and abs(p.level[y][x] - p.level[y + dy][x + dx]) < 3: a, b = at(x + l[0], y + l[1]); c, e = at(x + l[2], y + l[3]); d.line((a, b, c, e), fill='#ffffff', width=6)
    for x, y in YELLOW.values(): a, b = at(x, y); d.rectangle((a + 4, b + 4, a + S - 4, b + S - 4), fill='#f2cf1d', outline='#5b4a10', width=2)
    for x, y in RED: a, b = at(x, y); d.rectangle((a + 2, b + 4, a + S - 2, b + S - 4), fill='#c8201c', outline='#5b0f0c', width=2)
    for x, y in RETURN: a, b = at(x, y); d.line((a + 6, b + 6, a + S - 6, b + S - 6), fill='#c8201c', width=6); d.line((a + S - 6, b + 6, a + 6, b + S - 6), fill='#c8201c', width=6)
    def disc(x, y, t, fill, ink='#fff'): a, b = at(x + .5, y + .5); d.ellipse((a - 15, b - 15, a + 15, b + 15), fill=fill, outline='#fff', width=2); d.text((a, b), t, font=F(18, 'b'), fill=ink, anchor='mm')
    for c in PRIESTS: disc(*c, '?', '#2d5f9a')
    for c, n in SEARCH: disc(*c, str(n) if n else '★', '#3f7a2f') if n else disc(*c, '*', '#3f7a2f')
    for c in START: disc(*c, 'H', '#5b4a34')
    disc(*FOES[0][1], 'E', '#8e1a2c'); disc(37, 3, 'A', '#8e1a2c')
    names = dict(entrada=(36, 7.35), escalera=(27, 1.3), camara=(15, 1.3), cruce=(18.2, 10.3), cueva=(6, 7.3), pasadizo=(8.4, 30), aranas=(17, 28.62), aljibe=(29, 11.3), galeria=(38, 11.5), codo=(33, 41.5), incendio=(19, 42.5), profundidades=(28, 33.3), salida=(31.3, 17.8))
    for who, (x, y) in names.items():
        n, name, _ = PIECES[who]; t = f'{n} {name}'.strip(); a, b = at(x, y); f = F(19, 'b'); q = d.textbbox((a, b), t, font=f, anchor='mm'); d.rectangle((q[0] - 6, q[1] - 4, q[2] + 6, q[3] + 4), fill='#fbf6e8', outline='#5b4a34'); d.text((a, b), t, font=f, fill='#2b2320', anchor='mm')
    for x in range(W): d.text((at(x, 0)[0] + S / 2, T - 10), str(x), font=F(12), fill='#6d5b48', anchor='mm')
    for y in range(H): d.text((L - 14, at(0, y)[1] + S / 2), str(y), font=F(12), fill='#6d5b48', anchor='mm')
    d.text((L, 26), 'Saradyn en llamas', font=F(52, 'b'), fill='#2b2320'); d.text((L, 92), f'El claustro hundido · {len(C)} casillas · el número de cada casilla es su altura (2 = una casilla de alto) · norte arriba', font=F(21), fill='#4a3d2c')
    y0 = H * S + T + 24
    for i, (fill, t, ink) in enumerate((('#f2cf1d', 'Puerta amarilla: se abre como cualquiera', '#000'), ('#c8201c', 'Puerta roja: pide la llave y a Eliza vencida', '#fff'), ('#2d5f9a', '?  Sacerdote: 4 rojas y 4 azules, mezcladas', '#fff'), ('#3f7a2f', 'Búsqueda: con 2, 3 o 4 héroes · * siempre. Una es la llave', '#fff'), ('#8e1a2c', 'E  Eliza · A  por aquí entra Alric en el 2.º turno', '#fff'), ('#2b2320', 'El agujero: se cae a las casillas X', '#fff'), ('#ffffff', 'Línea blanca: por ahí se parte el suelo; cada sala cae entera', '#000'), ('#e0b070', 'Zombis en la 10B · arañas en la 15B · dos grupos libres abajo', '#000'))):
        a, b = L + (i % 2) * 780, y0 + (i // 2) * 48; d.rectangle((a, b, a + 34, b + 34), fill=fill, outline='#5b4a34'); d.text((a + 48, b + 17), t, font=F(21), fill='#2b2320', anchor='lm')
    path.parent.mkdir(parents=True, exist_ok=True); im.save(path)


if __name__ == '__main__':
    p = monastery(); p.show(); check(p); write(p); picture(p, ROOT / 'docs/art/saradyn/planta.png')
