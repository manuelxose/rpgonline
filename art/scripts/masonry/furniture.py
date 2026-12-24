"""What the rooms of the masonry kit are furnished with: scriptorium, armoury and store, from the timber bank and the cloth sheet."""
import math

import numpy as np

from pieces import FIRE, F, KIT, PALE, PI, books, candle, capital, piece, plank, shield, spear, sword, timber


def boards(p, x0, x1, y0, y1, z, t=0.05, along='x', n=3, tint=1.0):
    for i in range(n):
        if along == 'x':
            w = (y1 - y0) / n; y = y0 + (i + 0.5) * w
            timber(p, plank(p), (x0 + p.rnd.uniform(-0.015, 0.015), y, z), (x1 + p.rnd.uniform(-0.015, 0.015), y, z), t, w - 0.006, tint=tint * p.rnd.uniform(0.9, 1.1))
        else:
            w = (x1 - x0) / n; x = x0 + (i + 0.5) * w
            timber(p, plank(p), (x, y0, z), (x, y1, z), w - 0.006, t, tint=tint * p.rnd.uniform(0.9, 1.1))


def open_book(p, x, y, z, w=0.3, turn=0.0):
    page = (0.52, 0.44, 0.3); c, s = math.cos(turn), math.sin(turn)
    at = lambda u, v, h: np.array((x + u * c - v * s, y + u * s + v * c, z + h))
    for sg in (-1, 1):
        q = [at(0, -w * 0.36, 0.015), at(sg * w / 2, -w * 0.36, 0.03), at(sg * w / 2, w * 0.36, 0.03), at(0, w * 0.36, 0.015)]
        if sg < 0: q = [q[1], q[0], q[3], q[2]]
        p.sheet(q, ((0, 0),) * 4, 'plain', col=page, n=5, shape=lambda u, v, sg=sg: 0.018 * np.sin((u if sg > 0 else 1 - u) * PI) ** 0.7)
        for k in range(6):  # lines of ink
            v = -w * 0.26 + k * w * 0.1; a, b = at(sg * w * 0.08, v, 0.047), at(sg * w * 0.42, v, 0.047)
            d = (b - a) if sg > 0 else (a - b); o = a if sg > 0 else b; t = np.array((-s, c, 0)) * 0.008
            p.sheet((o, o + d, o + d + t, o + t), ((0, 0),) * 4, 'plain', col=(0.12, 0.08, 0.06))
    p.box((x, y, z + 0.008), (w * 1.06, w * 0.76, 0.014), (0.12, 0.03, 0.02), turn=turn)


def pile(p, x, y, z, n, w=0.24):
    from pieces import LEATHER, PAGE
    for i in range(n):
        ww, h, t = w * p.rnd.uniform(0.8, 1.1), p.rnd.uniform(0.035, 0.065), p.rnd.normal(0, 0.25)
        col = LEATHER[p.rnd.integers(len(LEATHER))]
        p.box((x, y, z + h * 0.08), (ww, ww * 0.72, h * 0.16), col, turn=t); p.box((x, y, z + h * 0.92), (ww, ww * 0.72, h * 0.16), col, turn=t)
        p.box((x + 0.006, y, z + h / 2), (ww * 0.94, ww * 0.68, h * 0.7), PAGE, turn=t); z += h + 0.002
    return z


@piece
def study_table(p):
    boards(p, -0.5, 0.5, -0.36, 0.36, 0.66, n=3)
    for sx in (-1, 1):
        for sy in (-1, 1): p.put('post', (sx * 0.38, sy * 0.25, 0.32), (0.12, 0.12, 0.64))
        timber(p, 'beam_0', (sx * 0.38, -0.25, 0.16), (sx * 0.38, 0.25, 0.16), 0.06, 0.06)
    timber(p, 'beam_1', (-0.38, 0, 0.16), (0.38, 0, 0.16), 0.06, 0.07); timber(p, 'board', (-0.46, 0, 0.6), (0.46, 0, 0.6), 0.06, 0.5)
    open_book(p, -0.08, -0.06, 0.69, 0.36, 0.12)
    z = pile(p, 0.33, 0.14, 0.69, 4); pile(p, -0.36, 0.2, 0.69, 2)
    candle(p, 0.36, -0.2, 0.69, 0.14); candle(p, 0.31, -0.24, 0.69, 0.08)
    p.put('bowl', (0.34, -0.22, 0.7), (0.2, 0.2, 0.05))
    timber(p, 'post', (-0.42, -0.24, 0.705), (-0.2, -0.3, 0.705), 0.045, 0.045, tint=1.9)


@piece
def bench(p):
    boards(p, -0.48, 0.48, -0.13, 0.13, 0.4, n=2)
    for sx in (-1, 1): timber(p, 'board', (sx * 0.36, 0, 0), (sx * 0.36, 0, 0.38), 0.05, 0.24)
    timber(p, 'beam_1', (-0.36, 0, 0.2), (0.36, 0, 0.2), 0.05, 0.06)


@piece
def reading_desk(p):
    """A lectern of a scriptorium: a sloping board on a turned foot, chained book, its own candle."""
    p.put('ring', (0, 0, 0.07), (0.5, 0.5, 0.14)); p.put('post', (0, 0, 0.5), (0.2, 0.2, 0.8))
    for x in (-0.17, 0, 0.17): timber(p, plank(p), (x, -0.22, 0.86), (x, 0.2, 1.12), 0.175, 0.04)
    timber(p, 'beam_0', (-0.28, -0.24, 0.88), (0.28, -0.24, 0.88), 0.05, 0.05)
    c = 0.84; page = (0.52, 0.44, 0.3)
    for sg in (-1, 1): p.sheet(((-0.2 if sg < 0 else 0, -0.18, 0.93), (0 if sg < 0 else 0.2, -0.18, 0.93), (0 if sg < 0 else 0.2, 0.12, 1.115), (-0.2 if sg < 0 else 0, 0.12, 1.115)), ((0, 0),) * 4, 'plain', col=page, n=5, shape=lambda u, v, sg=sg: 0.02 * np.sin((u if sg > 0 else 1 - u) * PI) ** 0.7)
    timber(p, 'bar', (0.31, 0.12, 0.98), (0.31, 0.12, 1.2), 0.03, 0.03); p.put('bowl', (0.31, 0.12, 1.21), (0.14, 0.14, 0.05)); candle(p, 0.31, 0.12, 1.22, 0.12)


@piece
def bookcase(p):
    """Free-standing, both sides full."""
    for x in (-0.46, 0, 0.46):
        for y in (-0.167, 0, 0.167): timber(p, plank(p), (x, y, 0), (x, y, 1.62), 0.055, 0.164)
    for z in (0.1, 0.5, 0.88, 1.24, 1.6): timber(p, 'board', (-0.48, 0, z), (0.48, 0, z), 0.045, 0.52)
    p.box((0, 0, 0.85), (0.92, 0.02, 1.5), (0.03, 0.02, 0.014))
    for i, z in enumerate((0.125, 0.525, 0.905, 1.265)):
        for a, b in ((-0.42, -0.04), (0.04, 0.42)): books(p, a, b, z, -0.22, 0.31, full=0.9)
    pile(p, -0.2, 0, 1.63, 4); pile(p, 0.25, 0.02, 1.63, 2)
    # the other face: the same shelves turned round
    for slot, ps in list(p.parts.items()):
        if slot not in ('cloth', 'plain'): continue
        for a in list(ps):
            if len(a[0]) == 4 and a[0][:, 1].max() < 0: p.add(slot, a[0] * (-1, -1, 1), a[1] * (-1, -1, 1), a[2], a[3], a[4])


@piece
def ladder(p):
    for x in (-0.18, 0.18): timber(p, 'beam_0', (x, -0.34, 0), (x, 0.36, 2.1), 0.055, 0.045)
    for i in range(7): t = (i + 0.7) / 7.4; timber(p, 'post', (-0.2, -0.34 + 0.7 * t, 2.1 * t), (0.2, -0.34 + 0.7 * t, 2.1 * t), 0.05, 0.05)


@piece
def carpet(p):
    """Three cells by two, thin enough to walk on, rucked at one corner."""
    uv = lambda u, v: (u * 1024 / 2048, 1 - (683 - 683 * v) / 2048)
    p.sheet(((-1.45, -0.97, 0.022), (1.45, -0.97, 0.022), (1.45, 0.97, 0.022), (-1.45, 0.97, 0.022)), (uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)), 'cloth', col=(0.62, 0.58, 0.55), n=22,
            shape=lambda u, v: 0.008 + 0.006 * np.sin(u * 17 + v * 5) * np.sin(v * 13) + 0.035 * np.exp(-(((u + v * 0.6 - 1.42) / 0.035) ** 2)) * np.clip(v * 2 - 0.9, 0, 1))


@piece
def candelabrum(p):
    p.put('ring', (0, 0, 0.05), (0.34, 0.34, 0.1), slot=None); timber(p, 'bar', (0, 0, 0.08), (0, 0, 1.3), 0.05, 0.05)
    for z in (0.5, 1.0): p.put('boss', (0, 0, z), (0.12, 0.12, 0.08))
    for i in range(5):
        a = i * 2 * PI / 5; x, y = 0.24 * math.cos(a), 0.24 * math.sin(a)
        timber(p, 'bar', (0, 0, 1.08), (x * 0.7, y * 0.7, 1.1), 0.028, 0.028); timber(p, 'bar', (x * 0.7, y * 0.7, 1.1), (x, y, 1.28), 0.026, 0.026)
        p.put('bowl', (x, y, 1.29), (0.1, 0.1, 0.05)); candle(p, x, y, 1.3, 0.1 + (i % 3) * 0.03)
    p.put('bowl', (0, 0, 1.34), (0.12, 0.12, 0.05)); candle(p, 0, 0, 1.35, 0.15)


@piece
def brazier(p):
    for i in range(3):
        a = i * 2 * PI / 3 + 0.4; c, s = math.cos(a), math.sin(a)
        timber(p, 'bar', (c * 0.3, s * 0.3, 0), (c * 0.1, s * 0.1, 0.42), 0.045, 0.045); timber(p, 'bar', (c * 0.1, s * 0.1, 0.42), (c * 0.24, s * 0.24, 0.86), 0.045, 0.045)
    p.put('hoop', (0, 0, 0.3), (0.42, 0.42, 0.045)); p.put('bowl', (0, 0, 0.8), (0.62, 0.62, 0.26))
    for i in range(16): p.put(f'rubble_{i % 3}', (math.cos(i * 2.4) * 0.05 * (i % 5), math.sin(i * 2.4) * 0.05 * (i % 5), 0.86 + (i % 3) * 0.02), (0.13, 0.11, 0.09), slot='glow', tint=(1.7, 0.5 + 0.2 * (i % 2), 0.12), jitter=0.6)


@piece
def armillary(p):
    """The archive's heart: a sphere of rings turning about a small light, on a carved drum."""
    p.put('ring', (0, 0, 0.1), (0.9, 0.9, 0.22), tint=PALE); p.put('drum', (0, 0, 0.42), (0.6, 0.6, 0.46)); capital(p, (0, 0, 0.78), (0.72, 0.72, 0.32))
    timber(p, 'bar', (0, 0, 0.9), (0, 0, 1.12), 0.06, 0.06)
    for k, (d, tx, ty) in enumerate(((0.86, 0, 0), (0.82, PI / 2, 0), (0.78, PI / 2, PI / 2), (0.7, 0.42, 0.3), (0.6, 1.1, -0.5))):
        p.put('hoop', (0, 0, 1.5), (d, d, 0.055), tilt=(tx, ty), tint=(1.7, 1.25, 0.7), jitter=0)
    timber(p, 'bar', (-0.28, 0, 1.12), (0.28, 0, 1.88), 0.025, 0.025, tint=(1.7, 1.25, 0.7))
    p.put('boss', (0, 0, 1.5), (0.16, 0.16, 0.16), slot='glow', tint=(1.5, 1.1, 0.5)); p.put('boss', (0, 0, 1.5), (0.16, 0.16, 0.16), tilt=(PI, 0), slot='glow', tint=(1.5, 1.1, 0.5))


@piece
def rosette(p):
    """A compass three cells wide let into the floor: the carved slab of the ceremonial paving, grown, in two rings of voussoirs."""
    n, r = 32, 0.8
    a = np.linspace(0, 2 * PI, n, endpoint=False); c, s = np.cos(a), np.sin(a); k = 0.61 / 8 / r  # the slab's inradius over the sheet's 8 cells
    pos = np.vstack([[(0, 0, 0.03)], np.column_stack([c * r, s * r, np.full(n, 0.03)])])
    uv = np.column_stack([0.75 + pos[:, 0] * k, 0.25 + pos[:, 1] * k])
    p.add('ceremonial', pos, np.tile((0, 0, 1.0), (n + 1, 1)), uv, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)], np.full((n + 1, 3), 0.62))
    for r0, th, m, tints in ((0.81, 0.2, 24, (0.5, 0.62)), (1.02, 0.4, 24, (0.98, 1.1)), (1.43, 0.13, 40, (0.46, 0.55))):
        for i in range(m):
            t = (i + 0.5 * (r0 > 1.3)) * 2 * PI / m; rr = r0 + th / 2; w = 2 * PI * rr / m
            keep = lambda q, w=w, rr=rr: np.column_stack([q[:, 0] * (1 + q[:, 2] / rr), q[:, 1], q[:, 2]])
            basis = np.column_stack([(-math.sin(t), math.cos(t), 0), (0, 0, -1), (math.cos(t), math.sin(t), 0)])
            if np.linalg.det(basis) < 0: basis[:, 0] *= -1
            p.put(f'wedge_{i % 2}', (math.cos(t) * rr, math.sin(t) * rr, -0.045 + p.rnd.normal(0, 0.003)), (w - 0.012, 0.16, th - 0.012), basis=basis, bend=keep, tint=tints[i % 2])


# ------------------------------------------------------------------ the armoury and the stores
@piece
def weapon_rack(p):
    for x in (-0.44, 0.44): timber(p, 'beam_0', (x, 0.1, 0), (x, 0.16, 1.35), 0.09, 0.09); timber(p, 'beam_1', (x, -0.2, 0.04), (x, 0.3, 0.04), 0.09, 0.08)
    for z in (0.5, 1.2): timber(p, 'board', (-0.5, 0.1, z), (0.5, 0.1, z), 0.1, 0.09)
    timber(p, 'board', (-0.46, -0.05, 0.1), (0.46, -0.05, 0.1), 0.05, 0.24)
    for i, x in enumerate((-0.32, -0.16, 0.0)): sword(p, (x, 0.03, 1.36), (x + 0.02, -0.06, 0.16))
    spear(p, (0.16, -0.08, 0.12), (0.2, 0.08, 1.72)); spear(p, (0.32, -0.06, 0.12), (0.3, 0.08, 1.6))
    shield(p, 5, 0.12, -0.16, 0.42, 0.52, roll=0.2)


@piece
def workbench(p):
    boards(p, -0.5, 0.5, -0.32, 0.32, 0.62, t=0.08, n=2)
    for sx in (-1, 1):
        for sy in (-1, 1): timber(p, 'beam_0', (sx * 0.4, sy * 0.24, 0), (sx * 0.4, sy * 0.24, 0.6), 0.1, 0.1)
    boards(p, -0.42, 0.42, -0.24, 0.24, 0.17, t=0.04, n=3)
    p.put('plate', (-0.28, 0.06, 0.73), (0.16, 0.12, 0.14)); p.put('plate', (-0.28, 0.06, 0.83), (0.34, 0.14, 0.09))  # a small anvil
    timber(p, 'beam_1', (0.0, -0.18, 0.69), (0.3, -0.1, 0.69), 0.035, 0.035); p.put('plate', (0.31, -0.095, 0.7), (0.07, 0.16, 0.07), turn=0.26)
    sword(p, (0.44, 0.22, 0.69), (-0.12, 0.2, 0.69)); p.put('bowl', (0.38, 0.02, 0.73), (0.2, 0.2, 0.1))
    shield(p, 3, -0.02, -0.32, 0.36, 0.42, roll=0.1)
    for i in range(3): timber(p, 'bar', (-0.3 + i * 0.08, 0.0, 0.21), (0.25 + i * 0.05, 0.1 - i * 0.05, 0.22 + i * 0.02), 0.04, 0.04)


@piece
def anvil(p):
    """The smith's place: an anvil on its stump with a blade still hot across it, the quench and the tools."""
    p.put('drum', (0, 0, 0.24), (0.5, 0.46, 0.48), slot='wood', tint=0.55); p.put('hoop', (0, 0, 0.4), (0.53, 0.49, 0.06)); p.put('hoop', (0, 0, 0.1), (0.53, 0.49, 0.06))
    p.put('plate', (0, 0, 0.52), (0.36, 0.24, 0.1)); p.put('plate', (0, 0, 0.61), (0.2, 0.15, 0.14)); p.put('plate', (0.02, 0, 0.72), (0.5, 0.19, 0.13), tint=1.25)
    p.put('finial', (-0.36, 0, 0.725), (0.13, 0.12, 0.3), tilt=(0, -PI / 2), slot='wood', tint=0.5)
    timber(p, 'blade', (-0.12, 0.05, 0.795), (0.62, -0.1, 0.8), 0.06, 0.02, tint=0.9); p.box((0.12, 0.005, 0.8), (0.3, 0.05, 0.016), (0.9, 0.3, 0.06), slot='glow', turn=-0.2)
    timber(p, 'beam_1', (-0.1, -0.12, 0.8), (0.16, -0.3, 0.8), 0.035, 0.035); p.put('plate', (-0.12, -0.105, 0.82), (0.08, 0.15, 0.08), turn=-0.6)
    p.put('staves', (0.42, 0.3, 0.2), (0.34, 0.34, 0.4)); p.put('hoop', (0.42, 0.3, 0.31), (0.37, 0.37, 0.05)); p.box((0.42, 0.3, 0.36), (0.2, 0.2, 0.01), (0.02, 0.03, 0.03))
    for i in range(3): timber(p, 'bar', (-0.38 + i * 0.07, 0.34 - i * 0.05, 0.02), (-0.2 + i * 0.03, 0.16, 0.62 - i * 0.05), 0.03, 0.03)


def coffer(p, opened):
    """An archive chest: planks all along its length, a round lid of staves, iron bands and a lock."""
    ang = 1.15 if opened else 0.0; ca, sa = math.cos(ang), math.sin(ang)
    lid = lambda y, z: (0.2 + (y - 0.2) * ca - (z - 0.42) * -sa, 0.42 + (y - 0.2) * -sa + (z - 0.42) * ca)  # about its hinge
    p.box((0, 0, 0.12), (0.62, 0.36, 0.16), (0.02, 0.014, 0.01))
    for sy in (-1, 1): timber(p, 'beam_0', (-0.37, sy * 0.19, 0.03), (0.37, sy * 0.19, 0.03), 0.06, 0.07, tint=0.9)
    for k in range(3):
        z = 0.115 + k * 0.122; t = 1.1 + 0.08 * (k % 2)
        for sy in (-1, 1): timber(p, plank(p), (-0.36, sy * 0.2, z), (0.36, sy * 0.2, z), 0.118, 0.045, tint=t)
        for sx in (-1, 1): timber(p, plank(p), (sx * 0.335, -0.18, z), (sx * 0.335, 0.18, z), 0.118, 0.045, tint=t)
    n = 7
    for i in range(n):
        a = PI * (i + 0.5) / n; y, z = lid(-math.cos(a) * 0.205, 0.42 + math.sin(a) * 0.165)
        timber(p, plank(p), (-0.37, y, z), (0.37, y, z), 0.205 * PI / n + 0.012, 0.035, roll=-(a + ang), tint=1.15 + 0.08 * (i % 2))
    for sx in (-1, 1):
        for k, half in enumerate((0.185, 0.155, 0.09)):
            (y0, z0), (y1, z1) = lid(-half, 0.45 + k * 0.05), lid(half, 0.45 + k * 0.05); timber(p, plank(p), (sx * 0.335, y0, z0), (sx * 0.335, y1, z1), 0.05, 0.04, tint=1.05)
    for x in (-0.23, 0.23):
        timber(p, 'strap', (x, -0.23, 0.03), (x, -0.23, 0.41), 0.06, 0.014, tint=1.3)
        for i in range(n):
            a0, a1 = PI * i / n, PI * (i + 1) / n; (y0, z0), (y1, z1) = (lid(-math.cos(a) * 0.23, 0.42 + math.sin(a) * 0.19) for a in (a0, a1))
            d = np.array((0, y1 - y0, z1 - z0)); l = np.linalg.norm(d); d /= l
            p.put('strap', (x, (y0 + y1) / 2, (z0 + z1) / 2), (0.06, 0.014, l + 0.006), basis=np.column_stack([(1, 0, 0), np.cross(d, (1, 0, 0)), d]), tint=1.3)
    p.put('plate', (0, -0.235, 0.35), (0.13, 0.02, 0.15), tint=1.5); p.put('hoop', (0, -0.25, 0.31), (0.07, 0.07, 0.016), tilt=(PI / 2, 0), tint=1.5)
    if opened:
        for i in range(5): p.put('rubble_1', (-0.2 + i * 0.1, 0.02 * (i % 3), 0.24), (0.13, 0.2, 0.05), slot='plain', turn=i, tint=(0.52, 0.44, 0.3))  # papers


@piece
def coffer_closed(p): coffer(p, False)


@piece
def coffer_open(p): coffer(p, True)


@piece
def weapon_rack_b(p):
    """The same rack, looted: two spears left, a sword on the floor and its shield face down."""
    for x in (-0.44, 0.44): timber(p, 'beam_0', (x, 0.1, 0), (x, 0.16, 1.35), 0.09, 0.09); timber(p, 'beam_1', (x, -0.2, 0.04), (x, 0.3, 0.04), 0.09, 0.08)
    timber(p, 'board', (-0.5, 0.1, 0.5), (0.5, 0.1, 0.5), 0.1, 0.09); timber(p, 'board', (-0.5, 0.1, 1.2), (0.42, 0.13, 1.08), 0.1, 0.09)
    timber(p, 'board', (-0.46, -0.05, 0.1), (0.46, -0.05, 0.1), 0.05, 0.24)
    spear(p, (-0.3, -0.08, 0.12), (-0.24, 0.08, 1.66)); spear(p, (0.3, -0.34, 0.03), (0.02, 0.1, 1.5))
    sword(p, (-0.4, -0.4, 0.03), (0.3, -0.3, 0.03)); shield(p, 4, -0.05, 0.02, 0.36, 0.5, roll=-0.3)


@piece
def harness(p):
    """A suit on its stand: helm, breastplate over a skirt of plates, a pauldron each side and a shield leant at its foot."""
    for a in (0.3, 2.4, 4.5): timber(p, 'beam_0', (0, 0, 0.12), (math.cos(a) * 0.3, math.sin(a) * 0.26, 0.03), 0.07, 0.07)
    timber(p, 'beam_1', (0, 0, 0), (0, 0, 1.5), 0.07, 0.07); timber(p, 'beam_0', (-0.27, 0, 1.24), (0.27, 0, 1.24), 0.07, 0.06)
    p.put('bowl', (0, 0, 1.06), (0.42, 0.29, 0.46), tint=2.0); p.put('bowl', (0, 0.0, 0.86), (0.33, 0.24, 0.12), tilt=(PI, 0), tint=2.08)
    for k in range(3): p.put('hoop', (0, 0, 0.8 - k * 0.08), (0.35 + k * 0.045, 0.27 + k * 0.035, 0.085), tint=2.08 - k * 0.12)
    for sg in (-1, 1):
        for k in range(3): p.put('bowl', (sg * (0.25 + k * 0.035), 0, 1.24 - k * 0.075), (0.2, 0.22, 0.13), tilt=(PI, sg * 0.5), tint=2.32 - k * 0.12)
    p.put('bowl', (0, -0.01, 1.52), (0.23, 0.27, 0.27), tilt=(PI, 0), tint=2.0); p.put('hoop', (0, -0.01, 1.43), (0.25, 0.29, 0.05), tint=1.92)
    p.box((0, -0.145, 1.5), (0.15, 0.02, 0.022), (0.01, 0.01, 0.01)); p.put('blade', (0, -0.02, 1.67), (0.24, 0.03, 0.07), turn=PI / 2, tint=1.95)
    shield(p, 3, 0.3, -0.26, 0.38, 0.46, roll=0.12)


@piece
def floor_drain(p):
    """A grating let into the paving, and the glimmer of the canal under it. Flat: feet pass over it."""
    p.box((0, 0, 0.006), (0.74, 0.74, 0.012), (0.012, 0.10, 0.09), slot='glow')
    for sg in (-1, 1):
        p.put('tread_0', (0, sg * 0.42, 0.012), (1.0, 0.17, 0.07), tint=0.86); p.put('tread_2', (sg * 0.42, 0, 0.012), (0.68, 0.17, 0.07), turn=PI / 2, tint=0.86)
    for i in range(7): timber(p, 'bar', (-0.3 + i * 0.1, -0.35, 0.03), (-0.3 + i * 0.1, 0.35, 0.03), 0.034, 0.03, tint=1.1)
    for y in (-0.17, 0.17): timber(p, 'strap', (-0.35, y, 0.042), (0.35, y, 0.042), 0.05, 0.02)


@piece
def arms_spilt(p):
    """What was dropped when they ran: blades, a spear and a shield on the floor. Flat."""
    for a, b in (((-0.4, 0.3, 0.05), (0.42, 0.1, 0.05)), ((-0.1, -0.42, 0.05), (0.3, 0.36, 0.07))): sword(p, a, b)
    spear(p, (-0.62, -0.32, 0.05), (0.66, -0.2, 0.05))
    p.put('bowl', (-0.32, -0.02, 0.09), (0.24, 0.28, 0.2), tilt=(PI - 0.5, 0.4), tint=1.4); p.put('plate', (0.36, -0.3, 0.05), (0.34, 0.04, 0.4), tilt=(PI / 2 - 0.08, 0), turn=0.5, tint=1.2)


@piece
def tomes(p):
    """Books no shelf had room for: piles on the floor, rolls in a basket."""
    pile(p, -0.24, 0.12, 0, 6, w=0.3); pile(p, 0.16, 0.2, 0, 4, w=0.28); pile(p, 0.0, -0.22, 0, 3, w=0.27)
    p.put('staves', (0.36, -0.18, 0.2), (0.34, 0.34, 0.4))
    for i in range(6): a = i * 1.05; timber(p, 'beam_0', (0.36 + math.cos(a) * 0.05, -0.18 + math.sin(a) * 0.05, 0.1), (0.36 + math.cos(a) * 0.13, -0.18 + math.sin(a) * 0.13, 0.56 + (i % 3) * 0.05), 0.05, 0.05, tint=(2.6, 2.4, 1.9))


@piece
def grindstone(p):
    for sx in (-1, 1):
        timber(p, 'beam_0', (sx * 0.2, -0.26, 0), (sx * 0.16, 0, 0.6), 0.08, 0.08); timber(p, 'beam_1', (sx * 0.2, 0.26, 0), (sx * 0.16, 0, 0.6), 0.08, 0.08)
    p.put('drum', (0, 0, 0.6), (0.6, 0.6, 0.13), tilt=(0, PI / 2)); timber(p, 'bar', (-0.3, 0, 0.6), (0.34, 0, 0.6), 0.045, 0.045); timber(p, 'bar', (0.34, 0, 0.6), (0.34, 0.14, 0.46), 0.04, 0.04)
    p.put('staves', (0.0, -0.32, 0.1), (0.34, 0.24, 0.2))


def crate(p, x, y, z, w, turn):
    c, s = math.cos(turn), math.sin(turn); at = lambda u, v, h: (x + u * c - v * s, y + u * s + v * c, z + h)
    h = w * 0.8; p.box((x, y, z + h / 2), (w * 0.9, w * 0.9, h * 0.94), (0.03, 0.02, 0.014), turn=turn)
    for k in range(3):
        zz = h * (k + 0.5) / 3
        for sg in (-1, 1):
            for a, b in ((at(-w / 2, sg * w * 0.47, zz), at(w / 2, sg * w * 0.47, zz)), (at(sg * w * 0.47, -w / 2, zz), at(sg * w * 0.47, w / 2, zz))):
                timber(p, plank(p), a, b, h / 3 - 0.01, 0.035)
    for k in range(3): v = (k - 1) * w / 3; timber(p, plank(p), at(-w / 2, v, h), at(w / 2, v, h), 0.035, w / 3 - 0.01)
    for sx in (-1, 1):
        for sy in (-1, 1): timber(p, 'beam_0', at(sx * w * 0.48, sy * w * 0.48, 0), at(sx * w * 0.48, sy * w * 0.48, h), 0.06, 0.06, tint=0.8)


@piece
def crates(p):
    crate(p, -0.16, 0.14, 0, 0.56, 0.12); crate(p, 0.26, -0.24, 0, 0.4, -0.35); crate(p, -0.14, 0.16, 0.46, 0.4, 0.5)


def barrel(p, x, y, z, h=0.7, w=0.5, tilt=(0, 0), turn=0.0, tint=0.95):
    p.put('staves', (x, y, z + h / 2), (w, w, h), tilt=tilt, turn=turn, tint=tint)
    from mathutils import Euler, Vector
    m = Euler((*tilt, turn)).to_matrix()
    for t, k in ((-0.4, 0.92), (-0.16, 1.02), (0.16, 1.02), (0.4, 0.92)):
        q = m @ Vector((0, 0, t * h)); p.put('hoop', (x + q.x, y + q.y, z + h / 2 + q.z), (w * k, w * k, 0.05), tilt=tilt, turn=turn, jitter=0)


@piece
def barrel_group(p): barrel(p, -0.18, 0.14, 0); barrel(p, 0.27, 0.0, 0, 0.56, 0.42, turn=1.0); barrel(p, -0.1, -0.3, -0.06, 0.52, 0.4, tilt=(PI / 2, 0.3))


def adrift(p, n, seed):
    """Planks torn off something, afloat round the origin (the water is z 0)."""
    import random
    r = random.Random(seed)
    for i in range(n):
        a, d, l = i * 2.4 + r.uniform(-0.4, 0.4), r.uniform(0.28, 0.4), r.uniform(0.16, 0.3); t = a + PI / 2 + r.uniform(-0.6, 0.6)
        x, y = math.cos(a) * d, math.sin(a) * d
        timber(p, plank(p), (x - math.cos(t) * l, y - math.sin(t) * l, 0.0), (x + math.cos(t) * l, y + math.sin(t) * l, 0.025), 0.035, 0.11, tint=1.8)


@piece
def flotsam(p):
    """What the flood carried off: a cask riding low, a box and loose boards."""
    barrel(p, -0.08, 0.04, -0.33, 0.72, 0.5, tilt=(1.22, 0.16), turn=0.5, tint=2.1); crate(p, 0.27, -0.2, -0.2, 0.34, 0.5); adrift(p, 4, 3)


@piece
def flotsam_open(p):
    """The same once it has been searched."""
    barrel(p, -0.08, 0.04, -0.46, 0.72, 0.5, tilt=(1.5, 0.05), turn=0.9, tint=2.1); adrift(p, 7, 5)


@piece
def register(p):
    """The book the archive is fought over, shut: bands on its spine, iron at its corners, two clasps. About its own middle: it is held up."""
    from pieces import PAGE
    hide, iron, w, d, t = (0.16, 0.035, 0.02), (0.2, 0.17, 0.12), 0.46, 0.6, 0.13
    for sg in (-1, 1): p.box((0, 0, sg * (t / 2 - 0.011)), (w, d, 0.022), hide)
    p.box((0.012, 0, 0), (w - 0.045, d - 0.04, t - 0.04), PAGE)
    for k in range(5): p.box((w / 2 - 0.009, 0, -t / 2 + 0.035 + k * 0.015), (0.005, d - 0.05, 0.003), (0.3, 0.24, 0.15))
    p.box((-w / 2 + 0.004, 0, 0), (0.026, d, t - 0.012), hide)
    for y in (-0.2, -0.07, 0.07, 0.2): p.box((-w / 2 - 0.008, y, 0), (0.022, 0.03, t + 0.006), (0.1, 0.02, 0.014))
    for sg in (-1, 1):
        for sx in (-1, 1):
            for sy in (-1, 1): p.box((sx * (w / 2 - 0.035), sy * (d / 2 - 0.035), sg * (t / 2 + 0.001)), (0.08, 0.08, 0.008), iron, turn=0.0)
        p.put('bowl', (0, 0, sg * (t / 2 + 0.006)), (0.13, 0.13, 0.03), tilt=(0, 0 if sg > 0 else PI))
        for y in (-0.15, 0.15): p.box((w / 2 - 0.045, y, sg * (t / 2 + 0.003)), (0.1, 0.035, 0.008), iron)
    for y in (-0.15, 0.15): p.box((w / 2 + 0.006, y, 0), (0.01, 0.035, t + 0.012), iron)


@piece
def lantern(p):
    """The abbey's lantern: four bars about a candle, a cap and a ring to carry it by."""
    p.put('bowl', (0, 0, -0.2), (0.26, 0.26, 0.07)); p.put('bowl', (0, 0, 0.17), (0.28, 0.28, 0.12), tilt=(0, PI))
    for i in range(6): a = i * PI / 3; timber(p, 'bar', (math.cos(a) * 0.105, math.sin(a) * 0.105, -0.18), (math.cos(a) * 0.105, math.sin(a) * 0.105, 0.14), 0.018, 0.018)
    ring = [(math.cos(k * PI / 5) * 0.06, 0, 0.27 + math.sin(k * PI / 5) * 0.06) for k in range(11)]
    for a, b in zip(ring, ring[1:]): timber(p, 'bar', a, b, 0.016, 0.016)
    candle(p, 0, 0, -0.18, 0.15, 0.035)


@piece
def key(p):
    """The abbot's key, a hand long and held upright: a closed eye for its bow, a collared stem, a bit cut like a portico. About its own middle: it is held up."""
    bronze, dark, pale = (0.4, 0.21, 0.06), (0.2, 0.1, 0.03), (0.62, 0.36, 0.12)
    n = 26
    for k in range(n):  # the lids: two arcs that meet at the corners
        a, b = k * PI / n, (k + 1) * PI / n
        for sg in (-1, 1):
            at = lambda t: (math.cos(t) * 0.145, sg * 0.0, 0.2 + sg * math.sin(t) * 0.085)
            timber(p, 'bar', at(a), at(b), 0.03, 0.036, tint=(3.4, 2.1, 0.8))
    p.box((0, 0, 0.2), (0.2, 0.014, 0.105), dark)
    for k in range(9): a = -0.112 + k * 0.028; timber(p, 'bar', (a, 0, 0.19 - 0.03 * math.cos(a / 0.12 * PI / 2)), (a * 1.18, 0, 0.158 - 0.035 * math.cos(a / 0.12 * PI / 2)), 0.007, 0.024, tint=(4.4, 2.9, 1.2))  # the lashes of an eye that is shut
    for k in range(12): a, b = -0.115 + k * 0.23 / 12, -0.115 + (k + 1) * 0.23 / 12; c = lambda x: 0.192 - 0.032 * math.cos(x / 0.12 * PI / 2); timber(p, 'bar', (a, 0, c(a)), (b, 0, c(b)), 0.012, 0.026, tint=(4.4, 2.9, 1.2))
    p.put('ring', (0, 0, 0.312), (0.075, 0.075, 0.022), tilt=(PI / 2, 0), tint=(3.2, 2.0, 0.8))
    for z, w in ((0.1, 0.07), (0.078, 0.05), (-0.02, 0.05), (-0.29, 0.046)): p.put('bowl', (0, 0, z), (w, w, 0.03), tint=(3.6, 2.3, 0.9))
    timber(p, 'bar', (0, 0, 0.11), (0, 0, -0.32), 0.032, 0.032, tint=(3.4, 2.1, 0.8))
    for z, w in ((-0.15, 0.115), (-0.185, 0.07), (-0.22, 0.13), (-0.255, 0.085)): p.box((0.012 + w / 2, 0, z), (w, 0.018, 0.028), bronze)
    p.box((0.05, 0, -0.2), (0.022, 0.018, 0.13), bronze); p.box((0.135, 0, -0.185), (0.016, 0.02, 0.09), pale)


@piece
def store_shelf(p):
    """Rough shelving with what a garrison keeps: jars, boxes, helmets, rolled cloth."""
    for x in (-0.46, 0.46):
        for y in (-0.12, 0.2): timber(p, 'beam_0', (x, y, 0), (x, y, 1.5), 0.07, 0.07)
    for z in (0.12, 0.58, 1.02, 1.44): boards(p, -0.5, 0.5, -0.16, 0.24, z, t=0.04, n=2)
    r = p.rnd
    for z in (0.15, 0.61, 1.05):
        x = -0.38
        while x < 0.36:
            k = r.integers(4); w = r.uniform(0.16, 0.24)
            if k == 0: p.put('staves', (x + w / 2, 0.02, z + 0.14), (w, w, 0.26), tint=(1.2, 0.8, 0.6))
            elif k == 1: crate(p, x + w / 2, 0.03, z, w * 1.05, r.normal(0, 0.1))
            elif k == 2: p.put('bowl', (x + w / 2, 0.02, z + 0.1), (w * 1.05, w * 1.05, 0.2), tilt=(PI, 0), tint=1.2)
            else:
                for i in range(3): timber(p, 'post', (x + 0.05 + i % 2 * 0.07, -0.12, z + 0.04 + i // 2 * 0.07), (x + 0.05 + i % 2 * 0.07, 0.2, z + 0.04 + i // 2 * 0.07), 0.07, 0.07, tint=(1.9, 1.7, 1.4))
            x += w + 0.05


@piece
def rubble_heap(p):
    r = p.rnd
    for i in range(26):
        a, d = r.uniform(0, 6.3), abs(r.normal(0, 0.24)); k = r.uniform(0.6, 1.5) * (1.2 - d)
        p.put((f'rubble_{i % 3}', p.pick(0.3), 'rubble_1')[i % 3], (math.cos(a) * d, math.sin(a) * d, max(0.05, 0.42 - d * 0.9 + r.normal(0, 0.04)) * 0.8), np.array((0.3, 0.26, 0.2)) * k, turn=a, jitter=0.5, tint=0.9)
    timber(p, 'beam_1', (-0.42, -0.2, 0.1), (0.3, 0.24, 0.52), 0.12, 0.12, tint=0.6)
    p.put('drum', (0.26, -0.24, 0.2), (0.42, 0.42, 0.34), tilt=(1.2, 0.4))
