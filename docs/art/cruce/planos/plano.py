"""Planos de El cruce de Caladen, ~700 casillas cada uno. Escribe cruce-1.json y cruce-2.json a su lado y comprueba el trazado.
Uso: python docs/art/cruce/planos/plano.py"""
import heapq, json, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
N8 = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]

def level_char(n): return chr(55 + n) if n > 9 else str(n) if n >= 0 else chr(96 - n)

class Plan:
    def __init__(s, w, h, fill):
        s.w, s.h = w, h
        s.zone, s.aim, s.ch, s.g = {}, {}, {}, {}   # solo casillas pisables
        s.fill, s.solid, s.top = fill, {}, {}       # relleno: carácter y altura propia
    def put(s, z, cells, aim, g, ch='.'):
        for c in cells:
            assert 0 < c[0] < s.w - 1 and 0 < c[1] < s.h - 1, (z, c)
            s.zone[c], s.aim[c], s.g[c], s.ch[c] = z, aim(*c) if callable(aim) else aim, g, ch
            s.solid.pop(c, None)
    def block(s, cells, ch, top=None):
        for c in cells:
            for d in (s.zone, s.aim, s.g, s.ch): d.pop(c, None)
            s.solid[c] = ch
            if top is not None: s.top[c] = top
    def settle(s):
        """La altura baja lo justo para que ningún paso entre vecinas suba más de un nivel."""
        q = [(a, c) for c, a in s.aim.items()]; heapq.heapify(q); s.lv = {}
        while q:
            a, c = heapq.heappop(q)
            if c in s.lv: continue
            s.lv[c] = a
            for dx, dy in N8:
                n = (c[0] + dx, c[1] + dy)
                if n in s.aim and n not in s.lv: heapq.heappush(q, (min(s.aim[n], a + 1), n))
        s.lv = {c: min(l, s.aim[c]) for c, l in s.lv.items()}
    def dist(s, start, shut=()):
        D, q = {start: 0}, [(0, start)]
        while q:
            d, c = heapq.heappop(q)
            if d > D[c]: continue
            for dx, dy in N8:
                n = (c[0] + dx, c[1] + dy)
                if n not in s.zone or n in shut or abs(s.lv[n] - s.lv[c]) > 1: continue
                k = d + (2 if s.ch[n] == '~' else 1)
                if k < D.get(n, 1e9): D[n] = k; heapq.heappush(q, (k, n))
        return D
    def touching(s):
        out = set()
        for (x, y), z in s.zone.items():
            for dx, dy in N8:
                o = s.zone.get((x + dx, y + dy))
                if o and o != z: out.add(tuple(sorted((z, o))))
        return out

def box(x0, y0, x1, y1): return [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
def worn(x0, y0, x1, y1, seed, r=2.2, rough=.8):
    """Rectángulo de esquinas gastadas y borde irregular: nada de lo natural es una caja."""
    cx, cy, a, b = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + .5, (y1 - y0) / 2 + .5
    out = []
    for x, y in box(x0, y0, x1, y1):
        qx, qy = abs(x - cx) - (a - r), abs(y - cy) - (b - r)
        d = math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r
        t = math.atan2(y - cy, x - cx)
        if d + rough * .5 * (math.sin(3 * t + seed) + math.sin(7 * t + seed * 2.1)) < -.25: out.append((x, y))
    return out

def village():
    p = Plan(45, 36, '&')
    # el prado y el río
    shore = lambda x: 24 + round(.9 * math.sin(x * .42))
    p.put('rio', [c for c in worn(8, 18, 28, 27, 1.3, 2, .5) if c[1] < 25], lambda x, y: 3 if y < 20 else 2 if y < 22 else 1 if y < 24 else 0, 'a')
    p.put('rio', [(x, y) for x in range(10, 27) for y in range(23, 27) if y < shore(x)], lambda x, y: 0 if y >= shore(x) - 1 else 1, 'a')
    p.put('rio', [(x, y) for x in range(10, 27) for y in (shore(x), shore(x) + 1)], -1, 'a', '~')
    p.block([(x, y) for x in range(9, 28) for y in range(24, 36) if (x, y) not in p.zone and y > shore(min(26, max(10, x)))], 'w', -1)
    # la entrada y el camino de carros, con su recodo
    p.put('entrada', worn(2, 28, 7, 32, .4, 1.5, .3), 2, 'd')
    bend = lambda y: 4 + round(1.2 * math.sin((y - 13) * .4))
    p.put('camino', [(x, y) for y in range(15, 28) for x in range(bend(y) - 1, bend(y) + 3)], lambda x, y: 4 if y < 16 else 3 if y < 18 else 1, 'm')
    p.put('camino', box(5, 20, 9, 22), 1, 'm'); p.put('rio', box(10, 20, 11, 22), 1, 'a')
    p.put('verde', box(4, 12, 7, 14), lambda x, y: 18 - y, 'g', 's')
    # la cabaña, con el muro norte caído sobre el porche
    p.put('cabana', box(4, 5, 13, 10), 6, 'd')
    p.block([(x, y) for x in range(3, 15) for y in range(4, 12) if x in (3, 14) or y == 11], '#', 6)
    p.block([(3, 4), (4, 4), (5, 4), (12, 4), (13, 4), (14, 4)], '#', 6)
    p.put('cabana', box(6, 3, 11, 4), 5, 'g'); p.put('remate_cabana', box(7, 1, 10, 2), 5, 'f')
    p.put('puerta_cabana', [(5, 11), (6, 11)], 6, 's', 'D')
    # la peña: cuello, primera grada, vuelta y corona
    p.put('promontorio', box(17, 15, 20, 17), lambda x, y: 20 - y, 'r')
    p.put('promontorio', worn(16, 11, 28, 15, 2.2, 1.6, .4), lambda x, y: 5 + (x - 16) // 3 + (y < 13), 'r')
    p.put('promontorio', worn(17, 8, 28, 12, .9, 1.6, .4), lambda x, y: 8 + (x > 22) + (y < 10), 'r')
    p.put('roja', worn(20, 4, 27, 8, 3.1, 1.3, .3), 12, 'r')
    p.block([(x, y) for x in range(16, 30) for y in range(2, 9) if (x, y) not in p.zone], 'o', 9)
    # el cruce, el huerto y la casa, con el tiro de la chimenea en medio
    p.put('carreta', worn(29, 18, 38, 25, 2.6, 2, .5), lambda x, y: 2 if y < 20 else 1 if y < 23 else 2, 'd')
    p.put('rio', box(26, 20, 28, 22), 1, 'a')
    p.put('huerto', worn(31, 13, 40, 16, 1.1, 1.2, .3), lambda x, y: 6 if y < 14 else 5 if y < 15 else 4, 'g')
    p.put('huerto', box(32, 16, 35, 17), lambda x, y: 4 if y < 17 else 3, 'g')
    p.put('casa', box(31, 4, 42, 11), 6, 'd')
    p.block([(x, y) for x in range(30, 44) for y in range(3, 13) if x in (30, 43) or y in (3, 12)], '#', 6)
    p.put('puerta_casa', [(33, 12), (34, 12)], 6, 's', 'D')
    p.put('casa', [(38, 3), (39, 3)], 6, 's'); p.put('remate_casa', box(37, 1, 40, 2), 5, 'f')
    p.block([(36, 7), (37, 7)], '#', 6)
    for c in ([(31, 11), (31, 10)], [(34, 4), (35, 4), (36, 4)], [(37, 11), (38, 11)], [(40, 11), (41, 11), (42, 11)], [(42, 4), (42, 5)]): p.block(c, ',', 6)
    # el campamento
    p.put('campamento', worn(29, 27, 40, 34, .7, 2, .4), lambda x, y: 3 if y < 28 else 4 if y < 31 else 5, 'd')
    p.put('carreta', box(32, 24, 35, 25), 2, 'd'); p.put('campamento', box(32, 26, 35, 28), 3, 'd')
    p.put('remate_campamento', worn(25, 29, 28, 32, 1.7, 1, .2), 5, 'f')
    p.block([(13, 20), (22, 19), (24, 23)], 'Y'); p.block([(17, 21), (31, 21)], 'o'); p.block([(30, 31), (38, 32)], 'b')
    p.settle()
    links = [('entrada', 'camino'), ('camino', 'verde'), ('verde', 'puerta_cabana'), ('puerta_cabana', 'cabana'), ('cabana', 'remate_cabana'), ('camino', 'rio'), ('rio', 'promontorio'), ('promontorio', 'roja'), ('rio', 'carreta'), ('carreta', 'huerto'), ('huerto', 'puerta_casa'), ('puerta_casa', 'casa'), ('casa', 'remate_casa'), ('carreta', 'campamento'), ('campamento', 'remate_campamento')]
    return p, links

def bridge():
    p = Plan(44, 32, 'o'); T = 12
    p.put('ciudad', box(2, 5, 4, 8), lambda x, y: T + 5 - x, 'q')
    p.put('puente', box(5, 4, 17, 9), T, 's')
    p.block([(17, 4), (17, 9), (5, 4), (5, 9)], '#', T)
    p.put('barbacana_dentro', box(18, 5, 20, 8), T, 'c'); p.put('barbacana_puerta', box(21, 6, 21, 7), T, 'c', 'G'); p.put('barbacana_fuera', box(22, 5, 24, 8), T, 'c')
    p.block([(x, y) for x in range(18, 25) for y in (2, 3, 4, 9, 10)] + [(21, 5), (21, 8)], '#', T)
    p.put('batalla', worn(25, 2, 36, 14, 1.9, 2.2, .5), lambda x, y: T + (y < 4) if y < 9 else T - (y - 7) // 2, 'm')
    p.put('batalla', box(25, 5, 26, 8), T, 'm')
    p.put('sendero', [(x, y) for y in range(4, 17) for x in range(38 + round(.7 * math.sin(y * .5)), 42)], lambda x, y: T + 2 if y < 6 else T if y < 10 else T - (y - 9), 'm')
    p.put('batalla', box(36, 6, 37, 9), T, 'm'); p.put('remate_sendero', box(39, 2, 41, 3), T + 3, 'f')
    p.block([(37, y) for y in (3, 4, 5, 10, 11, 12, 13, 14)], 'o', T)
    p.put('campamento', worn(33, 18, 42, 26, 2.4, 2, .5), lambda x, y: 6 if y < 21 else 5 if y < 24 else 4, 'd')
    p.put('campamento', box(38, 17, 41, 19), 6, 'd'); p.put('remate_campamento', box(30, 22, 32, 25), 6, 'f')
    p.put('bajada', box(27, 14, 30, 15), lambda x, y: 9 - (y - 14), 'v')
    p.put('canchal', [(x, y) for x in range(18, 32) for y in range(16, 21) if not (y == 16 and x < 26 and math.sin(x * 1.1) > .3) and not (y == 20 and math.sin(x * .8 + 1) > .5)], lambda x, y: min(7, 2 + (x - 18) // 2), 'v')
    # el fondo del barranco
    p.put('arroyo', worn(6, 11, 17, 26, .8, 2.6, .6), lambda x, y: 2 if x > 16 else 1 if x < 7 or x > 14 else 0, 'a')
    p.put('arroyo', box(16, 16, 17, 19), 2, 'a')
    run = lambda y: 9 + round(1.5 * math.sin((y - 10) * .36) + max(0, y - 19) * .35)
    p.put('arroyo', [(x, y) for y in range(11, 26) for x in range(run(y), run(y) + 3) if (x, y) in p.zone], -1, 'a', '~')
    p.block([(6, y) for y in range(10, 17)], 'o', 3)
    p.put('ribera', worn(3, 12, 5, 21, .3, 1.1, .3), lambda x, y: 2 if x < 5 else 1, 'd'); p.put('ribera', box(4, 17, 5, 20), 1, 'd'); p.put('arroyo', box(6, 17, 7, 20), 1, 'a')
    p.put('salida', box(1, 13, 2, 16), 3, 'd')
    # el río sigue bajo el arco y por debajo de la cámara
    p.block([(x, y) for x in range(7, 15) for y in list(range(0, 4)) + [10] if (x, y) not in p.zone], 'o', 0)
    p.block([(x, y) for x in range(9, 13) for y in list(range(0, 4)) + [10]], 'w', -1)
    p.block([(x, y) for y in range(26, 32) for x in range(run(y), run(y) + 3)], 'w', -1)
    p.block([(28, 4), (33, 11), (30, 9)], 'b'); p.block([(34, 4), (14, 22), (7, 23)], 'o'); p.block([(37, 23)], 'F')
    p.settle()
    for c in [(2, y) for y in range(5, 9)] + [(1, y) for y in range(13, 17)]: p.ch[c] = 'Z'
    links = [('ciudad', 'puente'), ('puente', 'barbacana_dentro'), ('barbacana_dentro', 'barbacana_puerta'), ('barbacana_puerta', 'barbacana_fuera'), ('barbacana_fuera', 'batalla'), ('batalla', 'sendero'), ('batalla', 'bajada'), ('bajada', 'canchal'), ('canchal', 'arroyo'), ('arroyo', 'ribera'), ('ribera', 'salida'), ('sendero', 'remate_sendero'), ('sendero', 'campamento'), ('campamento', 'remate_campamento')]
    return p, links

NAMES = {'entrada': 'Entrada', 'camino': 'Camino de carros', 'verde': 'Los escalones verdes', 'puerta_cabana': 'Puerta de la Cabaña', 'cabana': 'Cabaña', 'remate_cabana': 'Linde norte', 'promontorio': 'Promontorio', 'roja': 'La corona roja', 'rio': 'Río', 'carreta': 'La carreta volcada', 'huerto': 'Huerto', 'puerta_casa': 'Puerta de la Casa', 'casa': 'Casa', 'remate_casa': 'Patio trasero', 'campamento': 'Campamento de guerra', 'remate_campamento': 'Osario',
         'ciudad': 'Entrada de la ciudad', 'puente': 'Puente', 'barbacana_dentro': 'Barbacana, dentro', 'barbacana_puerta': 'La puerta de la barbacana', 'barbacana_fuera': 'Barbacana, fuera', 'batalla': 'Campo de batalla', 'bajada': 'Bajada', 'canchal': 'Canchal', 'arroyo': 'Arroyo', 'ribera': 'Ribera', 'salida': 'Salida', 'sendero': 'Sendero de guerra', 'remate_sendero': 'Fin del sendero'}

def areas(p):
    """El motor pide rectángulos que no se pisen. Cada zona se cubre con los menos posibles; pueden abarcar relleno, nunca casillas de otra."""
    out, taken = [], set()
    for z in sorted(set(p.zone.values()), key=lambda z: (-sum(q == z for q in p.zone.values()), z)):
        left, k = {c for c, q in p.zone.items() if q == z}, 0
        xs, ys = [c[0] for c in left], [c[1] for c in left]
        free = lambda x, y: p.zone.get((x, y), z) == z and (x, y) not in taken
        while left:
            best = (0,)
            for y0 in range(min(ys), max(ys) + 1):
                run = [True] * (p.w + 1)
                for y1 in range(y0, max(ys) + 1):
                    x0 = None
                    for x in range(min(xs), max(xs) + 2):
                        run[x] = run[x] and x <= max(xs) and free(x, y1)
                        if run[x] and x0 is None: x0 = x
                        if not run[x] and x0 is not None:
                            n = sum((a, b) in left for a in range(x0, x) for b in range(y0, y1 + 1))
                            if n > best[0]: best = (n, x0, y0, x - 1, y1)
                            x0 = None
            _, x0, y0, x1, y1 = best; k += 1
            out.append({'id': z if k == 1 else f'{z}_{k}', 'name': NAMES[z], 'rect': {'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1}})
            taken |= set(box(x0, y0, x1, y1)); left -= taken
    return out

def write(k, p, extra):
    rows = [[p.solid.get((x, y), p.fill) for x in range(p.w)] for y in range(p.h)]; lv = [[0] * p.w for _ in range(p.h)]; g = [['a'] * p.w for _ in range(p.h)]
    for y in range(p.h):
        for x in range(p.w):
            c = (x, y)
            if c in p.zone: rows[y][x], lv[y][x], g[y][x] = p.ch[c], p.lv[c], p.g[c]
            elif c in p.top: lv[y][x] = p.top[c]
            else:
                near = sorted(p.zone, key=lambda q: max(abs(q[0] - x), abs(q[1] - y)))[:6]; lv[y][x] = max(0, round(sum(p.lv[q] for q in near) / len(near)))
    d = {'rows': [''.join(r) for r in rows], 'elevation': [''.join(map(level_char, r)) for r in lv], 'ground': [''.join(r) for r in g], 'areas': areas(p), 'loot': {}, 'decor': [], 'reinforcementSpawns': [], **extra}
    json.dump(d, open(os.path.join(HERE, f'cruce-{k}.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # lo que lee el juego: solo el trazado; el resto de la misión está en content/caladen.ts
    with open(os.path.join(HERE, '../../../../packages/game-core/src/content', f'caladen-{k}.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({q: d[q] for q in ('rows', 'elevation', 'ground', 'areas')}, f, ensure_ascii=False, indent=1); f.write('\n')

def search(cells):
    return {'props': [{'id': f'busqueda_{i + 1}', 'look': 'satchel', 'x': x, 'y': y, 'name': 'busqueda', 'holds': 'hallazgo', 'party': n} for i, (x, y, n) in enumerate(cells)],
            'contents': {'hallazgo': {'text': 'hallado', 'do': [{'type': 'give', 'item': 'healing_potion'}]}},
            'texts': {'busqueda': {'es': 'Fardo abandonado', 'en': 'Abandoned bundle'}, 'hallado': {'es': 'Queda algo útil dentro.', 'en': 'Something useful is left inside.'}}}
at = lambda *cs: [{'x': x, 'y': y} for x, y in cs]
def foes(*rows): return [{'defId': d, 'x': x, 'y': y, **({'party': n} if n else {})} for d, x, y, n in rows]
RULES = {'falls': True, 'fallLevels': 3, 'highGroundRange': 1}
def light(**k): return {'preset': 'forest', 'particles': ['dust', 'mist'], 'grading': {'exposure': 1.05}, **k}

if __name__ == '__main__':
    for k, make in ((1, village), (2, bridge)):
        p, links = make(); want = {tuple(sorted(l)) for l in links}; got = p.touching()
        print(f'Encuentro {k}: {len(p.zone)} casillas pisables, {p.w} x {p.h}, alturas {min(p.lv.values()) / 2:+} a {max(p.lv.values()) / 2:+}')
        print('  de más:', got - want, ' faltan:', want - got)
        start = next(iter(p.zone)); D = p.dist(start); print('  aisladas:', [c for c in p.zone if c not in D][:8])
        steep = [(c, n) for c in p.zone for dx, dy in N8 for n in [(c[0] + dx, c[1] + dy)] if n in p.zone and abs(p.lv[c] - p.lv[n]) > 1]; print('  escalones imposibles:', len(steep))
        to = lambda s, z, shut=(): min(v for c, v in p.dist(s, shut).items() if p.zone[c] == z)
        if k == 1:
            wet = min((v, c) for c, v in p.dist((5, 28)).items() if p.ch[c] == '~')
            print('  Entrada →', {'agua': wet[0], **{z: to((5, 28), z) for z in ('cabana', 'casa', 'roja', 'campamento')}}, '| agua →', {z: min(to(c, z) for c in p.zone if p.ch[c] == '~') for z in ('cabana', 'casa')}, '| campamento →', to((34, 29), 'roja'))
            write(1, p, {'id': 'cruce_1', 'name': 'El cruce de Caladen — Encuentro 1', 'intro': 'Borrador de plano. Texto propio pendiente.', 'startArea': 'entrada', 'keyArea': 'cabana', 'bossArea': 'campamento', 'rules': RULES,
                'heroSpawns': at((4, 29), (5, 29), (4, 30), (5, 30)), 'enemies': foes(('goblin_archer', 33, 29, 0), ('goblin_archer', 35, 29, 0), ('goblin_archer', 33, 31, 0), ('goblin_archer', 36, 31, 3), ('goblin_archer', 34, 32, 4), ('hollow_guard', 19, 13, 0), ('hollow_guard', 22, 10, 0), ('hollow_guard', 25, 11, 3)),
                'objectives': [{'id': 'fires', 'text': 'Apagad los fuegos de la Cabaña y de la Casa', 'total': 4}], 'clock': {'rule': 'round', 'limit': 16}, 'mission': {'destroy': 'goblin_archer', 'encounter': search([(8, 1, 4), (17, 13, 2), (39, 14, 3), (11, 23, 2)])},
                'environment': light(timeOfDay=19, sun={'azimuth': 250, 'elevation': 14, 'intensity': 2.2, 'color': '#ffb070'}, ambient={'sky': '#7f8db0', 'ground': '#4a3a30', 'intensity': .8}, sky={'zenith': '#3a4668', 'horizon': '#d98a54'}, fog={'color': '#8a7468', 'density': .012}, surroundings={'terrain': 'valley', 'trees': .6, 'mountains': True, 'ruins': False})})
        else:
            print('  Sendero → salida', to((39, 8), 'salida', {(21, 6), (21, 7)}), '→ ciudad', to((39, 8), 'ciudad'), '→ puerta', to((39, 8), 'barbacana_puerta'), '| Campamento → salida', to((37, 21), 'salida', {(21, 6), (21, 7)}), '| pie del salto → salida', to((13, 11), 'salida', {(21, 6), (21, 7)}))
            write(2, p, {'id': 'cruce_2', 'name': 'El cruce de Caladen — Encuentro 2', 'intro': 'Borrador de plano. Texto propio pendiente.', 'startArea': 'puente', 'keyArea': 'batalla', 'bossArea': 'sendero', 'rules': RULES, 'names': {'ilvar': 'Barón Zachareth'},
                'heroSpawns': at((10, 6), (13, 5), (13, 8), (15, 6)), 'enemies': foes(('hollow_guard', 29, 6, 0), ('hollow_guard', 32, 7, 0), ('hollow_guard', 31, 11, 3), ('goblin_archer', 40, 6, 0), ('goblin_archer', 40, 8, 0), ('goblin_archer', 40, 10, 3)),
                'objectives': [{'id': 'hold', 'text': 'Aguantad la barbacana', 'total': 14}], 'clock': {'rule': 'round', 'limit': 14}, 'mission': {'survive': True, 'encounter': search([(6, 8, 2), (4, 18, 4), (15, 13, 3), (28, 3, 2)])},
                'environment': light(timeOfDay=22, sun={'azimuth': 40, 'elevation': 32, 'intensity': 1.4, 'color': '#9fb6e8'}, ambient={'sky': '#5d6f98', 'ground': '#2c2a30', 'intensity': .7}, sky={'zenith': '#141c33', 'horizon': '#4a5474'}, fog={'color': '#39435c', 'density': .012}, surroundings={'terrain': 'mountain', 'trees': .35, 'mountains': True, 'ruins': False}),
                'vano': [{'x': x, 'y': y} for x, y in box(7, 4, 14, 9)]})
