"""Mission 6, first map: the caldera as one work, cut from its plan (caldera_plan.py).
    python art/scripts/caldera/caldera.py
Writes environment/caldera_threshold.glb, textures/caldera/caldera_threshold-flow.webp and apps/web/src/app/render/art/caldera_threshold.json."""
import sys
import time

from ground import *
from caldera_plan import threshold

NAME = 'caldera_threshold'
IRON, RUST, STEEL, OAK, PALE = np.array((1., 1., 1.)), np.array((1.25, .95, .8)), np.array((1.7, 1.7, 1.75)), np.array((1.15, 1.1, 1.05)), np.array((1.5, 1.5, 1.45))
LAVA, HIGH = -3.5, 3.
CRATERS = ((47.6, 9.5, 4.6, 6.2), (46.5, 25.5, 2.6, 3.4), (-5.2, 25., 2.7, 3.6), (17.6, 35.5, 5.2, 7.5))  # what burns beyond the quarry: middle, half widths


def build():
    clock = time.time(); g = Ground(threshold()); h = Hew(7); cut_ = Cut(h); r = np.random.default_rng(21)
    polys = [p for p in g.split(lattice(g.x0, g.z0, g.x0 + g.W, g.z0 + g.H, .60, 3)) if -10.5 < p[:, 0].mean() < g.w + 10.5 and -10.5 < p[:, 1].mean() < g.h + 10.5]; own = g.owners(polys); n = len(polys); C = np.array([p.mean(0) for p in polys]); X, Z = C.T
    height, zone, isfloor, o, jj, ii, size = g.sort(own, n)
    kind = np.array([g.at(g.kind, x, z, ' ') for x, z in C]); stairs = isfloor & (kind == 's')
    d_floor, d_lava = g.near(g.fx, g.fz, X, Z), g.near(g.lx, g.lz, X, Z); crater = np.min([np.hypot((X - a) / c, (Z - b) / d) for a, b, c, d in CRATERS], 0)
    base = np.array([(g.fl / ((g.fx - x) ** 2 + (g.fz - z) ** 2 + .2) ** 2).sum() / (1 / ((g.fx - x) ** 2 + (g.fz - z) ** 2 + .2) ** 2).sum() for x, z in C]); low, mid, fine = (np.array([fbm(x * f, z * f, 1.5, s, 0, 3, False) for x, z in C]) for f, s in ((.13, 41), (.42, 42), (1.1, 43)))
    top = np.empty(n); slot = np.array(['basalt'] * n, object); mask = np.zeros(n); tilt = np.zeros((n, 2)); d_board = np.maximum(np.maximum(-X, X - g.w), np.maximum(np.maximum(-Z, Z - g.h), 0))
    for i in range(n):
        x, z = C[i]
        if isfloor[i]:
            top[i] = height[i] + min(.010, r.normal(-.022, .022)) - (.10 if stairs[i] else 0); mask[i] = {'h': .75, 'x': .35, 'q': .0, 'u': .12, 'l': .1}.get(zone[i], .2)
            if 36.9 < x < 40.1 and 21.8 < z < 25.1: top[i] -= 1.1 + r.uniform(0, .5)  # the shaft under the lift
            if kind[i] == 'P': top[i] = height[i] + r.uniform(.9, 1.9) * (1 - .7 * min(1, math.hypot(x % 1 - .5, z % 1 - .5) * 1.6)); tilt[i] = r.normal(0, .16, 2)
            continue
        out = d_floor[i] - .6; rise = base[i] + .75 + 1.5 * (low[i] + .55) + 1.7 * mid[i] + 1.1 * fine[i] + min(out, 5) * .55 + max(0, out - 1.5) * .35 * (1 + low[i]); tilt[i] = r.normal(0, .10, 2)
        if kind[i] == '%' or crater[i] < 1:
            bank = min(g.near(g.wx, g.wz, x, z)[0] - .55, d_floor[i] - .6) if kind[i] == '%' else (1 - crater[i]) * 3.2; stack = mid[i] + .7 * fine[i]
            top[i] = LAVA + (r.uniform(.2, 1.5) if bank < .28 else r.uniform(-.1, .5) if bank < .55 else -1.4); slot[i] = 'scoria' if r.random() < .6 else 'basalt'
            if stack > .34 and bank > .9 and not 26 < x < 32: top[i] = LAVA + .3 + (stack - .34) * 7 + r.uniform(0, .5)
            continue
        lip = np.clip((crater[i] - 1) / .5, 0, 1); rise = min(rise, LAVA + 1.2 + lip * 9)
        if d_lava[i] < 1.3 and d_floor[i] > 1.4: rise = min(rise, base[i] + 1.0 + mid[i] * 3)
        rise = min(rise, base[i] + 5.2); 
        if X[i] > 39.4 and 2 < z < 19: rise = min(rise, base[i] + .45 + .8 * fine[i])  # beyond the ledge one sees the other crater
        top[i] = max(rise, base[i] + .35 + r.uniform(0, .3)); mask[i] = np.clip(.35 + low[i], .05, .8); slot[i] = 'obsidian' if low[i] * .6 + fine[i] > .30 else 'scoria' if d_lava[i] < .9 and r.random() < .3 else 'basalt'
    tone = r.uniform(.78, 1.22, n)[:, None] * (1 + r.normal(0, .025, (n, 3))); trod = {'h': (1.20, 1.23, 1.28), 'x': (1.48, 1.36, 1.20), 'q': (.96, 1.02, 1.06), 'u': (1.40, 1.30, 1.16), 'l': (1.36, 1.28, 1.16)}
    for i in range(n): tone[i] *= np.array(trod.get(zone[i], (1.2, 1.2, 1.2))) if isfloor[i] else (.66 + .18 * mid[i]) * (np.array((1.12, .98, .9)) if d_lava[i] < 2.2 or crater[i] < 1.6 else np.ones(3))  # feet and brooms keep a floor paler than the living rock
    vein = np.abs(np.array([fbm(x * .21, z * .21, 4., 47, 0, 3, False) for x, z in C])) < .013; tone[vein & ~isfloor] *= (.95, 1.6, 1.4)  # copper, gone green
    # ---- dressed floors: great flags laid over the columns wherever people stood and worked
    over = lattice(20, 0, 42, 29, .98, 9, .36) + lattice(8, 1, 21, 8.4, .92, 10, .36); flags = []
    for p in over:
        q = np.concatenate([p, (p + np.roll(p, -1, 0)) / 2, [p.mean(0)]]); lv = [g.at(g.lv, *a) if g.at(g.walk, *a, False) and g.at(g.kind, *a) not in 'sP' and g.at(g.zone, *a) in 'ul' else None for a in q]
        if None not in lv and len(set(lv)) == 1 and r.random() < .93: flags.append((p, lv[0]))
    laid = g.owners([p for p, _ in flags]); hid = np.bincount(o, weights=(laid[jj, ii] >= 0), minlength=n) / np.maximum(size, 1)
    top[(hid > .02) & isfloor] -= .07
    for p, lv in flags:
        lo = np.full(len(p), lv - .16); cut_.column('dressed', p, lv + r.uniform(-.012, .010), lo, r.uniform(.95, 1.4) * np.array((1.05, 1, .93)), r.uniform(.02, .3), r.normal(0, .004, 2), .014, .028, beds=False)
    folds = ~isfloor & (kind != '%') & (crater >= 1); H = cut_.stand(g, polys, own, C, top, slot, tone, mask, tilt, isfloor, folds, d_board > 4, LAVA)
    cut_.done(); print('columns', n, len(flags), f'{time.time() - clock:.0f} s', flush=True)
    dress(g, h, r, top, C, isfloor, kind, base)
    # ---- the lava: a sheet with its banks raised, and the way it runs
    k = 4; field_ = H[::STEP // k, ::STEP // k] < LAVA + .02; op = np.zeros_like(field_); zz, xx = np.mgrid[0:op.shape[0], 0:op.shape[1]] / k + (g.z0 if g.z0 == g.x0 else 0) + .5 / k
    deep = np.min([np.hypot((xx - a) / c, (zz - b) / d) for a, b, c, d in CRATERS], 0) < 1.05; inside = np.zeros_like(op); a = g.m * k; inside[a:a + g.h * k, a:a + g.w * k] = np.repeat(np.repeat(g.lava, k, 0), k, 1); op = field_ & (deep | grown(inside, 3))
    src = (np.hypot(xx - 35, zz - 8.4) < 1.2) | (np.hypot(xx - 47.6, zz - 4) < 1.5) | (np.hypot(xx - 46.5, zz - 23) < 1) | (np.hypot(xx + 5.2, zz - 22) < 1); snk = (zz > 40) | (np.hypot(xx - 47.6, zz - 15) < 1.5) | (np.hypot(xx - 46.5, zz - 28) < 1) | (np.hypot(xx + 5.2, zz - 28) < 1)
    V = flow(op, k, src, snk); V[..., :2] = blur(V[..., :2], .8); d = V[..., 3]; img = np.dstack([V[..., 0] * .5 + .5, V[..., 1] * .5 + .5, V[..., 2], np.clip(d / 4, 0, 1)]); Image.fromarray((img * 255).round().astype(np.uint8), 'RGBA').save(OUT / f'{NAME}-flow.webp', lossless=True, exact=True)
    wide = grown(op, 3); dd = np.where(op, d, 0); Y = LAVA + .16 * np.exp(-dd / .28) + .05 * np.exp(-dd / .9) + np.array([fbm(a * .5, b * .5, 0, 9, 0, 3, False) for a, b in zip(xx.ravel(), zz.ravel())]).reshape(xx.shape) * .07
    i = np.arange(op.size).reshape(op.shape); q = wide[:-1, :-1] & wide[1:, :-1] & wide[:-1, 1:] & wide[1:, 1:]; a, b, c, e = i[:-1, :-1][q], i[1:, :-1][q], i[1:, 1:][q], i[:-1, 1:][q]; P = np.dstack([xx, Y, zz]); N = unit(np.dstack([-np.gradient(Y, axis=1) * k, np.ones_like(Y), -np.gradient(Y, axis=0) * k]))
    use, inv = np.unique(np.concatenate([np.column_stack([a, b, c]), np.column_stack([a, c, e])]), return_inverse=True); h.add('lava', P.reshape(-1, 3)[use], N.reshape(-1, 3)[use], inv.reshape(-1, 3), 1.)
    fall(h, r)
    h.write(NAME); (ROOT / f'apps/web/src/app/render/art/{NAME}.json').write_text(json.dumps(dict(rows=[''.join(q) for q in g.p.rows], flow=[g.x0, g.z0, op.shape[1] / k, op.shape[0] / k], lamps=h.lamps, fires=h.fires, smoke=h.smoke, lift=h.lift), separators=(',', ':')) + '\n', encoding='utf8'); print(f'{time.time() - clock:.0f} s')


def grown(a, k):
    for _ in range(k): b = a.copy(); b[1:] |= a[:-1]; b[:-1] |= a[1:]; b[:, 1:] |= a[:, :-1]; b[:, :-1] |= a[:, 1:]; a = b
    return a


def fall(h, r):
    """Lava out of the cliff's mouth: a sheet that bends over the lip and breaks into the lake."""
    for x, w, seed in ((34.7, 1.15, 1), (36.05, .42, 2)):
        t = np.linspace(0, 1, 26); s = np.linspace(-1, 1, 13); y = np.interp(t, (0, .16, 1), (-.55, -.62, LAVA + .02)); z = 7.35 + .75 * np.minimum(1, t * 4) ** .8 + .22 * t; P = np.array([[(x + b * w * (.72 + .34 * a) + .09 * fbm(b * 2, a * 3, 1, seed, 0, 3, False), y0 + .03 * math.cos(b * 9), z0 + .16 * (1 - b * b) + .12 * fbm(b * 3, a * 1.6, 4, seed, 0, 3, False)) for b in s] for a, y0, z0 in zip(t, y, z)])
        h.grid('lava', P, 1., mask=np.repeat(np.linspace(.5, 1, 26), 13)); h.lamps.append((x, -1.6, 8.9, '#ff6a22', 5., 6.))


# ================================================================== what was built, what was left, what grew
def dress(g, h, r, top, C, isfloor, kind, base):
    ash(g, h); flights(g, h, r); bridge(g, h, r); arches(g, h, r); rails(g, h, r); railings(g, h, r); lift(g, h, r); cooling(g, h, r); chimneys(g, h, r); crystals(g, h, r, C, top, isfloor, kind, base); scree(g, h, r); litter(g, h)


def ash(g, h):
    """Ash that has drifted over the floors: it fills the joints and buries a column here and there, never so deep that it hides the ground."""
    k = 8
    for z in range(g.h):
        for x in range(g.w):
            if not g.walk[z, x] or g.zone[z, x] not in 'hx' or g.kind[z, x] == 's' or x > 32: continue
            deep = 1. if g.zone[z, x] == 'h' else .55; e = np.linspace(0, 1, k + 1); X, Z = np.meshgrid(x + e, z + e); edge = np.ones_like(X)
            for dx, dz, m in ((-1, 0, X - x), (1, 0, x + 1 - X), (0, -1, Z - z), (0, 1, z + 1 - Z)):
                if not (0 <= x + dx < g.w and 0 <= z + dz < g.h) or not g.walk[z + dz, x + dx] and g.kind[z + dz, x + dx] != '#' or g.walk[z + dz, x + dx] and g.lv[z + dz, x + dx] != g.lv[z, x]: edge = np.minimum(edge, m * 2.2)
            Y = np.array([fbm(a * .55, b * .55, 2, 31, 0, 4, False) * .11 + fbm(a * 2.6, b * 2.6, 2, 32, 0, 3, False) * .018 for a, b in zip(X.ravel(), Z.ravel())]).reshape(X.shape); Y = g.lv[z, x] + np.minimum(-.062 + .05 * deep + Y * (.5 + .5 * deep), .016) - .09 * (1 - np.clip(edge, 0, 1))
            h.grid('ash', np.dstack([X, Y, Z]), 1.)


def flights(g, h, r):
    """Five treads to a cell, each of one to three stones with a worn front."""
    for z in range(g.h):
        for x in range(g.w):
            if g.kind[z, x] != 's': continue
            dx, dz = g.slope(x, z); d, s = np.array((dx, 0, dz), float), np.array((-dz, 0, dx), float); at = np.array((x + .5, g.lv[z, x], z + .5))
            for i in range(5):
                cuts = np.sort(np.r_[-.53, r.uniform(-.25, .25, r.integers(0, 2)), .53]); y = (i + 1) * .2
                for a, b in zip(cuts, cuts[1:]): f = r.uniform(-.02, .025); h.block('dressed', at + d * (-.5 + (i + .62) * .2 + f / 2) + s * (a + b) / 2 + UP * (y / 2 - .03 + r.uniform(-.008, .004)), (b - a - .012, y + .06, .30 - f), (s, UP, np.cross(s, UP)), r.uniform(.8, 1.2), .028, .012, mask=r.uniform(0, .3))


def bridge(g, h, r):
    """Nine cells of oak hung over the lava from four pylons cut out of the cliff: chains as thick as an arm, planks of every width, some
    split, some gone; the rail is whole on neither side."""
    x0, x1, z0, z1, y = 28., 30., 8.85, 18.15, HIGH; sagy = lambda z: -.05 * math.sin(math.pi * np.clip((z - z0) / (z1 - z0), 0, 1)); tops = {}
    for sx, x in ((-1, 27.42), (1, 30.58)):
        for end, z in ((0, 8.45), (1, 18.5)):
            h.rnd = np.random.default_rng(int(x * 10 + z)); f = None; t = 3.05 + (.0 if (sx > 0) ^ end else .28); yy = y - .3; k = 0; w = .78
            while yy < y + t - .02:  # drums of basalt, each drawn in a little and turned a little
                hh = min(h.rnd.uniform(.42, .62), y + t - yy); a = h.rnd.normal(0, .035); w2 = .80 - .30 * (yy - y) / t + (.10 if k % 3 == 0 else 0); B = (np.array((math.cos(a), 0, math.sin(a))), UP, np.array((-math.sin(a), 0, math.cos(a)))); h.block('dressed', (x, yy + hh / 2, z), (w2, hh - .014, w2 * .94), B, h.rnd.uniform(.85, 1.25), .05, .018, mask=.15, fold=f)
                if k % 3 == 0: h.block('iron', (x, yy + hh * .5, z), (w2 + .05, .09, w2 * .94 + .05), B, RUST, .012, fold=f)
                if k % 3 == 1:
                    for q in (-1, 1): h.block('basalt', (x + q * w2 * .5, yy + hh * .5, z), (.07, hh * .72, .26), B, .7, .02, fold=f)
                yy += hh; k += 1
            T = np.array((x, y + t, z)); h.block('dressed', T + UP * .08, (.74, .2, .70), None, 1.1, .06, .02, fold=f); h.block('bronze', T + UP * .25, (.34, .18, .52), None, 1.2, .05, fold=f); h.turned('bronze', T + (-.2, .40, 0), [(.001, 0), (.2, 0), (.22, .03), (.14, .08), (.14, .32), (.22, .37), (.2, .4), (.001, .4)], 1.1, 18, (1, 0, 0), fold=f); tops[sx, end] = T + UP * .62
            back = np.array((x + sx * .55, y - .05, z + (-1.5 if end == 0 else 1.5))); h.chain([T + UP * .60, (T + back) / 2 + UP * .25, back], .30, RUST, r=.036); h.block('iron', back, (.42, .16, .42), None, RUST, .03); h.ring('iron', back + UP * .1, .10, .03, RUST, (0, 0, 1))
    h.over = True; h.rnd = np.random.default_rng(77); hang = lambda t, sx: tops[sx, 0] * (1 - t) + tops[sx, 1] * t - UP * (4 * t * (1 - t) * (tops[sx, 0][1] - y - .62))
    for sx in (-1, 1):
        for off in (0., .13): h.chain([hang(t, sx) + (sx * off * .6, -off, 0) for t in np.linspace(0, 1, 40)], .34, IRON * (1.1 - off), r=.042)
    n = 13
    for i in range(n):  # the bearers, and the hangers they hang by
        z = z0 + .35 + (z1 - z0 - .7) * i / (n - 1); yy = y + sagy(z) - .17; t = (z - tops[-1, 0][2]) / (tops[-1, 1][2] - tops[-1, 0][2]); h.beam((x0 - .42 - h.rnd.uniform(0, .12), yy + h.rnd.normal(0, .008), z), (x1 + .42 + h.rnd.uniform(0, .12), yy + h.rnd.normal(0, .008), z), .19, .20, OAK * .8, bevel=.025, rough=.012, mask=.3)
        for sx, x in ((-1, x0 - .30), (1, x1 + .30)):
            q = hang(np.clip(t, .02, .98), sx); p = np.array((x, yy + .12, z)); h.ring('iron', p + (0, -.10, 0), .17, .022, RUST, (0, 0, 1), 14)
            if q[1] - p[1] > .15 and (i, sx) not in ((4, 1), (9, -1)): h.chain([q, p], .15, IRON * 1.1, r=.018)
            elif q[1] - p[1] > .15: h.chain([q, q - UP * .55 * (q[1] - p[1])], .15, RUST, r=.018)  # two of them have parted
    for x in (x0 + .22, 29., x1 - .22):
        z = z0 - .1
        while z < z1: e = min(z1 + .1, z + h.rnd.uniform(1.9, 2.9)); h.beam((x + h.rnd.normal(0, .02), y + sagy(z) - .115, z), (x + h.rnd.normal(0, .02), y + sagy(e) - .115, e), .15, .10, OAK * .72, mask=.4); z = e
    z = z0 - .08; i = 0; gaps = {11, 26, 27, 39}
    while z < z1 + .02:  # planks: what every foot is on
        w = h.rnd.choice((.15, .18, .21, .25, .29)) * h.rnd.uniform(.94, 1.06); a, b = x0 - .10 - h.rnd.uniform(0, .20), x1 + .10 + h.rnd.uniform(0, .20); yy = y + sagy(z) - .032 + h.rnd.uniform(-.012, .008); s = h.rnd.normal(0, .014); c = OAK * h.rnd.uniform(.7, 1.3); burnt = h.rnd.choice((0, 0, .15, .5, .85))
        if i in gaps: m = h.rnd.uniform(28.5, 29.4); splinter(h, (a, yy, z + w / 2), (m, yy - .03, z + w / 2 + s), w, c, 1); (i % 2) and splinter(h, (b, yy, z + w / 2), (m + .55, yy - .05, z + w / 2 - s), w, c, 1)
        else:
            h.beam((a, yy, z + w / 2 - s), (b, yy + h.rnd.normal(0, .006), z + w / 2 + s), w - .012, .062, c, bevel=.012, rough=.009, mask=burnt)
            for x in (x0 + .22, x1 - .22): h.turned('iron', (x + h.rnd.normal(0, .015), yy + .030, z + w / 2), [(.022, 0), (.018, .010), (.001, .013)], STEEL * .8, 6)
        z += w; i += 1
    for x in (x0 - .02, x1 + .02): h.block('iron', (x, y - .008, (z0 + z1) / 2 - 2.2), (.09, .022, 3.4), None, RUST, .006); h.block('iron', (x, y - .02, (z0 + z1) / 2 + 2.4), (.09, .022, 2.7), None, RUST, .006)
    for sx, x in ((-1, x0 - .24), (1, x1 + .24)):  # posts and a rope of chain for a rail, in stretches
        zs = [z0 + .3 + (z1 - z0 - .6) * q / 8 for q in range(9)]; lost = {3, 6} if sx < 0 else {1, 5}; head = []
        for q, zz in enumerate(zs):
            if q in lost: h.beam((x, y - .15, zz), (x + sx * .03, y + .22, zz + .02), .075, .075, OAK * .7); head.append(None); continue
            l = sx * h.rnd.uniform(.0, .10); T = np.array((x + l, y + .82 + h.rnd.normal(0, .03), zz + h.rnd.normal(0, .03))); h.beam((x, y - .18, zz), T, .085, .085, OAK * .85, bevel=.016, mask=.2); h.block('iron', T - UP * .05, (.115, .05, .115), None, RUST, .01); head.append(T)
        for a, b in zip(head, head[1:]):
            if a is not None and b is not None: m = (a + b) / 2 - UP * .13; h.chain([a, (a + m) / 2 - UP * .03, m, (b + m) / 2 - UP * .03, b], .12, IRON * 1.1, r=.014)
            elif a is not None: h.chain([a, a - UP * .5 + (0, 0, .06), a - UP * .85], .12, RUST, r=.014)
    for x, z, dx, dz in ((x0 + .3, z0 + .2, -1.5, .3), (x1 - .3, z0 + .2, 1.5, .3), (x0 + .3, z1 - .2, -1.5, -.4), (x1 - .3, z1 - .2, 1.6, -.4)): h.chain([(x, y - .25, z + np.sign(dz) * 2.4), (x + dx * .5, y - 1.5, z + dz), (x + dx, y - 1.8, z - np.sign(dz) * .5)], .24, RUST * .9, r=.03)
    h.chain([(28.5, y - .25, 14.4), (28.52, y - 1.5, 14.42), (28.5, y - 3.6, 14.4)], .26, RUST, r=.03); splinter(h, (28.5, y - 3.5, 14.0), (28.6, y - 3.9, 15.1), .24, OAK * .5, 2)
    h.over = False
    for x, z in ((27.42, 8.0), (30.58, 18.05)): lantern(h, (x, y + 1.85, z), .5, 1)


def splinter(h, a, b, w, c, k):
    """A plank that ends in a break: three tongues of its grain."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; s = np.cross(UP, unit(d))
    for i in range(3): o = (i - 1) * w / 3; h.beam(a + s * o, b + s * o * .9 - d * h.rnd.uniform(0, .22) * k / 1.5, w / 3 + .004, .058, c * .85, bevel=.008, mask=.3)


def bucket(h, x, y, z, tipped=False, R=.15):
    """For ash: an iron pail, its bail, and what is in it, or was."""
    ax = unit((.95, .22, .3)) if tipped else UP; at = np.array((x, y + (R if tipped else 0), z)); h.turned('iron', at, [(.001, .012), (R * .74, .012), (R * .98, .29), (R * 1.05, .29), (R * 1.05, .31), (R * 1.0, .31), (R * .76, 0), (.001, 0)], RUST * 1.1, 14, ax)
    for v in (.08, .22): h.turned('iron', at + ax * v, [(R * (.80 + v), -.012), (R * (.84 + v), 0), (R * (.80 + v), .012)], IRON, 14, ax)
    if tipped: h.rock('ash', at + unit((.95, 0, .3)) * .52 - UP * R * .9, (.62, .13, .46), int(x * 7), (12, 7), .3, .9)
    else: h.turned('ash', at, [(R * .95, .24), (R * .5, .285), (.001, .31)], .9, 12, wob=.05); t = np.linspace(0, math.pi, 9); h.tube('iron', [at + UP * (.29 + .05 * math.sin(a)) + np.array((math.cos(a), 0, .75 * math.sin(a))) * R * 1.05 for a in t], .009, IRON, 5)


def tool(h, a, b, kind):
    """A pick or a shovel, from the butt to the head; a broken one has no head."""
    a, b = np.asarray(a, float), np.asarray(b, float); k = unit(b - a); s = unit(np.cross(k, UP)); h.rod(a, b, .018, OAK * .9, 'oak', 7, uv=None)
    if kind == 'pick': u = np.linspace(-1, 1, 9); h.tube('iron', [b - k * .03 + s * .27 * q - k * .07 * q * q for q in u], .026 * (1 - .8 * np.abs(u)) + .003, STEEL * .8, 6); h.block('iron', b - k * .03, (.06, .06, .07), (s, np.cross(k, s), k), RUST, .008)
    elif kind == 'shovel': n = np.cross(k, s); P = np.array([[b + k * (.30 * v) + s * w * .11 * (1 - .55 * max(0, v - .5) ** 1.2) + n * .025 * (w * w) for w in (-1, -.5, 0, .5, 1)] for v in np.linspace(0, 1, 6)]); h.grid('iron', P, STEEL * .7); h.grid('iron', P - n * .006, STEEL * .5, flip=True)


def litter(g, h):
    """What the slaves dropped where they stood."""
    h.rnd = np.random.default_rng(91)
    for x, y, z, t in ((15.95, 0, 12.2, 0), (13.6, 0, 9.65, 1), (4.95, 0, 17.3, 0), (5.2, 0, 17.0, 1), (17.2, 0, 15.7, 0), (24.6, 3, 5.6, 0), (30.9, 3, 25.6, 0), (12.1, 0, 5.3, 0), (6.2, 0, 26.9, 1)): bucket(h, x, y, z, bool(t))
    for a, b, k in (((8.0, .03, 11.4), (8.75, .05, 11.75), 'pick'), ((12.6, .02, 13.6), (13.1, .04, 14.4), 'shovel'), ((9.2, .02, 16.7), (9.8, .03, 16.5), ''), ((16.9, .02, 12.7), (16.6, .04, 13.5), 'pick'), ((11.4, .02, 4.4), (10.7, .05, 4.7), 'shovel'), ((29.4, 3.02, 24.4), (30.1, 3.05, 24.1), 'pick'), ((25.6, 3.02, 3.3), (26.3, 3.04, 3.0), ''), ((14.35, .02, 11.0), (14.55, .95, 10.35), 'pick'), ((6.95, .02, 11.2), (7.2, .98, 10.75), 'shovel')): tool(h, a, b, k)
    h.chain([(12.9, 4.0, 8.3), (12.9, 2.86, 8.3)], .12, RUST, r=.012); lantern(h, (12.9, 2.5, 8.3), .6, 0)
    for x in (37.06, 39.94): lantern(h, (x, HIGH + 2.05, 22.28), .5)
    for x, z in ((3.5, 12.6), (17.5, 5.5), (27.4, 2.5), (39.5, 6.4), (25.4, 20.5), (34.6, 19.0), (33.4, 25.4), (8.6, 26.6)):  # and lamps on posts, wherever there is no wall to hang one from
        y = float(g.lv[int(z), int(x)]); assert g.walk[int(z), int(x)], (x, z); a = np.array((x, y, z - .32)); b = a + (h.rnd.normal(0, .05), 2.05, h.rnd.normal(0, .02)); h.beam(a - UP * .1, b, .085, .085, OAK * .9, bevel=.014, mask=.3); h.block('iron', a + UP * .05, (.2, .1, .2), None, RUST, .02); h.block('iron', b - UP * .06, (.11, .06, .11), None, RUST, .01); lantern(h, (b[0], y + 1.68, z), .5)


def lantern(h, at, power=.5, back=-1):
    """`back`: which side in z its bracket comes from; 0, it hangs from something else."""
    x, y, z = at; back and h.rod((x, y + .30, z + back * .34), (x, y + .30, z - back * .02), .018, IRON); h.ring('iron', (x, y + .26, z), .035, .009, IRON, (1, 0, 0), 10, 5); h.turned('iron', (x, y + .14, z), [(.13, 0), (.10, .03), (.03, .09), (.001, .10)], IRON, 8); h.turned('iron', (x, y - .16, z), [(.001, 0), (.10, 0), (.12, .03), (.10, .05)], IRON, 8)
    for i in range(6): t = i * math.pi / 3; h.rod((x + .105 * math.cos(t), y - .12, z + .105 * math.sin(t)), (x + .115 * math.cos(t), y + .15, z + .115 * math.sin(t)), .009, IRON, n=5)
    h.fires.append((x, y - .08, z, .26)); h.lamps.append((x, y, z + .1, '#ff9a4a', 2.6 * power * 2, 4.6))


def arches(g, h, r):
    """What the wind of the shaft and the slaves' picks left standing: the great arch of the yard, the mineral vault over the ash, ribs."""
    c = .95; f = None
    h.crag('basalt', [(8.3, -.6, 8.9), (8.7, 1.4, 8.8), (9.7, 3.0, 8.5), (11.6, 4.15, 8.35), (13.6, 4.3, 8.3), (15.4, 3.5, 8.35), (16.7, 2.0, 8.6), (17.3, -.6, 8.9)], [1.35, 1.0, .84, .74, .66, .78, 1.0, 1.4], 3, 30, .42, c, mask=.35)
    h.crag('scoria', [(8.0, -.5, 9.9), (8.2, 1.3, 9.6), (8.9, 2.7, 9.1)], [.8, .55, .3], 4, 18, .5, 1., mask=.2); h.crag('basalt', [(17.6, -.5, 9.6), (17.2, 1.1, 9.3), (16.5, 2.2, 8.9)], [.9, .6, .3], 5, 18, .5, c, mask=.2)
    for x, y, l, w in ((10.6, 3.2, .8, .2), (11.4, 3.5, .5, .14), (12.6, 3.7, .95, .22), (13.4, 3.7, .45, .13), (14.6, 3.2, .7, .17)): h.crag('scoria', [(x, y, 8.35), (x + .03, y - l * .5, 8.36), (x + .02, y - l, 8.38)], [w, w * .55, .02], int(x * 10), 10, .3, .9)
    # the vestibule: columns that lean in overhead, bound by ribs of slag, open to the view
    w = lambda x, z: g.foot(x, z)
    for i, (a, b, m, t) in enumerate((((2.0, -.4, 25.2), (2.6, 2.6, 24.2), (4.4, 4.0, 22.6), .7), ((1.8, -.4, 22.6), (2.6, 2.7, 21.8), (4.8, 4.1, 21.2), .62), ((3.0, -.4, 20.4), (3.7, 2.4, 20.1), (5.2, 3.9, 20.3), .6))): h.crag('basalt', [a, ((a[0] * 2 + b[0]) / 3 - .2, 1.2, (a[2] * 2 + b[2]) / 3), b, m, (m[0] + 1.1, m[1] - .1, m[2] - .4)], [t * 1.3, t, t * .8, t * .5, .1], 11 + i, 22, .42, c, mask=.4, fold=w(a[0], a[2]))
    h.crag('basalt', [(5.0, -.5, 18.9), (5.3, 1.6, 18.7), (6.3, 2.9, 18.4), (8.0, 3.35, 18.3), (9.6, 2.7, 18.4), (10.6, 1.4, 18.8), (10.9, -.5, 19.0)], [1.0, .72, .6, .54, .6, .75, 1.05], 17, 26, .42, c, mask=.45)
    for x, y, l in ((6.7, 2.5, .6), (7.5, 2.85, .9), (8.7, 2.7, .55)): h.crag('scoria', [(x, y, 18.35), (x, y - l * .5, 18.36), (x + .02, y - l, 18.36)], [.17, .09, .015], int(x * 13), 10, .3)
    # the mouth of the fall
    h.crag('scoria', [(32.9, LAVA - .3, 7.9), (33.1, -1.6, 7.7), (33.8, -.15, 7.45), (35.0, .25, 7.3), (36.3, -.1, 7.45), (37.0, -1.5, 7.75), (37.3, LAVA - .3, 8.0)], [.7, .5, .46, .42, .46, .5, .75], 23, 22, .5, .85)


def rails(g, h, r):
    """The quarry's line: across the yard, over the edge, and a hand's breadth further over nothing."""
    h.rnd = np.random.default_rng(31); z = 15.52; a, b = 3.4, 18.0; x = a
    while x < b + .5: s = h.rnd.normal(0, .03); drop = -.02 - max(0, x - 17.6) * .10; h.beam((x + s, drop, z - .46 + h.rnd.normal(0, .03)), (x - s, drop + h.rnd.normal(0, .006), z + .46 + h.rnd.normal(0, .03)), .15, .07, OAK * h.rnd.uniform(.5, .9), mask=.55, bevel=.015); x += .46 * h.rnd.uniform(.9, 1.15)
    for s in (-.27, .27):
        for p, q in ((3.2, 9.6), (9.62, 16.9)): h.block('iron', ((p + q) / 2, .040, z + s), (q - p, .05, .045), None, STEEL * .9, .010)
        T = np.linspace(0, 1, 9); bend = np.column_stack([16.92 + 2.1 * T, .035 - .42 * T ** 2.2, np.full(9, z + s) + (.12 if s > 0 else -.03) * T ** 2]); h.tube('iron', bend, .026, STEEL * .9, 6)
        for x in np.arange(3.6, 17, .92): h.turned('iron', (x, .012, z + s - .05), [(.022, 0), (.02, .012), (.001, .016)], RUST, 6)
    # a siding that nobody finished
    for i in range(5): h.beam((12.6 + i * .42, -.02, 12.25 + i * .30), (13.0 + i * .42, -.015, 11.55 + i * .30), .14, .065, OAK * h.rnd.uniform(.5, .9), mask=.6)


def edges(g, zones):
    """Where a floor of these zones ends over a drop: the sides of its cells, joined into runs."""
    for z in range(g.h):
        for x in range(g.w):
            if not g.walk[z, x] or g.zone[z, x] not in zones: continue
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                k = g.kind[z + dz, x + dx]
                if k == '%' or g.walk[z + dz, x + dx] and g.lv[z + dz, x + dx] < g.lv[z, x] - 1: yield x, z, dx, dz


def railings(g, h, r):
    """Round the overlook and the hall: stubs of stone with iron through them. Whole here, bent there, and in places only the holes."""
    h.rnd = np.random.default_rng(41); runs = {}
    for x, z, dx, dz in edges(g, 'ul'):
        if z >= 8 and 27 <= x <= 30 and z <= 18 or g.lv[z, x] < 2.9: continue
        runs.setdefault((dx, dz, x if dx else z), []).append(z if dx else x)
    for (dx, dz, line), cells_ in runs.items():
        cells_.sort(); d = np.array((dx, 0, dz), float); s = np.array((abs(dz), 0, abs(dx)), float); posts = []
        for i, c in enumerate(cells_):
            at = np.array((line + .5, 0, c + .5) if dx else (c + .5, 0, line + .5)) + UP * HIGH + d * .40
            for e in ((-.45, .05) if i == 0 or cells_[i - 1] != c - 1 else (.05,)) + ((.48,) if i == len(cells_) - 1 or cells_[i + 1] != c + 1 else ()): posts.append(at + s * (e + h.rnd.normal(0, .02)))
            if i == len(cells_) - 1 or cells_[i + 1] != c + 1: rail(h, posts); posts = []


def rail(h, posts):
    state = [('whole', 'whole', 'bent', 'whole', 'lost', 'broken')[h.rnd.integers(6)] for _ in posts]; tips = []
    for p, st in zip(posts, state):
        if st == 'lost': h.block('dressed', p + UP * .05, (.22, .16, .22), None, .9, .03, .03, mask=.3); tips.append(None); continue
        t = .42 if st == 'broken' else .74; lean = h.rnd.normal(0, .02, 3) * (1, 0, 1); B = np.array((unit((1, 0, 0) + lean[0] * UP), UP, (0, 0, 1.))); h.block('dressed', p + UP * (t / 2 - .06), (.20, t + .12, .20), B, h.rnd.uniform(.9, 1.3), .03, .02, mask=.2)
        if st != 'broken': h.block('dressed', p + UP * (t + .05), (.27, .09, .27), B, 1.2, .03, .015, mask=.4)
        tips.append(p)
    for a, b, sa, sb in zip(tips, tips[1:], state, state[1:]):
        for y in (.30, .58):
            if a is not None and b is not None and 'broken' not in (sa, sb): m = (a + b) / 2 + UP * y + (h.rnd.normal(0, .09, 3) if 'bent' in (sa, sb) else 0); h.tube('iron', [a + UP * y, (a + UP * y + m) / 2, m, (b + UP * y + m) / 2, b + UP * y], .017, RUST, 6)
            elif a is not None and sa != 'broken' and b is not None: e = (b - a) * .5; h.tube('iron', [a + UP * y, a + UP * (y - .03) + e * .6, a + UP * (y - .22) + e], .017, RUST, 6)


def lift(g, h, r):
    """The lift: a deck in four tall posts the smith has mended more than once, hung by its corners from one chain. The deck and its chain
    are a part of their own, and so is the wheel the chain turns: they go up with the party (board.ts: hoist)."""
    h.rnd = np.random.default_rng(51); y = HIGH; x0, x1, z0, z1 = 37.06, 39.94, 21.96, 24.94; cx, cz = (x0 + x1) / 2, (z0 + z1) / 2; top = y + 4.72  # nothing of it folds: its beams would come down on the deck
    h.part = '^'
    for i in range(12): z = z0 + .12 + i * (z1 - z0 - .24) / 11; h.beam((x0 + .10, y - .036 + h.rnd.uniform(-.006, .006), z), (x1 - .10, y - .036, z), .232, .06, OAK * h.rnd.uniform(.65, 1.1), mask=h.rnd.uniform(0, .5))
    for a, b in (((x0, z0), (x1, z0)), ((x0, z1), (x1, z1)), ((x0, z0), (x0, z1)), ((x1, z0), (x1, z1))): k = lambda p: (p[0] + np.sign(cx - p[0]) * .09, y - .04, p[1] + np.sign(cz - p[1]) * .09); h.beam(k(a), k(b), .14, .16, IRON * 1.1, 'iron', bevel=.02)
    for x in (x0 + .75, cx, x1 - .75): h.block('iron', (x, y - .002, cz), (.09, .014, z1 - z0 - .28), None, RUST, .005)
    ring = np.array((cx, y + 2.62, cz)); h.ring('iron', ring, .13, .032, IRON, (0, 0, 1), 18, 7)
    for x in (x0 + .22, x1 - .22):
        for z in (z0 + .22, z1 - .22): h.block('iron', (x, y + .02, z), (.17, .05, .17), None, IRON, .01); h.ring('iron', (x, y + .09, z), .05, .016, STEEL, (1, 0, 1), 12, 5); h.chain([(x, y + .1, z), ring - UP * .1], .15, RUST, r=.017)
    h.chain([ring + UP * .1, (cx, y + 8.5, cz)], .2, IRON, r=.026)
    h.part = '~'
    w = np.array((cx + .55, y + 5.62, cz)); [h.ring('iron', w + (0, 0, d), .52, .05, IRON * 1.2, (0, 0, 1), 32, 8) for d in (-.065, .065)]; h.rod(w - (0, 0, .3), w + (0, 0, .3), .06, STEEL); h.turned('iron', w - (0, 0, .1), [(.13, 0), (.13, .2), (.001, .2)], RUST, 12, (0, 0, 1))
    for i in range(6): t = i * math.pi / 3; h.rod(w, w + (math.cos(t) * .5, math.sin(t) * .5, 0), .028, RUST)
    h.part = ''; h.lift = dict(wheel=[round(float(v), 3) for v in w], rim=.52, rise=1.9)
    for x, z in ((x0, z0), (x1, z0), (x0, z1), (x1, z1)):
        h.beam((x, y - .3, z), (x, top, z), .15, .15, IRON * 1.1, 'iron', bevel=.02)
        for t in (.5, 1.5, 2.5, 3.5, 4.55): h.block('bronze', (x, y + t, z), (.20, .07, .20), None, 1., .015)
        for q, v in ((cx - x, 0), (0, cz - z)): d = np.sign((q, 0, v)); h.beam((x, top - .72, z), np.array((x, top - .06, z)) + d * .62, .07, .07, RUST, 'iron')
    for z in (z0, z1): h.beam((x0 - .15, top, z), (x1 + .15, top, z), .20, .22, OAK * .7, bevel=.03)
    for x in (cx - .36, w[0]): h.beam((x, top + .19, z0 - .2), (x, top + .19, z1 + .2), .20, .22, OAK * .7, bevel=.03)
    for z in (-.24, .24): h.beam((w[0], top + .28, cz + z), (w[0], w[1] + .12, cz + z), .12, .10, IRON, 'iron')


def cooling(g, h, r):
    """The duct: cisterns on their feet of brick, the main that feeds the lift, joints that weep, and rock like a sponge round it all."""
    h.rnd = np.random.default_rng(61); y = -2.5; copper = np.array((1.15, 1.05, .95))
    for x, z, R, t, base in ((21.5, 16.45, .62, 1.45, y), (23.5, 10.35, .52, 1.2, y - .35), (19.45, 9.1, .66, 2.0, y - .2), (24.6, 15.6, .46, 1.0, y - .5)):
        f = None; h.turned('dressed', (x, base - .9, z), [(R + .16, 0), (R + .13, .95), (R - .1, 1.02)], .9, 14, wob=.04, fold=f); P = [(.001, .1), (R * .8, .1), (R * .98, .2), (R, .3), (R, t), (R * .94, t + .14), (R * .6, t + .27), (R * .2, t + .33), (.001, t + .34)]; h.turned('bronze', (x, base, z), P, copper, 26, fold=f)
        for v in np.arange(.34, t + .02, .42): h.turned('iron', (x, base + v, z), [(R, -.045), (R + .025, -.045), (R + .025, .045), (R, .045)], RUST, 26, fold=f); [h.turned('iron', (x + math.cos(a) * (R + .02), base + v, z + math.sin(a) * (R + .02)), [(.022, 0), (.017, .014), (.001, .02)], STEEL * .8, 6, (math.cos(a), 0, math.sin(a)), fold=f) for a in np.arange(0, 6.28, .52)]
        h.turned('iron', (x, base + t + .3, z), [(.12, 0), (.12, .16), (.18, .16), (.18, .21), (.001, .22)], IRON, 14, fold=f); h.smoke.append((x, base + t + .55, z, .55, 'steam'))
    def main(pts, R=.13, joint=1.1):
        P = [np.array(pts[0], float)]
        for a, b, c in zip(pts, pts[1:], pts[2:]):
            a, b, c = (np.array(q, float) for q in (a, b, c)); u, v = unit(a - b), unit(c - b); k = min(.32, np.linalg.norm(a - b) * .45, np.linalg.norm(c - b) * .45); P += [b + u * k * (1 - t) ** 2 + v * k * t * t for t in np.linspace(0, 1, 7)]
        P.append(np.array(pts[-1], float)); h.tube('bronze', P, R, copper, 14)
        for a, b in zip(pts, pts[1:]):
            a, b = np.array(a, float), np.array(b, float); l = np.linalg.norm(b - a)
            for t in np.arange(joint / 2, l - .2, joint): d = unit(b - a); h.turned('iron', a + d * t - d * .05, [(R, 0), (R * 1.5, 0), (R * 1.5, .1), (R, .1)], RUST, 14, d)
    main([(19.45, y + 1.0, 9.8), (19.45, y + 1.0, 10.9), (19.35, y + .16, 11.6), (19.35, y + .16, 12.7)]); main([(21.5, y + .9, 15.8), (21.5, y + .16, 15.35), (23.3, y + .16, 15.25), (26.8, y + .14, 15.28), (31.6, y + .16, 15.25), (32.45, y + .3, 14.4), (32.45, y + .3, 13.5), (31.9, y + .35, 13.5)], .12)
    main([(32.45, y + .3, 14.0), (33.2, y + .5, 15.4), (34.0, y + 1.0, 17.4), (34.0, HIGH - .9, 17.75), (36.2, HIGH - .7, 17.75)], .11); main([(23.5, y + .7, 10.9), (23.5, y + .15, 11.65), (24.9, y + .15, 11.72), (30.6, y + .18, 11.7)], .09)
    for x, z in ((23.4, 15.25), (28.4, 15.28), (25.6, 11.72), (32.45, 13.95)): h.ring('iron', (x, y + .48, z), .15, .018, RUST, (0, .4, 1), 18, 6); h.rod((x, y + .16, z), (x, y + .5, z), .025, STEEL); [h.rod((x, y + .48, z), (x + math.cos(t) * .14, y + .48 + math.sin(t) * .14, z), .011, RUST, n=5) for t in np.arange(0, 6, 1.57)]
    for x, z in ((26.9, 15.1), (30.0, 11.7), (22.4, 16.9)): h.smoke.append((x, y + .3, z, .4, 'steam'))
    for i in range(26): t = h.rnd.uniform(0, 1); x, z = (h.rnd.uniform(23.4, 32), h.rnd.choice((11.6, 15.35)) + h.rnd.normal(0, .12)); k = h.rnd.uniform(.18, .5); h.rock('scoria', (x, y - .25 + k * .2, z), (k * 1.3, k, k), i, (12, 8), .5, h.rnd.uniform(.7, 1.2))


def chimneys(g, h, r):
    """Fumaroles: cones of slag with a hot throat, near the board and far beyond it."""
    for i, (x, z, y, R, t) in enumerate(((-3.2, 4.5, 1.5, 1.9, 3.4), (4.6, -3.6, 2.2, 1.5, 2.6), (22.8, -2.8, 3.2, 1.5, 2.9), (35.5, -4.2, 4., 2.2, 3.8), (-4.6, 14.6, 1.6, 1.3, 2.4), (44.8, 19.6, 1.2, 1.4, 2.7), (13.0, 23.4, LAVA - .1, .85, 1.5), (35.6, 12.6, LAVA - .1, .75, 1.3), (20.4, 20.6, LAVA - .1, .6, 1.0))):
        u, v = np.meshgrid(np.linspace(0, 2 * math.pi, 34, endpoint=False), np.linspace(0, 1, 24)); prof = np.interp(v, (0, .5, .85, 1), (1, .52, .34, .30)); inner = np.interp(v[::-1][:9], (0, 1), (0, 1)); k = np.array([[shelf(math.cos(a) * R + i * 9, b * t, math.sin(a) * R, 61 + i, .34) for a in u[0]] for b in v[:, 0]]); rad = R * prof * (1 + k)
        P = np.dstack([x + np.cos(u) * rad, y - .5 + (v + .05 * np.sin(u * 3 + i) * v) * (t + .5), z + np.sin(u) * rad]); h.grid('scoria', P, 1., closed=True, flip=True, mask=.25); q = P[-1]; m = q.mean(0) - UP * .5; Q = np.stack([q, q * .55 + m * .45 - UP * .12, q * .2 + m * .8]); h.grid('ember', Q, 1., closed=True, flip=True); h.smoke.append((x, y + t + .1, z, R * .9, 'smoke')); h.lamps.append((x, y + t + .35, z, '#ff6a22', 1.6, 3.))


def crystals(g, h, r, C, top, isfloor, kind, base):
    """What the heat has sweated out of the rock: blades of dark glass and veins of copper salts, in clusters where a wall meets a floor."""
    h.rnd = np.random.default_rng(71)
    for x, z, k, y in ((2.75, 24.6, 1.1, 0), (3.6, 20.9, .8, 0), (4.5, 21.5, .75, 0), (11.4, 22.4, .7, 0), (9.4, 26.7, .9, 0), (3.1, 11.2, .8, 0), (17.6, 10.6, .7, 0), (20.6, 3.0, .6, 0), (33.0, 2.6, .9, HIGH), (25.0, 2.6, .8, HIGH), (24.7, 24.9, .9, HIGH), (34.6, 26.0, .8, HIGH), (26.5, 12.6, .55, -2.5), (20.6, 16.2, .5, -2.5), (33.5, 25.4, .7, HIGH), (26.5, 25.5, .7, HIGH)):
        f = g.foot(x, z) if not g.at(g.walk, x, z, False) else None
        for i in range(h.rnd.integers(6, 11)):
            a, e = h.rnd.uniform(0, 6.28), h.rnd.uniform(.1, .85); d = unit((math.cos(a) * e, 1, math.sin(a) * e)); l = k * h.rnd.uniform(.25, .95) * (1.2 - e * .6); w = l * h.rnd.uniform(.13, .22); at = np.array((x + math.cos(a) * k * .28 * e, y - .06, z + math.sin(a) * k * .28 * e)); teal = h.rnd.random() < .4
            h.turned('mineral', at, [(w * .8, 0), (w, l * .55), (w * .82, l * .8), (.002, l)], np.array((.45, 1.5, 1.45)) if teal else np.array((.55, .6, .75)), 6, d, fold=f)
        for i in range(5): a = h.rnd.uniform(0, 6.28); s = h.rnd.uniform(.1, .26) * k; h.rock('obsidian', (x + math.cos(a) * k * .5, y + s * .15, z + math.sin(a) * k * .5), (s * 1.4, s, s), int(x * 7 + i), (9, 7), .4, 1.2, fold=f)


def scree(g, h, r):
    """Broken stone at the foot of every wall and along the lips, and three lengths of column where they came down."""
    h.rnd = np.random.default_rng(81)
    for z in range(g.h):
        for x in range(g.w):
            if not g.walk[z, x] or g.kind[z, x] in 'sG' or g.zone[z, x] == 'l': continue
            for dx, dz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                k = g.kind[z + dz, x + dx]
                if k not in '#%' or h.rnd.random() < .35: continue
                for _ in range(h.rnd.integers(1, 5)): s = h.rnd.uniform(.05, .20) * (1.5 if h.rnd.random() < .12 else 1); t = h.rnd.uniform(-.5, .5); e = h.rnd.uniform(.36, .52); h.rock(('basalt', 'basalt', 'scoria', 'obsidian')[h.rnd.integers(4)], (x + .5 + dx * e + dz * t, g.lv[z, x] + s * .22, z + .5 + dz * e + dx * t), (s * h.rnd.uniform(1, 1.7), s, s * h.rnd.uniform(.8, 1.3)), int(h.rnd.integers(1e6)), (8, 6), .4, h.rnd.uniform(.8, 1.3), mask=.3)
    for x, y, z, a, l, w in ((10.4, .16, 25.6, .5, 1.1, .21), (10.7, .15, 25.0, -.5, .8, .19), (26.45, -2.34, 12.75, .2, .95, .20), (30.6, HIGH + .16, 26.2, 2.6, 1.0, .2)):
        d = np.array((math.cos(a), 0, math.sin(a))); h.turned('basalt', np.array((x, y, z)) - d * l / 2, [(.001, 0), (w * .9, 0), (w, .03), (w, l * .48), (w * .96, l * .5), (w, l * .52), (w, l - .03), (w * .85, l), (.001, l + .05)], 1.1, 6, d, mask=.4)


if __name__ == '__main__': build()
