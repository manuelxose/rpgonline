"""Plano de De entre los restos (Interludio I). Escribe restos.json a su lado y comprueba el trazado contra el tablero del libro.
Usa el trazador de El cruce. Uso: python docs/art/restos/planos/trazado.py"""
import json, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '..', 'cruce', 'planos'))
sys.dont_write_bytecode = True
import plano
from plano import N8, Plan, at, box, foes, level_char, worn

NAMES = {'entrada': 'Entrada', 'puente': 'Puente', 'emboscada': 'Zona de emboscada', 'cruce': 'Cruce', 'ladera': 'Ladera de la colina', 'escondite': 'Escondite',
         'boca': 'La boca del cubil', 'puerta': 'La puerta cerrada con llave', 'sala': 'Gran sala', 'puerta_cueva': 'Puerta de la Cueva', 'cueva': 'Cueva',
         'puerta_abismo': 'Puerta del Abismo', 'abismo': 'Abismo'}
plano.NAMES.update(NAMES)
LINKS = [('entrada', 'puente'), ('puente', 'emboscada'), ('emboscada', 'cruce'), ('cruce', 'ladera'), ('emboscada', 'escondite'), ('escondite', 'boca'),
         ('boca', 'puerta'), ('puerta', 'sala'), ('sala', 'puerta_cueva'), ('puerta_cueva', 'cueva'), ('sala', 'puerta_abismo'), ('puerta_abismo', 'abismo')]
SPECIAL, DECOY = (41, 20), (8, 22)     # casilla especial, señuelo; el agua, a nivel 0

def river(x):
    """Primera fila del agua en cada columna: pasa bajo el puente y se mete en la colina por debajo del Abismo."""
    return 30 + round(1.3 * math.sin(x * .26 + .6))

def restos():
    p = Plan(50, 44, '&')
    # el barranco entero es roca y agua: solo lo cruza el puente
    p.block([(x, y) for x in range(0, 30) for y in range(river(x) - 3, river(x) + 6)], 'o', 3)
    p.block([(x, y) for x in range(0, 30) for y in range(river(x), river(x) + 3)], 'w', 0)
    p.put('entrada', worn(7, 38, 13, 42, .4, 1.6, .3), 7, 'd')
    p.put('puente', box(8, 26, 12, 37), lambda x, y: 8 if 29 <= y <= 34 else 7, 's')
    p.put('emboscada', worn(4, 17, 16, 25, 1.7, 2.4, .7), lambda x, y: 7 if y > 19 else 8, 'd')
    # el cruce: dos caminos viejos que se cortan, cada uno con su cabo
    arm = lambda y: 9 + round(.7 * math.sin(y * .8))
    p.put('cruce', [(x, y) for y in range(8, 18) for x in range(arm(y), arm(y) + 3)], lambda x, y: 8 + (17 - y) // 3, 'm')
    p.put('cruce', [(x, y) for x in range(3, 18) for y in range(11 + (x > 12), 14 + (x > 12))], lambda x, y: 10 if x < 13 else 9, 'm')
    # la ladera: sube en codo hasta un cabo desde el que se ve todo
    p.put('ladera', box(8, 5, 12, 7), lambda x, y: 18 - y, 'v'); p.put('ladera', worn(11, 3, 18, 6, 2.6, 1.2, .3), lambda x, y: 13 + (x > 14), 'g')
    p.put('ladera', box(15, 1, 18, 3), 15, 'r')
    # el escondite: una repisa de maleza por encima de los restos
    p.put('escondite', worn(17, 16, 24, 24, .9, 2.2, .8), lambda x, y: 9 if x < 19 or x > 22 else 10, 'f')
    p.put('emboscada', box(15, 20, 16, 22), 8, 'd'); p.put('escondite', box(17, 20, 18, 22), 9, 'f')
    p.put('boca', box(24, 19, 27, 21), lambda x, y: 9 - (x - 24), 's')
    # la gran sala: nave, dos naves laterales más altas y el ábside del trono
    p.block([(x, y) for x in range(28, 46) for y in range(13, 28)], '#', 11)
    p.put('puerta', [(28, 19), (28, 20)], 5, 's', 'G')
    p.put('sala', box(29, 14, 43, 26), lambda x, y: 4 if x < 38 else min(7, 4 + (x - 37)), 'l')
    p.put('sala', [(x, y) for x in range(29, 38) for y in (14, 15, 25, 26)], 5, 'l')
    p.put('sala', [(x, y) for x in range(29, 43) for y in (19, 20)], lambda x, y: 4 if x < 38 else min(7, 4 + (x - 37)), 'e')
    p.block([(x, y) for x in range(40, 44) for y in range(14, 27) if (x - 39) > min(y - 14, 26 - y) + 1], '#', 11)    # las esquinas cortadas del ábside
    p.block([(32, 17), (36, 17), (32, 22), (36, 22)], 'P'); p.block([(31, 23), (32, 23), (31, 16)], ',')               # pilares; los del oeste, caídos
    p.block([(43, 19), (43, 20)], 'K')
    # la cueva, con el costillar en medio
    p.block([(x, y) for x in range(28, 44) for y in range(0, 13)], '#', 14)
    p.put('cueva', worn(29, 2, 42, 11, 2.2, 2.8, .9), lambda x, y: 5 + (y < 9) + (y < 6) + (x < 33), 'h'); p.put('cueva', box(34, 10, 38, 12), 5, 'h')
    p.put('cueva', box(35, 1, 37, 2), 7, 'h')
    p.put('puerta_cueva', [(35, 13), (36, 13)], 5, 's', 'D')
    p.block([(33, 6), (34, 6), (37, 6), (38, 6), (40, 8)], ','); p.block([(31, 4), (40, 4)], 'P')
    # el abismo: la grieta por la que pasa el río, con un tablón y una repisa al otro lado
    p.block([(x, y) for x in range(28, 49) for y in range(28, 41)], '#', 11)
    p.put('abismo', worn(30, 29, 45, 38, 1.2, 2.4, .7), lambda x, y: 5 if y < 32 else 4, 'k'); p.put('abismo', box(33, 28, 37, 30), 5, 'k')
    p.put('puerta_abismo', [(35, 27), (36, 27)], 5, 's', 'D')
    p.put('abismo', box(45, 32, 47, 34), 4, 'k')
    p.block([(x, y) for x in range(39, 42) for y in range(28, 40)], 'w', -6)
    p.put('abismo', [(x, y) for x in range(39, 42) for y in (35, 36)], 4, 's')
    p.block([(32, 34), (33, 35), (43, 30)], 'P')
    # los restos del carruaje: la caja volcada, y lo que fue soltando desde el puente hasta donde cayó cada héroe
    p.block([(6, 20), (7, 20), (8, 20), (6, 19), (7, 19), (8, 19)], 'o'); p.block([(11, 24), (13, 21), (5, 23), (12, 18)], 'b'); p.block([(15, 13), (11, 9)], 'b')
    p.block([(20, 18), (22, 22), (19, 23), (22, 17)], 'Y')
    p.settle()
    return p

at_ = lambda c: {'x': c[0], 'y': c[1]}
if __name__ == '__main__':
    p = restos(); bad = []
    def check(ok, what): print(('  bien  ' if ok else '  MAL   ') + what); ok or bad.append(what)
    sizes = [sum(z == q for q in p.zone.values()) for z in NAMES]
    print(f'{len(p.zone)} casillas pisables, {p.w} x {p.h}, alturas {min(p.lv.values()) / 2:+} a {max(p.lv.values()) / 2:+}'); print('  ' + ', '.join(f'{NAMES[z]} {n}' for z, n in zip(NAMES, sizes)))
    want, got = {tuple(sorted(l)) for l in LINKS}, p.touching()
    check(got == want, f'contactos como en el libro (sobran {got - want or "ninguno"}, faltan {want - got or "ninguno"})')
    D = p.dist((10, 40)); lost = [c for c in p.zone if c not in D]; check(not lost, f'se llega a todo {lost[:6]}')
    steep = [(c, (c[0] + dx, c[1] + dy)) for c in p.zone for dx, dy in N8 if (c[0] + dx, c[1] + dy) in p.zone and abs(p.lv[c] - p.lv[c[0] + dx, c[1] + dy]) > 1]
    check(not steep, f'ningún escalón imposible {steep[:4]}')
    beside = lambda c: [(c[0] + dx, c[1] + dy) for dx, dy in N8 if (c[0] + dx, c[1] + dy) in p.zone]
    far = lambda a, b: min(p.dist(a).get(n, 999) for n in beside(b))
    ways = [('Entrada → junto al señuelo', far((10, 40), DECOY), 8), ('señuelo → casilla especial', far(SPECIAL, DECOY), 16), ('Cruce → señuelo', far((10, 12), DECOY), 4),
            ('Ladera → señuelo', far((15, 4), DECOY), 9), ('casilla especial → Cueva', p.dist(SPECIAL)[(36, 7)], 8), ('casilla especial → Abismo', p.dist(SPECIAL)[(35, 33)], 9), ('casilla especial → repisa', p.dist(SPECIAL)[(46, 33)], 14)]
    for n, d, b in ways: print(f'  {n}: {d} (libro, contado en la foto: {b}; x{d / b:.1f})')

    rows = [[p.solid.get((x, y), p.fill) for x in range(p.w)] for y in range(p.h)]; lv = [[0] * p.w for _ in range(p.h)]; g = [['a'] * p.w for _ in range(p.h)]
    hill = lambda x, y: max(7, min(17, round(16 - .32 * max(0, y - 6) - .10 * abs(x - 25))))
    for y in range(p.h):
        for x in range(p.w):
            c = (x, y)
            if c in p.zone: rows[y][x], lv[y][x], g[y][x] = p.ch[c], p.lv[c], p.g[c]
            elif c in p.top: lv[y][x] = p.top[c]
            else:
                d, q = min((max(abs(q[0] - x), abs(q[1] - y)), q) for q in p.zone); lv[y][x] = p.lv[q] if d < 2 else round((p.lv[q] * max(0, 5 - d) + hill(x, y) * min(5, d)) / 5)
    search = [(6, 18, 2), (12, 31, 3), (29, 14, 2), (39, 26, 4), (41, 6, 3), (31, 32, 2)]
    landing = {'emboscada': [(6, 22), (11, 19), (14, 19), (13, 24)], 'cruce': [(4, 12), (10, 12), (12, 11), (16, 13)], 'ladera': [(9, 6), (12, 5), (14, 5), (17, 2)]}
    marks = [DECOY, SPECIAL, *[(x, y) for x, y, _ in search], *sum(landing.values(), [])]
    check(all(c in p.zone for c in marks), f'marcas en casillas pisables {[c for c in marks if c not in p.zone]}')
    d = {'rows': [''.join(r) for r in rows], 'elevation': [''.join(map(level_char, r)) for r in lv], 'ground': [''.join(r) for r in g], 'areas': plano.areas(p),
         'loot': {}, 'decor': [], 'reinforcementSpawns': at((9, 40), (11, 40)), 'id': 'restos', 'name': 'De entre los restos', 'intro': 'Borrador de plano. Texto propio pendiente.',
         'startArea': 'emboscada', 'keyArea': 'sala', 'bossArea': 'sala', 'rules': plano.RULES, 'names': {'morvane': 'Lady Eliza Farrow', 'mire_mother': 'Merriod'},
         'heroSpawns': at(*landing['emboscada']),
         'enemies': foes(('goblin_archer', 21, 19, 0), ('goblin_archer', 19, 20, 0), ('goblin_archer', 20, 22, 0), ('goblin_archer', 22, 20, 3), ('goblin_archer', 23, 21, 4),
                         ('mire_mother', 9, 30, 0), ('mire_mother', 10, 34, 4), ('merick', 41, 21, 0)),
         'objectives': [{'id': 'eliza', 'text': 'Derrotad a Lady Eliza Farrow', 'total': 1}], 'clock': {'rule': 'round', 'limit': 18}, 'mission': {'encounter': plano.search(search)},
         'environment': plano.light(timeOfDay=7, sun={'azimuth': 118, 'elevation': 24, 'intensity': 2.4, 'color': '#ffd2a0'}, ambient={'sky': '#8fa3b8', 'ground': '#3f3a34', 'intensity': .8},
             sky={'zenith': '#51647c', 'horizon': '#e0b48a'}, fog={'color': '#8b9296', 'density': .012}, surroundings={'terrain': 'mountain', 'trees': .7, 'mountains': True, 'ruins': False}),
         # solo para el plano y las láminas: el motor no los lee. Eliza va aquí porque aún no admite dos jefes ni uno fuera de su sala
         'plano': {'eliza': at_((10, 41)), 'senuelo': at_(DECOY), 'especial': at_(SPECIAL), 'caidas': {k: at(*v) for k, v in landing.items()}, 'busquedas': search, 'rio': [river(x) for x in range(30)]}}
    json.dump(d, open(os.path.join(HERE, 'restos.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    # lo que lee el juego: solo el trazado; el resto de la misión está en content/wreckage.ts
    with open(os.path.join(HERE, '../../../../packages/game-core/src/content/wreckage-plan.json'), 'w', encoding='utf-8', newline='\n') as f:
        json.dump({q: d[q] for q in ('rows', 'elevation', 'ground', 'areas')}, f, ensure_ascii=False, indent=1); f.write('\n')
    print('\n'.join(d['rows'])); sys.exit(bool(bad))
