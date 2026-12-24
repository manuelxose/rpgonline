"""The rock of El asedio de la Torre Celestial as a volume: the mountain behind the castle, the ledges its river falls over, the outcrops
the castle stands on and the boulders of the river down to the plain.

    python -B art/scripts/celestial_rock.py            -> test-results/castle/rock.npz

System Python with numpy and numba. Broken rock, block by block: stacks of tilted blocks along the joints of the mountain over the plan
of packages/game-core/src/content/broken-tower.json, and the great stones of the falls set by hand. What is walked on stays clear.
celestial_river.py runs the water over it; celestial_crags.py makes its mesh.
"""
import json
import math
from pathlib import Path

import numpy as np
from numba import njit, prange

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'test-results/castle'
MAP = json.loads((ROOT / 'packages/game-core/src/content/broken-tower.json').read_text(encoding='utf-8'))
ROWS, W, H = MAP['rows'], len(MAP['rows'][0]), len(MAP['rows'])
VOX, X0, Y0, Z0, X1, Y1, Z1 = .08, -1.5, -5., -5., W + 1.5, 22., H + 1.5
NX, NY, NZ = (int(round((b - a) / VOX)) for a, b in ((X0, X1), (Y0, Y1), (Z0, Z1)))
R = np.random.default_rng(5)

level = lambda c: 0. if c == '.' else (int(c) if c.isdigit() else ord(c) - 55 if c.isupper() else 96 - ord(c)) * .5
cell = lambda x, z: ROWS[z][x] if 0 <= x < W and 0 <= z < H else None
ground = lambda x, z: level(MAP['elevation'][min(H - 1, max(0, z))][min(W - 1, max(0, x))])
deck = lambda x, z: 0 <= x < W and 0 <= z < H and MAP['deck'][z][x] != '.'
ROOF = MAP.get('roof') or ['.' * W] * H
WET, WILD, NEAR4 = 'w|', 'o', ((1, 0), (-1, 0), (0, 1), (0, -1))
def soft(x, z): return cell(x, z) in ('Y', '&') and any(ground(x, z) - ground(x + a, z + b) >= 1 for a, b in NEAR4)   # a ledge with trees: terrain.ts leaves it to this mesh
def walk(x, z): return cell(x, z) in ('.', 's', 'G', 'Z', '~', 'b', 'F')
def behind(x, z): return z < 0 and 7 <= x < 26      # past the board's edge the mountain goes on where the river comes from


# ------------------------------------------------------------------ blocks: centre, half sizes, axes, the planes that cut them
BLOCKS = []
def turn(yaw, a, b):
    cy, sy, ca, sa, cb, sb = math.cos(yaw), math.sin(yaw), math.cos(a), math.sin(a), math.cos(b), math.sin(b)
    return (np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, ca, -sa], [0, sa, ca]]) @ np.array([[cb, -sb, 0], [sb, cb, 0], [0, 0, 1]])).T


def block(x, y, z, a, b, c, yaw=0., tilt=.09, cuts=5, worn=0., free=0):
    """A broken stone, `a` x `b` x `c` across, middle at (x, y, z); `worn` rounds it (a boulder), `free` may stand over the water's cells."""
    h = np.array([a, b, c]) / 2; planes = np.zeros((7, 4))
    for k in range(7):
        if k >= cuts: planes[k] = (0, 1, 0, 99); continue
        n = R.normal(0, 1, 3); n[1] = abs(n[1]) if k < cuts - 1 else n[1]; n /= np.linalg.norm(n); planes[k] = (*n, float(np.abs(n) @ h) * R.uniform(.62, .86))
    BLOCKS.append(np.concatenate([[x, y, z], h, turn(yaw, R.normal(0, tilt), R.normal(0, tilt)).ravel(), planes.ravel(), [worn, R.uniform(0, 99), free]]))


def joints(x, z): return .32 + .35 * math.sin(x * .13 + 1.) + .25 * math.sin(z * .17)   # the way the mountain cracks here
def stack(sx, sz, top, foot, s):
    """Block on block up to `top`, each set a little otherwise than the one under it."""
    y = foot; yaw = joints(sx, sz) + R.normal(0, .1)
    while y < top - .05:
        h = min(R.uniform(.45, 1.5) * (.6 + .5 * s), top - y); h = top - y if top - y - h < .25 else h; k = R.uniform(.92, 1.3)
        block(sx + R.normal(0, .09), y + h / 2, sz + R.normal(0, .09), s * k * R.uniform(.95, 1.25), h * 1.08, s * k * R.uniform(.85, 1.15), yaw + R.normal(0, .12), .06, R.integers(2, 6)); y += h


def height(sx, sz, r):
    """Where the stack at (sx, sz) is broken off and where it stands, or None where there is no rock to see."""
    x, z = math.floor(sx), math.floor(sz); c = cell(x, z); low = lambda g: min([g] + [ground(x + a, z + b) for a, b in NEAR4 if cell(x + a, z + b)]) - .9
    if behind(sx, sz):                               # the headwall: a notch the river comes through, horns at its sides
        d = abs(sx - 16.); return (18.6 if d < 1.7 else 21.2 - .32 * max(0, d - 2.2) ** 1.2) + 1.1 * r - (0 if sz < -1.2 else 1.6 * r + (2.6 if d < 1.7 else .8)), 10.
    if c is None: x2, z2 = min(W - 1, max(0, x)), min(H - 1, max(0, z)); c = cell(x2, z2); return None if c not in WET + WILD and not soft(x2, z2) else (ground(x2, z2) + r * .8 - .3 - (1.2 if c in WET else 0), ground(x2, z2) - 2.5)
    if ROOF[z][x] != '.':
        d = min([1.] + [abs(sx - (x + .5 + .5 * a)) if a else abs(sz - (z + .5 + .5 * b)) for a, b in NEAR4 if ROOF[z + b][x + a] == '.' and cell(x + a, z + b) not in WET + WILD]); return level(ROOF[z][x]) + (.5 * r if d > .45 else -.3 - 2.4 * r * r), ground(x, z) + 1.95
    g = ground(x, z)
    if c in WILD:
        water = any(cell(x + a, z + b) in ('w', '|') for a in (-1, 0, 1) for b in (-1, 0, 1))
        screens = any(walk(x - a, z - b) or deck(x - a, z - b) for k in (1, 2) for a, b in ((k, 0), (0, k), (k, k)))
        near = min([1.] + [abs(sx - (x + .5 + .5 * a)) if a else abs(sz - (z + .5 + .5 * b)) for a, b in NEAR4 if walk(x + a, z + b)])
        rise = (.1 + .75 * r) if screens else (.3 + 2.4 * r * r) if not water else (.3 + 1.1 * r)
        return g + rise * min(1., .25 + near * 1.6) - .12, low(g)
    if soft(x, z): return g + .16 * r - .04, low(g)
    if c in WET: return g - .55 + .18 * r, g - 2.2
    return None


def lay():
    for s, gorge in ((1.0, False), (.62, True)):
        n = lambda a, b: int((b - a) / s) + 1
        for i in range(n(X0, X1)):
            for j in range(n(Z0, Z1)):
                sx, sz = X0 + (i + .5 * (j % 2) + R.uniform(.12, .88)) * s, Z0 + (j + R.uniform(.12, .88)) * s
                if gorge != (11 < sx < 21 and 8 < sz < 16 or 18 < sx < 28 and sz > 25 or 9 < sx < 24 and 22 < sz < 26 or 13.4 < sx < 18.6 and 0 < sz < 9): continue
                t = height(sx, sz, R.random())
                if t: stack(sx, sz, t[0], t[1], s)
    for _ in range(420):                             # among them the great ones that never split
        sx, sz = R.uniform(X0, X1), R.uniform(Z0, Z1); x, z = math.floor(sx), math.floor(sz); s = R.uniform(1.6, 3.)
        if not all(cell(int(math.floor(sx + a * s * .5)), int(math.floor(sz + b * s * .5))) in (None, 'o') for a in (-1, 0, 1) for b in (-1, 0, 1)) or 13 < sx < 19 and z < 9: continue
        t = height(sx, sz, R.uniform(.2, .75))
        if t: h = R.uniform(1.2, 2.6); block(sx, t[0] - h * .5, sz, s, h, s * R.uniform(.7, 1.), joints(sx, sz) + R.normal(0, .15), .1, 6)
    # talus: broken stone lying where the faces meet the ground, never on what is walked on
    for _ in range(2600):
        sx, sz = R.uniform(0, W), R.uniform(0, H); x, z = int(sx), int(sz); c = cell(x, z)
        if c == 'o' and not any(walk(int(sx + a), int(sz + b)) for a in (-.3, .3) for b in (-.3, .3)): s = R.uniform(.14, .5) ** 1.1; block(sx, ground(x, z) + R.uniform(0, .5) + s * .2, sz, s * 1.3, s * .8, s, R.uniform(0, 6), .3, 6)
    falls(); flanks()


def flanks():
    """Beside the mountain roads broken rock leans on their masonry, up to just under the treads."""
    for i in range(int(W / .6)):
        for j in range(int(9 / .6), int(24 / .6)):
            sx, sz = (i + R.uniform(.1, .9)) * .6, (j + R.uniform(.1, .9)) * .6; x, z = int(sx), int(sz)
            if 8 <= x <= 25 or cell(x, z) != 'o': continue
            r = R.random(); top = max([ground(a, b) - .28 - 1.15 * math.hypot(max(a - sx, 0, sx - a - 1), max(b - sz, 0, sz - b - 1)) * (.5 + r) for a in range(x - 2, x + 3) for b in range(z - 2, z + 3) if walk(a, b) and 9 < b < 24] or [-99])
            if top > ground(x, z) + .15: stack(sx, sz, top, ground(x, z) - .9, .7)


def slab(x, z, top, a, c, t=.9, yaw=.2, tilt=.05, cuts=4): block(x, top - t / 2, z, a, t, c, yaw, tilt, cuts)
def boulder(x, z, top, s, squat=.7, yaw=None): block(x, top - s * squat / 2, z, s * R.uniform(1, 1.35), s * squat, s, R.uniform(0, 6) if yaw is None else yaw, .16, 7, .16 * s)


def falls():
    """The stones the water breaks on, fall by fall from the top."""
    # over the headwall into the upper basin
    slab(15.0, -1.4, 19.3, 1.3, 1.6, 6); slab(17.1, -1.5, 19.4, 1.2, 1.8, 6, .4); slab(16.0, -1.7, 18.9, 2.2, 1.6, 6, .1); slab(16.5, -.75, 17.2, 1.5, .8, 4); slab(15.2, -.5, 16.3, 1.2, .8, 3, .5)
    # the first great step, 15 to 9.5: two mouths about a rock, the left one down three ledges, the right one free on to an apron
    slab(15.35, 2.55, 15.5, .75, .95, 2.4, .35); boulder(16.9, 1.3, 15.2, .6); boulder(14.5, .9, 15.15, .7)
    slab(14.5, 2.75, 14.55, 1.3, 1.0, 3.2, .1); slab(16.75, 2.7, 14.6, 1.9, .9, 5.2, -.06)
    slab(14.25, 3.35, 13.1, 1.3, .8, 2.6, .25); slab(15.2, 3.55, 11.9, 1.2, .8, 2.6, -.15); slab(14.4, 3.95, 10.9, 1.3, .8, 2.4, .3); slab(16.2, 3.75, 11.0, .7, .7, 2, .5)
    slab(17.0, 3.95, 10.45, 1.6, 1.0, 1.8, .12); slab(15.9, 4.5, 9.95, 1.5, .8, 1.4, .3)
    slab(11.7, 2.2, 15.4, .8, 1.3, 4, .1); slab(11.65, 3.4, 13.9, .8, 1.2, 3.4, -.1); slab(11.8, 4.6, 12.6, .8, 1.2, 3, .15); slab(12.0, 5.7, 11.5, .8, 1.1, 3, -.1)   # the bank that keeps the left arm
    for x, z, t, s in ((14.6, 5.3, 9.95, .8), (16.9, 5.2, 9.85, .62), (15.7, 6.1, 9.8, .55), (17.3, 6.6, 9.95, .7), (14.4, 6.9, 9.8, .6), (16.3, 7.0, 9.62, .4), (15.1, 5.9, 9.6, .3)): boulder(x, z, t, s)
    # the second, 9.5 to 4.5, between the keep and the watch: the mouth to the left now, the ledges to the right
    slab(16.6, 7.6, 9.95, .8, .9, 2.2, -.3); slab(15.1, 7.75, 9.1, 1.9, .9, 4.6, .08); slab(17.3, 7.8, 9.05, 1.2, .9, 2.6, .2)
    slab(17.3, 8.35, 7.9, 1.2, .8, 2.4, -.2); slab(16.5, 8.65, 6.7, 1.1, .8, 2.2, .3); slab(17.35, 9.1, 5.7, 1.1, .8, 1.8, .1); slab(15.0, 8.75, 5.5, 1.5, .8, 1.6, -.2); slab(14.4, 8.35, 7.3, .7, .6, 2, .4)
    for x, z, t, s in ((16.3, 9.7, 4.85, .62), (14.6, 9.9, 4.8, .5), (17.4, 10.6, 4.75, .5), (15.4, 11.0, 4.62, .34)): boulder(x, z, t, s)
    # the great fall: the castle's own rock at either side of the gate, in steps down to the pool
    for s in (-1, 1):
        q = lambda x: 16 + s * x
        slab(q(1.75), 23.5, 1.35 + .15 * s, .9, .85, 2.6, .1 * s, .03); slab(q(2.5), 23.6, 1.0 - .14 * s, 1.0, .85, 2.4, .22 * s, .04); slab(q(3.4), 23.55, .8 + .1 * s, 1.2, .9, 2.2, -.12 * s, .04)
        slab(q(1.95), 23.8, .55 - .1 * s, .8, .5, 1.6, .3 * s, .04); slab(q(4.4), 23.55, .6 - .1 * s, 1.2, .9, 2.2, .3 * s, .05); slab(q(3.0), 23.82, .35, 1.1, .45, 1.6, .1 * s, .04); slab(q(5.5), 23.6, .35, 1.1, .8, 1.8, 0, .06)
    for x, z, t, s in ((11.6, 23.75, .25, .6), (21.4, 23.75, .2, .55), (20.6, 23.8, -.1, .5)): boulder(x, z, t, s)
    # stones in the pool: what the current parts round, low enough to be stepped on
    for x, z, s in ((13.2, 24.9, .5), (18.9, 24.7, .55), (15.1, 25.4, .4), (17.5, 25.6, .5), (20.7, 25.3, .42), (12.1, 25.5, .45), (22.6, 24.7, .5), (24.4, 25.5, .5), (21.6, 26.7, .45), (22.4, 28.2, .4), (21.7, 29.3, .5), (23.7, 29.2, .4)): boulder(x, z, -.44, s, .6)
    # out of the pool and down in two rapids
    for x, z, t, s in ((23.9, 26.7, -.1, .8), (25.3, 27.4, .15, .9), (24.2, 28.2, -.25, .6), (25.5, 26.2, .05, .7), (23.4, 27.6, -.35, .5)): boulder(x, z, t, s)
    slab(22.4, 30.15, -.72, 1.0, .9, 2, .2); slab(23.6, 30.0, -.66, 1.3, .9, 2, -.1); slab(24.6, 30.2, -.4, .8, .8, 2.2, .3); slab(23.05, 30.1, -.36, .5, .6, 2, .5)
    slab(22.6, 30.75, -1.35, 1.1, .7, 1.6, .1); slab(24.1, 30.85, -1.6, 1.3, .7, 1.4, -.25)
    for x, z, t, s in ((22.5, 32.1, -1.7, .7), (24.3, 32.5, -1.75, .8), (23.4, 33.1, -1.95, .45), (22.3, 33.3, -1.8, .5), (24.6, 31.6, -1.9, .4)): boulder(x, z, t, s)
    slab(23.5, 34.1, -2.35, 1.4, .9, 2, .15); slab(22.4, 34.2, -2.2, .9, .8, 2, -.2); slab(24.6, 34.3, -1.95, .8, .8, 2, .1); slab(23.0, 34.75, -2.95, 1.2, .6, 1.4, .2); slab(24.2, 34.8, -3.1, 1.0, .6, 1.3, -.1)
    for x, z, t, s in ((22.6, 35.8, -3.2, .8), (24.5, 36.3, -3.25, .7), (23.5, 37.2, -3.35, .6)): boulder(x, z, t, s)


# side arms of the river: ways the water has worn through its banks (x, height of the bed, z), and how wide
ARMS = [([(14.5, 14.75, 1.0), (13.5, 14.6, 1.5), (12.95, 14.45, 2.5), (12.75, 13.0, 3.05), (12.7, 12.75, 3.75), (12.9, 11.6, 4.1), (13.1, 11.4, 4.8), (13.0, 10.4, 5.2), (13.4, 10.2, 5.9), (14.2, 9.3, 6.3)], .46),
        ([(17.6, 14.7, 1.7), (18.3, 14.5, 2.3), (18.5, 14.3, 2.75), (18.4, 12.4, 3.2), (18.35, 12.1, 3.9), (18.0, 10.7, 4.3), (17.5, 9.4, 4.9)], .36)]


# ------------------------------------------------------------------ the volume
@njit(parallel=True, fastmath=True, cache=True)
def carve(d, blocks, x0, y0, z0, vox):
    nx, ny, nz = d.shape
    for i in prange(nx):
        px = x0 + (i + .5) * vox
        for q in range(len(blocks)):
            b = blocks[q]; reach = math.sqrt(b[3] ** 2 + b[4] ** 2 + b[5] ** 2) + .2
            if abs(px - b[0]) > reach: continue
            s = b[44]; worn = b[43]
            for l in range(max(0, int((b[2] - reach - z0) / vox)), min(nz, int((b[2] + reach - z0) / vox) + 1)):
                pz = z0 + (l + .5) * vox
                for j in range(max(0, int((b[1] - reach - y0) / vox)), min(ny, int((b[1] + reach - y0) / vox) + 1)):
                    py = y0 + (j + .5) * vox
                    u, v, w = px - b[0], py - b[1], pz - b[2]
                    u += .045 * math.sin(pz * 2.3 + py * 1.7 + s) + .018 * math.sin(pz * 7.1 - py * 5.3 + s); w += .045 * math.sin(px * 2.1 - py * 1.9 + s * 2) + .018 * math.sin(px * 6.7 + py * 6.1); v += .03 * math.sin(px * 1.9 + pz * 2.2 + s)
                    a, h, c = b[6] * u + b[7] * v + b[8] * w, b[9] * u + b[10] * v + b[11] * w, b[12] * u + b[13] * v + b[14] * w
                    ea, eh, ec = abs(a) - b[3], abs(h) - b[4], abs(c) - b[5]
                    if worn > 0:                     # a boulder: the corner taken off by the water
                        m = worn; e = math.sqrt(max(ea + m, 0.) ** 2 + max(eh + m, 0.) ** 2 + max(ec + m, 0.) ** 2) + min(max(ea + m, max(eh + m, ec + m)), 0.) - m
                    else:
                        e = max(ea, max(eh, ec)); bed = math.sin(h * 9. + s + .8 * math.sin(a * 2.)); e += .022 * max(0., bed - .55) / .45   # beds and cracks across its faces
                    for k in range(7):
                        o = 15 + k * 4
                        e = max(e, b[o] * a + b[o + 1] * h + b[o + 2] * c - b[o + 3] + worn * .3)
                    if e < d[i, j, l]: d[i, j, l] = e


@njit(parallel=True, fastmath=True, cache=True)
def confine(d, keep, base, ceil, x0, y0, z0, vox):
    """Nothing rises on what is walked on (`keep`: how deep a point lies inside the rock's own cells); solid under `base`."""
    nx, ny, nz = d.shape
    for i in prange(nx):
        for l in range(nz):
            for j in range(ny):
                y = y0 + (j + .5) * vox; e = min(d[i, j, l], y - base[i, l]); k = math.floor(y / .37); r = .10 + .10 * math.sin(k * 5.1 + (x0 + i * vox) * 1.1) * math.cos(k * 2.3 + (z0 + l * vox) * 1.3)
                e = max(e, r - keep[i, l])
                if y < ceil[i, l]: e = max(e, ceil[i, l] - y)
                d[i, j, l] = e


@njit(parallel=True, fastmath=True, cache=True)
def wear(d, way, r, x0, y0, z0, vox):
    """Takes out the channel of an arm: open above its bed."""
    nx, ny, nz = d.shape
    for i in prange(nx):
        x = x0 + (i + .5) * vox
        for l in range(nz):
            z = z0 + (l + .5) * vox; best = 9.; bed = 0.
            for k in range(len(way) - 1):
                ax, ay, az = way[k]; bx, by, bz = way[k + 1]; ux, uz = bx - ax, bz - az; t = min(1., max(0., ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); e = math.hypot(x - ax - ux * t, z - az - uz * t)
                if e < best: best = e; bed = ay + (by - ay) * t
            if best > r * 2.2: continue
            wide = r * (1 + .25 * math.sin(x * 5.1 + z * 3.7)); floor = bed + .06 * math.sin(x * 7. + z * 5.)
            for j in range(ny):
                y = y0 + (j + .5) * vox; e = max(best - wide - .55 * max(0., y - floor - .25), floor - y)
                if -e > d[i, j, l]: d[i, j, l] = -e


@njit(parallel=True, cache=True)
def inside(ok, cap):
    """Distance from each column to the nearest one where no rock may stand, up to `cap` columns."""
    nx, nz = ok.shape; out = np.zeros((nx, nz), np.float32)
    for i in prange(nx):
        for l in range(nz):
            if not ok[i, l]: continue
            best = float(cap * cap)
            for a in range(-cap, cap + 1):
                for b in range(-cap, cap + 1):
                    if a * a + b * b < best and 0 <= i + a < nx and 0 <= l + b < nz and not ok[i + a, l + b]: best = a * a + b * b
            out[i, l] = math.sqrt(best)
    return out


def main():
    lay(); B = np.array(BLOCKS, np.float64); print('BLOCKS', len(B), (NX, NY, NZ), flush=True)
    d = np.full((NX, NY, NZ), .3, np.float32); carve(d, B, X0, Y0, Z0, VOX)
    xs, zs = X0 + (np.arange(NX) + .5) * VOX, Z0 + (np.arange(NZ) + .5) * VOX; ok = np.zeros((NX, NZ), bool); base = np.full((NX, NZ), -99., np.float32); ceil = np.full((NX, NZ), -99., np.float32)
    for i, x in enumerate(xs):
        for l, z in enumerate(zs):
            cx, cz = math.floor(x), math.floor(z); c = cell(cx, cz)
            if c is None: a, b = min(W - 1, max(0, cx)), min(H - 1, max(0, cz)); ok[i, l] = behind(x, z) or cell(a, b) in WET + WILD or soft(a, b); base[i, l] = ground(a, b) - 1.2 if ok[i, l] else -99; continue
            roof = ROOF[cz][cx] != '.'; ok[i, l] = c in WET + WILD or roof or soft(cx, cz); g = ground(cx, cz)
            if roof: ceil[i, l] = g + 1.95; base[i, l] = level(ROOF[cz][cx]) - .5
            elif ok[i, l]: base[i, l] = g - (1. if c in WET else .3)
            if c == '~': ok[i, l] = True             # the pool's stones: cut off below at the height of a step
            if 14 <= x < 18 and 16.5 < z < 17.5: ok[i, l] = False    # the canal's end is masonry
    keep = inside(ok, 6) * VOX
    # over the pool the rock ends where a foot can stand on it
    pool = np.array([[cell(math.floor(x), math.floor(z)) == '~' for z in zs] for x in xs]); lid = np.where(pool, -.42, 99.).astype(np.float32); ys = Y0 + (np.arange(NY) + .5) * VOX
    confine(d, keep.astype(np.float32), base, ceil, X0, Y0, Z0, VOX)
    np.maximum(d, (ys[None, :, None] - lid[:, None, :]).astype(np.float32), out=d)
    for way, r in ARMS: wear(d, np.array(way), r, X0, Y0, Z0, VOX)
    top = np.where((d < 0).any(1), ys[NY - 1 - np.argmax(d[:, ::-1] < 0, 1)], -99.).astype(np.float32)
    OUT.mkdir(parents=True, exist_ok=True); np.save(OUT / 'rock.npy', d); np.save(OUT / 'rock-top.npy', top)
    g0 = np.array([[min(ground(x + a, z + b) for a in (-1, 0, 1) for b in (-1, 0, 1)) for z in range(-5, H + 2)] for x in range(-2, W + 2)], np.float32); np.save(OUT / 'rock-under.npy', g0[np.floor(xs).astype(int)[:, None] + 2, np.floor(zs).astype(int)[None] + 5] - .6); print('ROCK', round(float((d < 0).mean()), 3), 'solid', flush=True)


if __name__ == '__main__': main()
