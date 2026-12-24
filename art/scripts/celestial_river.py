"""The river of El asedio de la Torre Celestial, run over the rock of celestial_rock.py until it settles.

    python -B art/scripts/celestial_rock.py && python -B art/scripts/celestial_river.py
        -> apps/web/public/assets/models/environment/celestial_river.bin    (read by apps/web/src/app/render/art/river-model.ts)
           test-results/castle/wet.npy                                      (where the rock is wet, for celestial_crags.py)

System Python with numpy and numba. A shallow-water run finds where the water stands and how it flows; then threads of water are followed
down it: they leave a lip with the speed they have, fall, strike the ledges, scatter and run on. What the game draws are those threads,
each point with the time the water takes to reach it, how white it is and how much light gets to it.
"""
import json
import math
import sys

import numpy as np
from numba import njit, prange

from celestial_rock import MAP, OUT, ROOT, ROWS, VOX, X0, Z0, cell, ground

BIN = ROOT / 'apps/web/public/assets/models/environment/celestial_river.bin'
XA, XB, ZA, ZB = 9.5, 27.5, -3.6, 38.4               # the part of the board it runs through
G, DT, MANNING, INFLOW = 5.2, .012, .035, .6       # gravity as cascade.ts has it, a step, roughness of the bed, water a second
R = np.random.default_rng(3)


def bed():
    """Ground under the water, column by column; 99 where water may not go."""
    top = np.load(OUT / 'rock-top.npy'); i0, i1, k0, k1 = (int(round((v - o) / VOX)) for v, o in ((XA, X0), (XB, X0), (ZA, Z0), (ZB, Z0))); top = top[i0:i1, k0:k1].copy(); b = np.full(top.shape, 99., np.float32)
    for i in range(b.shape[0]):
        x = XA + (i + .5) * VOX
        for k in range(b.shape[1]):
            z = ZA + (k + .5) * VOX; cx, cz = math.floor(x), math.floor(z); c = cell(cx, cz); t = top[i, k]
            if 16.4 <= z < 23.42 and 14 <= x < 18: b[i, k] = 4.45 if 14.2 < x < 17.8 else 99; continue     # the aqueduct over the hall and its lip
            if c == '~': b[i, k] = max(t, -.84 + .05 * math.sin(x * 3.1 + z * 2.3))
            elif c is None or c in 'w|oY&': b[i, k] = t if t > -50 else 99
            if z >= 23.42 and min(math.hypot(x - 13.3, z - 22.85), math.hypot(x - 18.7, z - 22.85)) < .95: b[i, k] = 99   # round the gate's turrets, not through them
            if 14.9 < x < 17.1 and 23.42 <= z < 24: b[i, k] = -.8                                       # the steps to the gate, under the curtain
    return b


@njit(parallel=True, fastmath=True, cache=True)
def run(b, d, qx, qz, src, rate, steps, l, dt, g, n):
    nx, nz = b.shape; e = np.empty_like(d); k0 = g * dt / l; fr = g * dt * n * n
    for s in range(steps):
        for i in prange(nx):
            for k in range(nz): e[i, k] = b[i, k] + d[i, k]
        for i in prange(nx):
            for k in range(nz):
                if d[i, k] == 0. and (i + 1 == nx or d[i + 1, k] == 0.) and (k + 1 == nz or d[i, k + 1] == 0.): qx[i, k] = qz[i, k] = 0.; continue
                if i + 1 < nx:
                    h = max(e[i, k], e[i + 1, k]) - max(b[i, k], b[i + 1, k])
                    if h > 1e-3: q = qx[i, k]; q = (q - k0 * h * (e[i + 1, k] - e[i, k])) / (1 + fr * abs(q) / h ** 2.333); m = h * 3.2; qx[i, k] = max(-m, min(m, q))
                    else: qx[i, k] = 0.
                if k + 1 < nz:
                    h = max(e[i, k], e[i, k + 1]) - max(b[i, k], b[i, k + 1])
                    if h > 1e-3: q = qz[i, k]; q = (q - k0 * h * (e[i, k + 1] - e[i, k])) / (1 + fr * abs(q) / h ** 2.333); m = h * 3.2; qz[i, k] = max(-m, min(m, q))
                    else: qz[i, k] = 0.
        for i in prange(nx):                        # never more out of a column than it holds
            for k in range(nz):
                if d[i, k] == 0.: e[i, k] = 1.; continue
                out = (max(qx[i, k], 0.) + max(qz[i, k], 0.) + (max(-qx[i - 1, k], 0.) if i else 0.) + (max(-qz[i, k - 1], 0.) if k else 0.)) * dt / l
                e[i, k] = min(1., d[i, k] / out) if out > 1e-9 else 1.
        for i in prange(nx):
            for k in range(nz):
                if b[i, k] > 90.: continue
                f = 0.
                if i + 1 < nx: f -= qx[i, k] * (e[i, k] if qx[i, k] > 0 else e[i + 1, k])
                if i: f += qx[i - 1, k] * (e[i - 1, k] if qx[i - 1, k] > 0 else e[i, k])
                if k + 1 < nz: f -= qz[i, k] * (e[i, k] if qz[i, k] > 0 else e[i, k + 1])
                if k: f += qz[i, k - 1] * (e[i, k - 1] if qz[i, k - 1] > 0 else e[i, k])
                d[i, k] = max(0., d[i, k] + f * dt / l + (rate * dt if src[i, k] else 0.))
        for i in prange(nx): d[i, nz - 1] = 0.; d[i, nz - 2] *= .5


@njit(cache=True)
def pick(a, x, z):
    """Between the four columns round a point."""
    nx, nz = a.shape; u, v = min(max(x, 0.), nx - 1.001), min(max(z, 0.), nz - 1.001); i, k = int(u), int(v); f, h = u - i, v - k
    return (a[i, k] * (1 - f) + a[i + 1, k] * f) * (1 - h) + (a[i, k + 1] * (1 - f) + a[i + 1, k + 1] * f) * h


@njit(cache=True)
def level_at(e, x, z):
    """The water's height at a point, from the columns round it that are no wall; 1000 inside one."""
    nx, nz = e.shape; u, v = min(max(x, 0.), nx - 1.001), min(max(z, 0.), nz - 1.001); i, k = int(u), int(v); f, h = u - i, v - k; s = t = 0.
    for a in (0, 1):
        for c in (0, 1):
            w = (f if a else 1 - f) * (h if c else 1 - h)
            if e[i + a, k + c] < 80.: s += e[i + a, k + c] * w; t += w
    return s / t if t > .05 else 1000.


@njit(cache=True)
def thread(e, d, u, w, x, z, life, warm, seed, l, g, out):
    """Follows one thread of water; writes (x, y, z, time, foam, airborne) along it. Returns how many points, and the blows it struck."""
    np.random.seed(seed); dt = .02; y = level_at(e, x, z); vx, vy, vz = pick(u, x, z), 0., pick(w, x, z); foam = 0.; air = False; n = 0; last = -1.; t = 0.; px = py = pz = 1e9; hits = 0
    drift = np.random.normal(0, .12)
    if y > 900.: return 0, 0
    while t < life + warm and n < len(out) - 1:
        t += dt
        if not air:
            fu, fw = pick(u, x, z), pick(w, x, z); k = min(1., dt * 7); vx += (fu - vx) * k; vz += (fw - vz) * k
            x += (vx - vz * drift * .3) * dt / l; z += (vz + vx * drift * .3) * dt / l; h = level_at(e, x, z)
            if h > 900.: break
            if h < y - .05 - .5 * dt: air = True; vy = -.2; s = math.hypot(vx, vz); c = min(1., .62 / max(s, .01)); vx *= c; vz *= c
            else:
                foam += min(.5, max(0., (y - h) / dt - .5) * .5) * dt * 3 + max(0., math.hypot(vx, vz) - 1.5) * dt * .5; y = h
            foam *= math.exp(-dt / (1.5 if math.hypot(vx, vz) > .8 else .9))
        else:
            vy -= g * dt; x += vx * dt / l; z += vz * dt / l; y += vy * dt; foam += (.5 - foam) * dt * 1.1; h = level_at(e, x, z)
            if y <= h:
                if h - y > .5 and vy > -2.5 or h > y + 1.2: x -= 2 * vx * dt / l; z -= 2 * vz * dt / l; vx *= -.2; vz *= -.2; y += .0   # against a face: down it
                else:
                    b = -vy; foam = min(1., foam + b * .22); s = np.random.normal(0, .16) * b; c = np.random.normal(0, .1) * b
                    if b > 1. and np.random.random() < .55: vy = b * np.random.uniform(.1, .32); vx = vx * .75 + s; vz = vz * .75 + abs(c) * .6; y = h + .01
                    else: air = False; y = h; vx = vx * .5 + s; vz = vz * .5 + c
                    hits += 1
        if d[min(max(int(x), 0), d.shape[0] - 1), min(max(int(z), 0), d.shape[1] - 1)] < .004 and not air: break
        if z >= e.shape[1] - 3 or x < 2 or x > e.shape[0] - 3: break
        if t > warm:
            q = ((x - px) * l) ** 2 + (y - py) ** 2 + ((z - pz) * l) ** 2; step = .2 if air else .24
            if q > step * step: out[n, 0] = x; out[n, 1] = y; out[n, 2] = z; out[n, 3] = t - warm; out[n, 4] = foam; out[n, 5] = air; n += 1; px, py, pz = x, y, z
    return n, hits


@njit(cache=True)
def lay(e, d, u, w, seeds, x0, y0, z0, l, g, pts, runs):
    """Threads from every seed, kept only where the ones before leave room: thick in the falls, single streaks on the flat."""
    c = .17; occ = np.zeros((int(e.shape[0] * l / c) + 2, int(27 / c), int(e.shape[1] * l / c) + 2), np.int8); buf = np.zeros((400, 6)); n = m = 0
    for s in range(len(seeds)):
        k, _ = thread(e, d, u, w, seeds[s, 0], seeds[s, 1], seeds[s, 2], 1.6, s * 7 + 1, l, g, buf); a = 0
        while a < k:
            b = a
            while b < k:
                p = buf[b]; foam, air = p[4], p[5] > 0; cap = 4 if air else 3 if foam > .45 else 2
                if (foam < .1 and not air) or occ[int(p[0] * l / c), int((p[1] - y0) / c), int(p[2] * l / c)] >= cap: break
                b += 1
            if b - a >= 5:
                if n + b - a >= len(pts) or m >= len(runs) - 1: return n, m
                for q in range(a, b):
                    p = buf[q]; pts[n] = p; n += 1; occ[int(p[0] * l / c), int((p[1] - y0) / c), int(p[2] * l / c)] += 1
                m += 1; runs[m] = n
            a = max(b, a) + 1
    return n, m


@njit(cache=True)
def blows(e, d, u, w, seeds, l, g, out):
    """Where the water strikes and how hard: from there the drops and the mist come."""
    buf = np.zeros((400, 6)); n = 0
    for s in range(len(seeds)):
        k, hits = thread(e, d, u, w, seeds[s, 0], seeds[s, 1], 4., .1, s * 13 + 5, l, g, buf); fell = 0.
        for q in range(1, k):
            if buf[q - 1, 5] > 0: fell += buf[q - 1, 1] - buf[q, 1]
            if buf[q - 1, 5] > 0 and buf[q, 5] == 0:
                if fell > .35 and n < len(out): out[n, 0] = buf[q, 0]; out[n, 1] = buf[q, 1]; out[n, 2] = buf[q, 2]; out[n, 3] = math.sqrt(2 * g * fell); n += 1
                fell = 0.
    return n


def blur(a, n=1):
    for _ in range(n):
        for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 1, 'edge'), (.25, .5, .25), 'valid'), ax, a)
    return a


def main():
    b = bed().astype(np.float64); nx, nz = b.shape; xs, zs = XA + (np.arange(nx) + .5) * VOX, ZA + (np.arange(nz) + .5) * VOX; X, Z = np.meshgrid(xs, zs, indexing='ij')
    src = (np.abs(X - 16) < 1.1) & (Z < -2.7) & (Z > -3.2); b[(np.abs(X - 16) < 1.5) & (Z < -2.2)] = np.minimum(b[(np.abs(X - 16) < 1.5) & (Z < -2.2)], 18.9); b[Z < -3.3] = 99
    d = np.zeros_like(b); rest = np.full_like(b, -99)
    for z0, z1, h in ((-.2, 2.6, 14.9), (4.4, 7.5, 9.5), (9, 23.4, 4.58), (23.5, 30, -.56), (31, 34, -2.1)): rest[(Z >= z0) & (Z < z1)] = h
    d = np.clip(np.where((X > 10.5) & (X < 26.9), rest, -99) - b, 0, .6); d[(Z < 23.4) & ((X < 14) | (X > 18))] = 0; qx, qz = np.zeros_like(b), np.zeros_like(b)
    import time; t0 = time.time(); run(b, d, qx, qz, src, INFLOW / (src.sum() * VOX * VOX), int(28 / DT), VOX, DT, G, MANNING); print('RUN', round(time.time() - t0, 1), 's', flush=True)
    e = b + d; wet = d > .012; h = np.maximum(d, .03); u = np.where(wet, (qx + np.roll(qx, 1, 0)) * .5 / h, 0); w = np.where(wet, (qz + np.roll(qz, 1, 1)) * .5 / h, 0); sp = np.hypot(u, w); c = np.minimum(1, 2.6 / np.maximum(sp, 1e-6)); u *= c; w *= c
    at = lambda x, z: (int((x - XA) / VOX), int((z - ZA) / VOX))
    for n, x, z in (('basin', 16, 2), ('gorge', 15.5, 6.5), ('canal', 16, 12), ('aqueduct', 16, 20), ('pool', 16, 25.8), ('pool right', 23, 25.2), ('outlet', 22, 28.5), ('river', 23, 32.5)): i, k = at(x, z); print(f'{n:11}', 'level', e[i, k].round(2), 'depth', d[i, k].round(2), 'speed', np.hypot(u, w)[i, k].round(2))
    print('FLOW', [(z, round(float(np.where(np.abs(qz[:, at(16, z)[1]]) < 9, qz[:, at(16, z)[1]], 0).sum() * VOX), 2)) for z in (1, 6, 12, 20, 24, 28, 32, 36)])
    np.savez_compressed(OUT / 'river.npz', b=b, d=d, u=u, w=w); np.save(OUT / 'wet.npy', np.stack([np.where(wet, e, -99), d]))


def write():
    f = np.load(OUT / 'river.npz'); b, d, u, w = (f[k].astype(np.float64) for k in 'bduw'); nx, nz = b.shape; e = np.where(b > 90, 90, b + d); xs, zs = XA + (np.arange(nx) + .5) * VOX, ZA + (np.arange(nz) + .5) * VOX; X, Z = np.meshgrid(xs, zs, indexing='ij'); wet = d > .012
    # ---- the threads: sought first where the bed is steep and the water quick
    gx, gz = np.gradient(np.where(b > 90, np.nan, e), VOX); steep = np.nan_to_num(np.hypot(gx, gz)); sp = np.hypot(u, w); like = np.where(wet, .05 + np.clip(steep, 0, 3) * .8 + sp * .5, 0).ravel(); like /= like.sum()
    n = 26000; pick_ = R.choice(len(like), n, p=like); seeds = np.stack([pick_ // nz + R.random(n), pick_ % nz + R.random(n), R.uniform(.7, 2.6, n)], 1)
    pts, runs = np.zeros((90000, 6)), np.zeros(9000, np.int64); n, m = lay(e, d, u, w, seeds, 0, -5., 0, VOX, G, pts, runs); pts, runs = pts[:n], runs[:m + 1]; P = np.stack([XA + (pts[:, 0] + .5) * VOX, pts[:, 1], ZA + (pts[:, 2] + .5) * VOX], 1)
    order = R.permutation(m); lens = np.diff(runs); idx = np.concatenate([np.arange(runs[k], runs[k + 1]) for k in order]); P, pts, lens = P[idx], pts[idx], lens[order]
    # light through the water: what lies between each point and the sky before the castle
    c = .15; N = (int((XB - XA) / c) + 2, int(27 / c), int((ZB - ZA) / c) + 2); o = np.array([XA, -5., ZA]); dens = np.zeros(N, np.float32); np.add.at(dens, tuple(((P - o) / c).astype(int).clip(0, np.array(N) - 1).T), 1)
    for ax in range(3): q = np.swapaxes(dens, 0, ax); r = q.copy(); r[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25; dens = np.swapaxes(r, 0, ax)
    way = np.array([.25, .72, .64]); shade = sum(dens[tuple(((P + way * t - o) / c).astype(int).clip(0, np.array(N) - 1).T)] for t in (.2, .36, .54, .75, 1., 1.3)); light = np.exp(-shade * .16); print('LIGHT', np.percentile(light, (5, 25, 50, 75, 95)).round(2))
    # ---- where it strikes
    s = R.choice(len(like), 2600, p=like); hit = np.zeros((9000, 4)); k = blows(e, d, u, w, np.stack([s // nz + .5, s % nz + .5], 1).astype(np.float64), VOX, G, hit); hit = hit[:k]; hit = hit[R.choice(k, min(k, 1100), False, hit[:, 3] ** 1.5 / (hit[:, 3] ** 1.5).sum())]
    H = np.stack([XA + (hit[:, 0] + .5) * VOX, hit[:, 1], ZA + (hit[:, 2] + .5) * VOX, hit[:, 3]], 1)
    # ---- the standing water: level, depth, current and foam on a grid of two columns
    foam = np.zeros_like(b); far, runs2 = np.zeros((400000, 6)), np.zeros(20000, np.int64); s = R.choice(len(like), 9000, p=np.where(wet, 1, 0).ravel() / wet.sum()); cnt = np.zeros_like(b); buf = np.zeros((400, 6))
    for q in range(len(s)):
        k_, _ = thread(e, d, u, w, float(s[q] // nz), float(s[q] % nz), 2., .5, q, VOX, G, buf); g_ = buf[:k_]; g_ = g_[g_[:, 5] == 0]; i, k = g_[:, 0].astype(int).clip(0, nx - 1), g_[:, 2].astype(int).clip(0, nz - 1); np.add.at(foam, (i, k), g_[:, 4]); np.add.at(cnt, (i, k), 1)
    foam = blur(foam, 5) / np.maximum(blur(cnt, 5), .05); foam = np.clip(foam * 1.5 + np.clip(sp - .9, 0, 1) * .25, 0, 1) * wet; foam = blur(foam, 1); print('FOAM', np.percentile(foam[wet], (25, 50, 75, 95)).round(2))
    for _ in range(14):                              # the level runs on a little under its banks, so the rock meets it and not its edge
        dry = ~wet if _ == 0 else np.isnan(L); L = np.where(dry, np.nan, e if _ == 0 else L); s_ = np.pad(L, 1, constant_values=np.nan); near = np.stack([s_[1 + a:nx + 1 + a, 1 + k:nz + 1 + k] for a in (-1, 0, 1) for k in (-1, 0, 1)])
        with np.errstate(all='ignore'): L = np.where(np.isnan(L), np.nanmin(np.where(np.isnan(near), 99, near), 0), L); L[L > 90] = np.nan
    M = blur(np.where(np.isnan(L), 0, L) * ~np.isnan(L), 2) / np.maximum(blur((~np.isnan(L)).astype(float), 2), 1e-3); L = np.where(np.isnan(L) | (steep > 1.5), L, M)
    walked = np.array([[cell(math.floor(x), math.floor(z)) == '~' for z in zs] for x in xs]); L = np.where(walked & ~np.isnan(L), np.clip(L, -.57, -.53), L); duct = (Z > 16.8) & (Z < 23.42); L = np.where(duct, np.minimum(L, 4.58), L)
    g2 = lambda a: a[::2, ::2]; lv = g2(L); ok = ~np.isnan(lv); gx, gz = np.gradient(np.where(ok, lv, 0), VOX * 2); still = np.clip(1.6 - np.hypot(gx, gz) * .8, 0, 1) * ok
    q16 = lambda a, lo, hi: np.round(np.clip((a - lo) / (hi - lo), 0, 1) * 65535).astype('<u2'); q8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype(np.uint8); lo, hi = [XA, -5., ZA], [XB, 22., ZB]
    parts = {'points': np.stack([q16(P[:, k], lo[k], hi[k]) for k in range(3)] + [q16(pts[:, 3], 0, 8)], 1), 'look': np.stack([q8(pts[:, 4]), q8(light), q8(pts[:, 5]), q8(R.random(len(P)))], 1), 'lengths': lens.astype('<u2'),
        'blows': np.stack([q16(H[:, k], lo[k], hi[k]) for k in range(3)] + [q16(H[:, 3], 0, 10)], 1), 'level': q16(np.where(ok, lv, -5), -5, 22), 'water': np.stack([q8(g2(d) / .8), q8(g2(foam)), q8(still), q8(g2(u) / 5 + .5), q8(g2(w) / 5 + .5), q8(g2(wet).astype(float))], -1)}
    head = {'lo': lo, 'hi': hi, 'grid': [lv.shape[0], lv.shape[1], VOX * 2, VOX / 2], 'plan': '|'.join(MAP['rows']), 'parts': {}}; at = 0
    for k, a in parts.items(): head['parts'][k] = [at, int(a.size)]; at += (a.nbytes + 3) // 4 * 4
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    BIN.write_bytes(np.uint32(len(j)).astype('<u4').tobytes() + j + b''.join(a.tobytes() + b'\0' * (-a.nbytes % 4) for a in parts.values()))
    print('THREADS', len(lens), 'points', len(P), 'blows', len(H), 'airborne', round(float(pts[:, 5].mean()), 2), 'file', BIN.stat().st_size, flush=True)


if __name__ == '__main__':
    if '--threads' not in sys.argv: main()
    write()
