"""Four-legged frame shared by the beasts: rig from a few measures, then trunk, limbs, feet and a mammal's head laid on it.

q = Quad(high, span, wide, neck=[(y, z)...], head=(y, z), ...) gives q.BONES, q.LEGS, q.NECK, q.TAIL and q.JP (joints as vectors).
Heights of the legs are fractions of `high`, their z an offset from the shoulder or the hip in the same unit. Left side is +X; pairs are mirrored.
"""
from anatomy import *

X = lambda *v: V(*v)
mixv = lambda a, b, t: V(*a) * (1 - t) + V(*b) * t


def shag(base, w=.030, L=.12, amp=.011, tilt=35, tips=None):
    """The same coat grown long: clumps that lie back and down, parted by sharp furrows. tips: colour the ends of the hair bleach to."""
    import matter as M
    R = euler(tilt).astype(F); lay = lambda P: P @ R
    def clump(P): q = lay(P) + w * .5 * noise(P, w * 2.5, 23)[:, None]; lock = lambda n: 1.7 * np.clip(2.8 * np.abs(n), 0, 1) ** .55 - .75; return lock(noise(q, (w, w, L * 1.5), 21)), lock(noise(q, (w * .45, w * .45, L * .8), 22))  # round locks, thin partings
    def paint(s): c = base.paint(s); a, b = clump(s.P); k = np.clip(.5 + .5 * a + .3 * b, 0, 1); rgb = c[0] * (.42 + .78 * k)[:, None]; return (M.mix(rgb, M.C(*tips), .35 * step(.75, 1.1, k)) if tips else rgb), *c[1:]
    return M.Matter(paint, lambda P: base.relief(P) + amp * (lambda c: c[0] + .4 * c[1] - .5)(clump(P)), base.micro)


class Quad:
    def __init__(s, high, span, wide, neck, head, nr, jaw=(-.045, .05), bite=(-.03, .24), tail=(), tr=(), fore=None, hind=None, mid=None, extra=None):
        H = s.H = high; s.zf, s.zr = span / 2, -span / 2; s.span, s.wide, s.nr, s.tr = span, wide, nr, tr; s.talon = 1.
        f = {**dict(hip=(wide, .80, 0), knee=(wide * 1.10, .50, -.10), foot=(wide * 1.02, .21, .02)), **(fore or {})}; h = {**dict(hip=(wide * .92, .82, 0), knee=(wide * 1.16, .53, .15), foot=(wide * 1.08, .25, -.13)), **(hind or {})}
        J = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, H * .90, s.zr + .10 * span)), Chest=('Pelvis', (0, H * .88, s.zf - .32 * span))); up = 'Chest'
        for i, (y, z) in enumerate(neck): n = 'Neck' + (str(i + 1) if i else ''); J[n] = (up, (0, y, z)); up = n
        s.NECK = [n for n in J if n.startswith('Neck')]; hy, hz = head; J['Head'] = (up, (0, hy, hz)); J['Jaw'] = ('Head', (0, hy + jaw[0], hz + jaw[1])); J['WeaponR'] = J['WeaponL'] = ('Head', (0, hy + bite[0], hz + bite[1])); up = 'Pelvis'
        for i, p in enumerate(tail): n = f'Tail{i + 1}'; J[n] = (up, tuple(p) if len(p) == 3 else (0, *p)); up = n
        s.TAIL = [n for n in J if n.startswith('Tail')]; s.sets = [(s.zf, f, 'Chest')] + ([(mid[0], {**f, **mid[1]}, 'Pelvis')] if mid else []) + [(s.zr, h, 'Pelvis')]; s.LEGS = []
        for i, (z, m, root) in enumerate(s.sets):
            for a, sd in ((1, 'L'), (-1, 'R')):
                up = root
                for part in ('hip', 'knee', 'foot'): x, y, dz = m[part]; n = f'{part.capitalize()}{i}{sd}'; J[n] = (up, (x * a, y * H, z + dz * H)); up = n
                s.LEGS.append((f'Hip{i}{sd}', f'Knee{i}{sd}', f'Foot{i}{sd}', (((0, .5), (.55, .05)) if not mid else ((0, .5), (.5, 0), (.05, .55)))[i][a < 0]))
        J.update(extra or {}); s.BONES = {k: (p, tuple(float(c) for c in a)) for k, (p, a) in J.items()}; s.JP = {k: V(*a) for k, (_, a) in s.BONES.items()}

    # ---- body
    def trunk(s, pc, mat, girth, rump, loin=None, drop=0., k=.07, hump=0.):
        """girth, loin and rump: radii of ribcage, waist and hips."""
        H, P = s.H, s.JP; c, r = X(0, H * .80 - drop, s.zf - .16 * s.span), X(0, H * .82, s.zr + .06 * s.span); loin = loin or tuple((a + b) * .46 for a, b in zip(girth, rump)); s.c, s.r = c, r
        pc.add(ball(c, girth, euler(-5)), mat, 'Chest').add(ball(r, rump, euler(5)), mat, 'Pelvis', k).add(ball(mixv(c, r, .5) + X(0, loin[1] * .08, 0), loin), mat, 'Pelvis', k * 1.3)
        if hump: pc.add(ball(X(0, H * .92, s.zf - .02 * s.span), (girth[0] * .52, girth[1] * (.45 + hump), girth[2] * .52)), mat, 'Chest', k)
        if s.NECK: chain_ = [P[n] for n in s.NECK] + [P['Head']]; pc.add(limb(c + X(0, girth[1] * .18, girth[2] * .35), chain_[0], girth[0] * .92, s.nr[0]), mat, 'Chest', k); [pc.add(limb(a, b, u, v), mat, n, k * .5) for a, b, u, v, n in zip(chain_, chain_[1:], s.nr, s.nr[1:], s.NECK)]
        if s.TAIL:
            chain_ = [P[n] for n in s.TAIL]; chain_.append(chain_[-1] * 2 - chain_[-2]) if len(chain_) > 1 else chain_.append(chain_[-1] + X(0, -.1, -.08)); pc.add(limb(r - X(0, -rump[1] * .3, rump[2] * .5), chain_[0], s.tr[0] * 1.25, s.tr[0]), mat, 'Pelvis', k * .6); [pc.add(limb(a, b, u, v), mat, n, k * .3) for a, b, u, v, n in zip(chain_, chain_[1:], s.tr, s.tr[1:], s.TAIL)]
        return pc
    def limbs(s, pc, mat, r, low=None, foot='paw', claw='claw', toe=1., k=.05, only=None):
        """r: for each pair of legs, radii at shoulder or haunch, elbow or stifle, and wrist or hock. low: material below the elbow."""
        low = low or mat; H = s.H
        for i, (a, b, c) in enumerate(r):
            if only is not None and i not in only: continue
            h, n, f = (s.JP[f'{q}{i}L'] for q in ('Hip', 'Knee', 'Foot')); hb, nb, fb = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; back = i == len(s.sets) - 1; root = h * (.62, 1, 1) + X(0, .07 * H, .02 * H if back else -.03 * H)
            pc.pair(ball(mixv(root, n, .30), (a * .82, np.linalg.norm(root - n) * .52, a * (1.18 if back else 1.05)), None), mat, hb, k * 1.2).pair(path([root, mixv(h, n, .45) + X(.004, 0, .03 * H if back else -.03 * H), n], [a, a * .78, b]), mat, hb, k).pair(ball(n, b * 1.08), mat, nb, .02)
            pc.pair(path([n, mixv(n, f, .32) + X(0, 0, -.045 * H if back else .012 * H), f], [b * 1.02, b * .96 if not back else b * 1.02, c]), low, nb, .02).pair(ball(f, c * 1.13), low, fb, .012)
            m = mixv(n, f, .27); L = np.linalg.norm(n - f)
            if back: pc.pair(path([root + X(.01, -.01 * H, a * .62), n + X(0, .03 * H, b * .30)], [a * .60, b * .72]), mat, hb, k * .4).pair(path([root + X(.012, -.02 * H, -a * .80), mixv(h, n, .7) + X(.004, 0, -a * .62), m + X(0, 0, -b * .55)], [a * .55, a * .42, b * .30]), mat, hb, k * .4).pair(ball(m + X(b * .20, 0, -b * .25), (b * .62, L * .27, b * .80)), low, nb, k * .3)
            else: pc.pair(path([root + X(.006, .12 * H, -a * .25), root + X(.014, .0, a * .10), n + X(.006, .05 * H, b * .2)], [a * .42, a * .56, b * .62]), mat, hb, k * .4).pair(path([root + X(.012, .02 * H, -a * .85), n + X(.004, .015 * H, -b * .55)], [a * .58, b * .60]), mat, hb, k * .4).pair(ball(m + X(b * .22, .01 * H, b * .22), (b * .58, L * .28, b * .66)), low, nb, k * .3)
            if back: pc.pair(limb(mixv(n, f, .45) + X(0, 0, -.05 * H), f + X(0, .012, -c * 1.0), c * .42, c * .5), low, nb, .014)  # tendon to the point of the hock
            g = X(f[0], .040 * toe, f[2] + (.045 if not back else .06) * H); pc.pair(limb(f, g, c * .98, c * .98), low, fb, .012); getattr(s, foot)(pc, g, c, low, claw, fb, toe)
        return pc
    def paw(s, pc, g, c, mat, claw, b, toe):
        pc.pair(ball(g + X(0, -.004, .012) * toe, (c * 1.35, .036 * toe, c * 1.5)), mat, b, .014)
        for q in (-1.15, -.38, .38, 1.15):
            d = X(np.sin(q * .55), 0, np.cos(q * .55)); p = g + d * c * 1.25; pc.pair(path([p, p + d * .034 * toe + X(0, .012, 0) * toe, p + d * .064 * toe - X(0, .010, 0) * toe], [.022 * toe, .023 * toe, .017 * toe]), mat, b, .008)
            K = s.talon; pc.pair(path([p + d * .064 * toe + X(0, .006, 0) * toe, p + d * (.066 + .026 * K) * toe + X(0, .002 + .004 * K, 0) * toe, p + d * (.066 + .050 * K) * toe - X(0, .022, 0) * toe], [.0098 * toe, .0078 * toe, .0011]), claw, b, .003)
    def hoof(s, pc, g, c, mat, claw, b, toe):
        for q in (-1, 1): e = g + X(.017 * q * toe, 0, .020 * toe); pc.pair(both(path([e + X(0, .022, -.012) * toe, e + X(.002 * q, -.018, .022) * toe], [.022 * toe, .031 * toe], 3, ((1, 0, 0), .72)), half((0, -1, 0), (0, .001, 0))), claw, b, .003)
        for q in (-1, 1): pc.pair(limb(g + X(.018 * q, .040, -.018) * toe, g + X(.022 * q, .020, -.032) * toe, .0095 * toe, .005 * toe), claw, b, .003)
    def pad(s, pc, g, c, mat, claw, b, toe):
        """Pillar foot: a stump with nails."""
        pc.pair(limb(X(g[0], .05 * toe, g[2] - .01), X(g[0], .030 * toe, g[2]), c * 1.25, c * 1.42), mat, b, .02)
        for q in (-1.1, -.37, .37, 1.1): d = X(np.sin(q * .7), 0, np.cos(q * .7)); pc.pair(ball(X(g[0], .022 * toe, g[2]) + d * c * 1.36, (.020 * toe, .022 * toe, .017 * toe)), claw, b, .004)

    # ---- head
    def eyes(s, at, r, turn=0):
        c = s.JP['Head'] + euler(turn) @ X(at[0] * 1.03, at[1], at[2] + r * .12); return [(tuple(c), r), (tuple(c * (-1, 1, 1)), r)]
    def skull(s, pc, size, snout, eye, turn=0, gape=10, fang=1., teeth=8, hide='hide', fine='fine', nose='nose', brow=1., nostril=.009, grass=False):
        """A mammal's head on the joint Head. size: radii of the cranium. snout: (length, height at root, width and height at tip, drop). eye: (x, y, z, radius). grass: no canines, a flat row in front."""
        Q = euler(turn); O = s.JP['Head']; Y = s.Y = lambda x, y, z: O + Q @ X(x, y, z); w, h, d = size; L, h0, w1, h1, dy = snout; z0 = d * .55; tip = z0 + L; JQ = Q @ euler(gape); A = s.JP['Jaw']; W = Q.T @ (A - O); Z = s.Z = lambda x, y, z: A + JQ @ (X(x, y, z) - W)
        pc.add(ball(Y(0, 0, 0), (w, h, d), Q), hide, 'Head', .03).pair(ball(Y(w * .60, -h * .34, d * .18), (w * .52, h * .62, d * .66), Q), hide, 'Head', .025)
        pc.add(path([Y(0, h * .10, z0 * .4), Y(0, dy * .45, z0 + L * .42), Y(0, dy, tip - h1 * .55)], [h0, (h0 + h1) * .52, h1], 8, ((1, 0, 0), w1 / h1)), fine, 'Head', .028).pair(path([Y(w * .22, h * .62, z0 * .3), Y(w * .20, h * .34, z0 + L * .15), Y(w1 * .45, dy + h1 * .62, tip - L * .22)], [h0 * .30, h0 * .26, h1 * .28]), fine, 'Head', .02)
        ex, ey, ez, er = eye; pc.pair(path([Y(ex * .55, ey + er * 1.30, ez + er * .7), Y(ex * .98, ey + er * 1.85 * brow, ez + er * .35), Y(ex * 1.22, ey + er * 1.0, ez - er * 1.4)], [er * .75, er * .85 * brow, er * .55]), fine, 'Head', er * .9).pair(path([Y(ex * .7, ey - er * 1.35, ez + er * .9), Y(ex * 1.15, ey - er * 1.35, ez - er * .4)], [er * .6, er * .55]), fine, 'Head', er * .9)
        pc.cuts(ball(Y(ex * 1.04, ey, ez + er * .35), (er * 1.22, er * .98, er * 1.45), Q), er * .25, 'void'); pc.pair(ball(Y(ex * 1.03, ey, ez + er * .12), er), 'eye', 'Head')
        pc.add(ball(Y(0, dy + h1 * .32, tip), (w1 * .62, h1 * .48, h1 * .55), Q), nose, 'Head', .010).cuts(ball(Y(w1 * .32, dy + h1 * .30, tip + h1 * .40), (nostril, nostril * .78, nostril * 1.6), Q @ euler(0, 28)), .003, 'void')
        ym = dy - h1 * .50; pc.cut(union(box(Y(0, ym - .012, z0 + L * .52), (w1 * .80, .017, L * .62), Q, .012), box(Y(0, ym - .010, z0 * .75), (w * .52, .014, d * .42), Q, .012)), .006, 'gum')
        jl, jw = tip - h1 * .15, w1 * .86; pc.pair(path([Z(w * .62, -h * .42, d * .02), Z(w * .56, ym - .038, z0 * .9), Z(jw * .78, ym - .036, z0 + L * .55), Z(jw * .34, ym - .030, jl)], [h * .30, h0 * .42, h1 * .44, h1 * .40]), fine, 'Jaw', .014).add(path([Z(0, ym - .046, z0 * .7), Z(0, ym - .044, z0 + L * .5), Z(0, ym - .038, jl - .006)], [h0 * .44, h1 * .50, h1 * .42], 6, ((1, 0, 0), 1.35)), fine, 'Jaw', .018)
        pc.add(path([Z(0, ym - .020, z0 * .8), Z(0, ym - .008, z0 + L * .5), Z(0, ym - .014, jl - .03)], [w1 * .40, w1 * .40, w1 * .24], 6, ((0, 1, 0), .45)), 'tongue', 'Jaw', .003)
        side = lambda t: w1 * .74 * np.sqrt(max(1 - max(t - .45, 0) ** 2 * 2.6, .05))
        for i in range(teeth):
            t = (i + .3) / teeth; z = z0 * .75 + (jl - z0 * .75) * t; e = (.75 + .5 * (i % 2)) * (1.25 if t < .35 else .85) * (.6 if grass else 1); big = fang * 2.6 if i == teeth - 2 and not grass else e; x = side(t)
            pc.pair(path([Y(x, ym + .006, z), Y(x * 1.03, ym - .007 * big, z + .002), Y(x * .98, ym - .016 * big, z - .003 * big)], [.0064 * big ** .5, .0052 * big ** .5, .0011]), 'tooth', 'Head', .002).pair(path([Z(x * .92, ym - .022, z + .006), Z(x * .96, ym - .012 + .006 * big, z + .008), Z(x * .90, ym - .010 + .013 * big, z + .006)], [.0060 * big ** .5, .0050 * big ** .5, .0011]), 'tooth', 'Jaw', .002)
        for i in (-1.5, -.5, .5, 1.5): pc.add(limb(Y(i * w1 * .22, ym + .004, tip - h1 * .30), Y(i * w1 * .22, ym - .011, tip - h1 * .26), .0052, .0034), 'tooth', 'Head', .001).add(limb(Z(i * w1 * .19, ym - .024, jl - .002), Z(i * w1 * .19, ym - .010, jl), .0048, .0032), 'tooth', 'Jaw', .001)
        return pc
    def ear(s, pc, at, out, L, w, mat, inner=None, bone='Head'):
        """Leaf-shaped ear from at (head axes) towards out."""
        o = s.Y(*at); d = unit(s.Y(*out) - s.Y(0, 0, 0)); f = unit(np.cross(np.cross(d, (0, .2, 1)), d)); outer = path([o, o + d * L * .5, o + d * L], [w * .62, w * .60, w * .06], 6, (f, .42)); pc.pair(outer, mat, bone, .010).cuts(path([o + d * L * .16 + f * w * .30, o + d * L * .52 + f * w * .30, o + d * L * .86 + f * w * .10], [w * .34, w * .36, w * .05], 5, (f, .45)), .004, inner)

    # ---- coat
    def locks(s, pc, mat, line, up, L, r, n, bone, spread=.35, lay=(0, -.25, -1), seed=1, snap=None, rows=1, wide=0.):
        """Tufts along a line of (y, z) or (x, y, z) points: they stand up and lie back. bone: name or z → name."""
        rng = np.random.default_rng(seed); bare = None if snap is None else snap.d.copy(); q = curve([p if len(p) == 3 else (0, *p) for p in line], 10); t = np.linspace(0, 1, len(q))
        for j in range(n):
            u = rng.random() if rows > 1 else (j + .5) / n; p = X(*[np.interp(u, t, q[:, a]) for a in range(3)]) + X(rng.uniform(-1, 1) * wide, 0, 0)
            if snap is not None: o = unit(X(*up)); p = snap.fall(p + o * .25, -o, .8, bare)
            e = unit(X(*up) + rng.normal(size=3) * spread * (1, .4, .6)); l = (L(u) if callable(L) else L) * rng.uniform(.7, 1.3); w = r * rng.uniform(.8, 1.2); d = unit(X(*lay)); pc.add(path([p - e * w, p + e * l * .45 + d * l * .18, p + e * l * .75 + d * l * .62], [w, w * .74, .0016], 4, (e, .62)), mat, bone(p[2]) if callable(bone) else bone, w * .4)
        return pc
