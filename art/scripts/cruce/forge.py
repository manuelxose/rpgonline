"""Builds a map's works part by part, each in a process of its own, bakes their light (bake.py) and writes what the game reads.

A site says: `maker` (its class of Mason), `parts` {name: (seed, what makes it)}, `plan`, `land(x, z)` the ground's height, `level(a, b)` that of a
cell, `fine` and `slim` by part, `loose` (parts that move: not baked), `fires` that burn on the ground, `light` its picture and `to` its JSON with `more` in it.
`moulds` {name: {at: [(x, z, turn)], lay or y}}: parts cut once about the origin, on FLOOR, that the game sets down as often as it says (works.ts)."""
import os
import pickle
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from types import SimpleNamespace as Site

import bake
from PIL import Image
from mason import *

NOTES = ROOT / 'test-results/sculpt'
read = lambda name: pickle.loads((NOTES / f'{name}.pkl').read_bytes())
levels = lambda plan: np.array([[ord(c) - 55 if c.isupper() else int(c) if c.isdigit() else 96 - ord(c) for c in r] for r in plan['elevation']]) * .5


def smooth(L, lots=(), pad=16):
    """Near enough the ground's height: the plan's levels, smoothed. `lots`: ground made level where nobody walks: first and last cell, level."""
    L = np.pad(L, pad, 'edge')
    for a, b, c, d, v in lots: L[max(0, b + pad):d + pad + 1, max(0, a + pad):c + pad + 1] = v * .5
    h, w = L.shape
    def land(X, Z): x, z = np.clip(X - .5 + pad, 0, w - 1.001), np.clip(Z - .5 + pad, 0, h - 1.001); i, j = x.astype(int), z.astype(int); f, g = x - i, z - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); return (L[j, i] * (1 - f) + L[j, i + 1] * f) * (1 - g) + (L[j + 1, i] * (1 - f) + L[j + 1, i + 1] * f) * g
    return land


def spun(V, a):
    """Turned clockwise from above."""
    c, s = math.cos(a), math.sin(a); return np.column_stack([V[:, 0] * c - V[:, 2] * s, V[:, 1], V[:, 0] * s + V[:, 2] * c])


def put(site, name, P, q):
    """A mould's points where it is set down."""
    how, P = site.moulds[name], spun(P, q[2]) + (q[0], 0, q[1]); P[:, 1] += how['y'] if 'y' in how else site.land(P[:, 0], P[:, 2]) if how.get('lay') else site.land(np.array(q[0]), np.array(q[1])); return P


def clear(site, h, name):
    """Nothing modelled may stand where a figure walks: how much of a part does, cell by cell."""
    rows, bad = site.plan['rows'], {}; m, n = len(rows), len(rows[0]); lv = levels(site.plan)
    made = [(P, W) for _, P, _, _, _, W, *_ in h.arrays()]
    if name in site.moulds: made = [(put(site, name, P - (0, FLOOR, 0), q), W * 0) for P, W in made for q in site.moulds[name]['at']]
    for P, W in made:
        own = W[:, 2] == -1; X, Z = np.where(own, W[:, 0], P[:, 0]), np.where(own, W[:, 1], P[:, 2]); i, j = np.floor(P[:, 0]).astype(int), np.floor(P[:, 2]).astype(int); u, v = P[:, 0] - i, P[:, 2] - j; mid = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) > .22; ok = (i > 0) & (i < n - 1) & (j > 0) & (j < m - 1) & mid
        for a, b, y, o, x, z in zip(i[ok], j[ok], P[ok, 1], own[ok], X[ok], Z[ok]):
            if rows[b][a] not in '#owWYb&F':
                y += lv[int(z)][int(x)] if o and 0 <= z < m and 0 <= x < n else 0
                if .40 < y - site.level(a, b) < 1.5: bad[(int(a), int(b))] = bad.get((int(a), int(b)), 0) + 1
    if bad: print(f'  OJO, {name} pisa casillas:', dict(sorted(bad.items(), key=lambda q: -q[1])[:14]))


def grounded(site, P, W):
    """What stands on the land, where the land puts it."""
    own = np.abs(W[:, 2] + 1) < .5; P = P.copy(); P[own, 1] += site.land(W[own, 0], W[own, 1]); return P


def build(site, name):
    seed, make = site.parts[name]; h = site.maker(seed); h.fine = site.fine.get(name, h.fine); make(h); clear(site, h, name) if name not in site.loose else None
    parts, low = {k: v[:6] for k, *v in h.arrays()}, lambda F_: F_
    if name in site.moulds:
        for v in parts.values(): v[0] = v[0] - np.array((0, FLOOR, 0), F); v[4][:] = (0, 0, -99)
        low = lambda F_: [[x, y - FLOOR, *q] for x, y, *q in F_]
    with open(NOTES / f'{name}.pkl', 'wb') as f: pickle.dump(dict(parts=parts, notes=dict(stand=h.stand, glow=low(h.glow), fires=low(h.fires), smoke=low(h.smoke), rocks=getattr(h, 'rocks', []))), f)


def light(site, name):
    G, fires, spot = np.load(NOTES / f'{site.name}-world.npy'), np.load(NOTES / f'{site.name}-fires.npy'), site.moulds.get(name, {}).get('at', [None])
    if len(spot) > 1: mine = read(name); G, fires = bake.world([(q[0], q[2]) for k, q in mine['parts'].items() if k not in ('glow', 'cloth')], lambda X, Z: X * 0.), np.array(mine['notes']['glow'], float).reshape(-1, 4)  # one light for all its copies: its own
    low = (G == 1).astype(np.uint8); G[G == 2] = 1; h = site.maker(1); h.lit, h.slim = {}, site.slim.get(name, .02)
    for slot, (P, N, T, C, W, UV) in read(name)['parts'].items():
        if name not in site.loose and slot != 'glow':
            up = W[:, 2] > 0; A, F_, S = np.empty(len(P), np.float32), np.empty((len(P), 3), np.float32), np.empty(len(P), np.float32); at, N_ = (grounded(site, P, W), N) if spot[0] is None else (P, N) if len(spot) > 1 else (put(site, name, P, spot[0]), spun(N, spot[0][2]))
            for on, g in ((up, G), (~up, low)):  # what stays when the walls before the eye go down is lit as if they were not there
                if not on.any(): continue
                q = bake.shine(g, at[on], N_[on], fires)
                if slot in ('cloth', 'hide', 'straw'): b = bake.shine(g, at[on], -N_[on], fires); q = np.maximum(q[0], b[0]), q[1] + b[1], q[2] + b[2]  # seen from both sides
                A[on], F_[on], S[on] = q
            q = P[T]; T = T[~((A[T] < .04).all(1) & (np.linalg.norm(q - q[:, [1, 2, 0]], axis=2).max(1) < 1.2))]  # what is buried in the rest is left out
            C[:, :3] *= (np.clip(A, .19, 1) ** 1.15 * 1.08)[:, None]; h.lit[slot] = bake.packed(F_ if len(spot) > 1 or spot[0] is None else spun(F_, -spot[0][2]), S)
        h.parts[slot] = [(P, N, T, C, W, UV, np.zeros((len(P), 0), F))]  # nothing here sinks
    h.write(name)


def ground_light(site, G, fires, n=12):
    """The ground's own light, seen from above: the arrow over its sum in the upper half, the sum's root and how open it is in the lower."""
    h, w = len(site.plan['rows']), len(site.plan['rows'][0]); X, Z = np.meshgrid((np.arange(w * n) + .5) / n, (np.arange(h * n) + .5) / n); P = np.column_stack([X.ravel(), site.land(X, Z).ravel() + .06, Z.ravel()]); A, F_, S = bake.shine(G, P, np.tile(UP, (len(P), 1)), fires); q = bake.packed(F_, S); top = q[:, :3].reshape(h * n, w * n, 3); low = np.column_stack([q[:, 3], np.clip(A, 0, 1) * 255, np.zeros(len(P))]).astype(np.uint8).reshape(h * n, w * n, 3)
    Image.fromarray(np.vstack([top, low])).save(ROOT / f'apps/web/public/assets/textures/{site.light}.webp', quality=92, method=5)


def run(site, script):
    """`script [part ...]`: only what is named is made again; the light is worked out for all, or for those alone."""
    hew.MODELS = ROOT / 'apps/web/public/assets/models/environment/caladen'; NOTES.mkdir(parents=True, exist_ok=True)
    if sys.argv[1:2] in (['build'], ['light']): return dict(build=build, light=light)[sys.argv[1]](site, sys.argv[2])
    asked, t = sys.argv[1:] or list(site.parts), time.time()
    def each(what, names):
        go = lambda n: (n, subprocess.run([sys.executable, script, what, n], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace', env={**os.environ, 'NUMBA_NUM_THREADS': '4', 'PYTHONIOENCODING': 'utf8'}))
        with ThreadPoolExecutor(8) as pool:
            for n, j in pool.map(go, names): [print(' ', n, l.strip()) for l in j.stdout.splitlines() if 'OJO' in l or 'triangles' in l or 'bytes' in l or j.returncode]; assert not j.returncode, n
    each('build', asked); got = {n: read(n) for n in site.parts}; trim = lambda F_: [[round(float(v), 2) for v in f] for f in F_]; note = lambda k: [f for n, g in got.items() if n not in site.moulds for f in trim(g['notes'][k])]; sets = [(n, q) for n, m in site.moulds.items() for q in m['at']]
    fires = note('glow') + [[*put(site, n, np.array([f[:3]], float), q)[0], f[3]] for n, q in sets for f in got[n]['notes']['glow']] + [[x, float(site.land(np.array(x), np.array(z))) + 1.2, z, s * s * 58] for x, _, z, s in site.fires]; np.save(NOTES / f'{site.name}-fires.npy', np.array(fires))
    solids = [(grounded(site, q[0], q[4]), q[2], q[4]) for n, g in got.items() if n not in site.loose and n not in site.moulds for k, q in g['parts'].items() if k not in ('glow', 'cloth')] + [(put(site, n, p[0].astype(float), q), p[2], p[4]) for n, q in sets for k, p in got[n]['parts'].items() if k not in ('glow', 'cloth')]; goes = [(W[T[:, 0], 2] > 0) & np.isin(W[T[:, 0], 0], (2, 3)) for _, T, W in solids]  # the walls on the usual eye's side
    G = bake.world([(P, T[~g]) for (P, T, _), g in zip(solids, goes)], site.land); A = bake.world([(P, T[g]) for (P, T, _), g in zip(solids, goes)], None); ground_light(site, G, fires); G[(A == 1) & (G == 0)] = 2; np.save(NOTES / f'{site.name}-world.npy', G); print(f'  world: {time.time() - t:.0f} s'); each('light', asked)
    (ROOT / 'apps/web/src/app/render/art/woodland' / site.to).write_text(json.dumps(dict(parts=[n for n in site.parts if n not in site.loose and n not in site.moulds], rows=site.plan['rows'], stand=note('stand'), glow=note('glow'), fires=note('fires'), ground=site.fires, smoke=note('smoke'), rocks=[c for g in got.values() for c in g['notes']['rocks']], light=site.light, **({'moulds': {n: dict(m, **{k: trim(got[n]['notes'][k]) for k in ('fires', 'smoke', 'glow')}) for n, m in site.moulds.items()}} if site.moulds else {}), **site.more)), encoding='utf8'); print(f'{time.time() - t:.0f} s')
