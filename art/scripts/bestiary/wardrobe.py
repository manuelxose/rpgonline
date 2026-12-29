"""What the human figures of the bestiary wear: every garment is laid over the anatomical base of its owner, so it follows that body.

b = Body('name', 1.7, macros, targets, ...); then b.head(), b.hands(), b.skin(), b.tunic(), b.skirt(), b.sleeves(), b.hood(), b.cape(), b.boots(), b.belt().
Sizes are given for a figure of 1.70 cells and grow with it (b.k).
"""
import copy
import numpy as np
import human
from anatomy import *


class Body:
    def __init__(s, name, height, macros=None, targets=None, scale=None, over=None, extra=None, **pose):
        s.B = human.base(name, height, macros, targets, scale, **pose); s.h, s.k = height, height / 1.7; s.H = H = s.B[2]; s.J = human.joints(H, **(over or {})); s.parents = {}
        for n, (p, at) in (extra or {}).items(): s.J[n] = np.array(at(s.J) if callable(at) else at, float); s.parents[n] = p
        s.BONES = rig(s.J, s.parents); s.EL, s.ER = H['eyeL'], H['eyeR']; s.MO = lips(s.B); s.HC = V(0, s.EL[1] + .028 * s.k, s.J['Head'][2] + .012 * s.k); s.NY, s.WY = s.J['Neck'][1], s.J['Spine'][1] + .06 * s.k; s._form = None; s.cuffs = 0
    @property
    def form(s):
        if s._form is None: s._form = Piece('form', .0068 * s.k, s.B[0].min(0) - .03, s.B[0].max(0) + .03, 0); s._form.mesh_in(s.B[0], s.B[1], 'x')
        return s._form
    def bones(s, wide=1., only=None): return [b for b in human.bones(s.J, s.h, wide) if not only or b[1].startswith(only)]
    def eyes(s, r=.0112, out=.0025): return [(tuple(s.EL + (0, 0, out * s.k)), r * s.k), (tuple(s.ER + (0, 0, out * s.k)), r * s.k)]
    def z(s, x, y): return front(s.B, x, y, .006 * s.k)
    def V(s, *v): return V(*v) * s.k

    # ---- the body itself
    def head(s, mat='skin', eye='eye', lip=None, brow=None, tris=7000, vox=.0021, r=.0112, out=.0025, low=.10):
        k, HC, J = s.k, s.HC, s.J; pc = flesh('head', s.B, J, vox * k, tris, mat, V(-.105 * k, s.NY - low * k, HC[2] - .145 * k), V(.105 * k, s.H['crown'][1] + .03 * k, HC[2] + .165 * k), .02 * k)
        pc.bones = [(ball(HC, s.V(.075, .1, .1)), 'Head'), (ball(J['Jaw'] + s.V(0, -.045, .06), s.V(.03, .02, .03)), 'Jaw'), (limb(J['Neck'], J['Head'] - s.V(0, .02, 0), .045 * k), 'Neck'), (ball(J['Neck'] - s.V(0, .09, 0), s.V(.12, .05, .08)), 'Chest')]
        if lip: pc.tint(ball(s.MO + s.V(0, -.001, -.002), s.V(.0175, .0052, .014)), lip)
        if eye: [pc.cut(ball(V(*c) + (0, -.0006 * k, q * .96), s.V(.0136, .0056, .0095), euler(0, 0, 5 if c[0] > 0 else -5)), .0014 * k).add(ball(c, q), eye, 'Head') for c, q in s.eyes(r, out)]  # the lids always open
        if brow: by = s.EL[1] + .0175 * k; X = lambda x, y, d: (x * k, by + y * k, s.z(x * k, by + y * k) + d * k); pc.pair(path([X(.012, -.002, 0), X(.027, .0045, 0), X(.047, .0005, -.001)], [.0019 * k, .0027 * k, .001 * k]), brow, 'Head')
        return pc
    def whiskers(s, pc, head, mat, n, L, r=.0027, seed=1, tash=.026, wide=1.3):
        """Beard and moustache, hair by hair: each one starts in the skin it grows from and lies along the jaw before it falls."""
        rng = np.random.default_rng(seed); k, my = s.k, s.MO[1]; z = V(0, 0, 1)
        for i in range(n):
            a = rng.uniform(-1, 1); t = rng.uniform(); o = unit(V(np.sin(a * wide), -.35 * t, np.cos(a * wide))); c = V(0, my + (-.013 - .040 * t + .034 * a * a) * k, s.HC[2] - .010 * k); p = head.fall(c + o * .18 * k, -o, .2 * k); l = L * k * (1 - .62 * abs(a)) * rng.uniform(.65, 1.15); w = rng.uniform(-.004, .004, 3) * k; side = V(-.30 * p[0], 0, 0)
            pc.add(path([p - o * .003 * k, p + o * .0035 * k - V(0, l * .16, 0), p + o * .0045 * k - V(0, l * .55, 0) + side * .5 + w, p + o * .001 * k - V(0, l, 0) + side + w * 1.6], [r * .8 * k, r * 1.15 * k, r * .9 * k, .0012], 5), mat, 'Jaw', .0022)
        for i in range(n // 2):
            m, u = (-1) ** i, rng.uniform(); p = head.fall(V(m * (.002 + .030 * u) * k, my + (.0135 - .010 * u) * k, s.HC[2] + .2 * k), -z, .25 * k); d = unit(V(m * (.75 + .5 * u), -.55 - .75 * u, .05 - .5 * u)); l = tash * k * rng.uniform(.75, 1.2)
            pc.add(path([p - z * .002 * k, p + z * .0030 * k + d * l * .35, p + z * .0012 * k + d * l], [r * .7 * k, r * .85 * k, .0012], 5), mat, 'Head', .0016)
        return pc
    def hands(s, mat='hand', cuff=.12, vox=.0028, tris=3800):
        """Hands and wrists; cuff is how much of the forearm comes with them."""
        k, J = s.k, s.J; at = lambda a, b, t: J[a] * (1 - t) + J[b] * t; y = min(J['WeaponL'][1], J['WeaponR'][1]); top = max(at('HandL', 'ForearmL', cuff * 2)[1], at('HandR', 'ForearmR', cuff * 2)[1]); x = max(abs(J['WeaponL'][0]), abs(J['WeaponR'][0])) + .1 * k; zz = [J[n + q][2] for n in ('Hand', 'Weapon', 'Forearm') for q in 'LR']
        pc = Piece('hands', vox * k, (-x, y - .13 * k, min(zz) - .1 * k), (x, top + .06 * k, max(zz) + .13 * k), tris); pc.mesh_in(s.B[0], s.B[1], mat); pc.blend = .028 * k
        if s.cuffs:  # thinner inside the sleeve, so that no bend pushes the wrist through the cloth
            X, Y, Z = np.meshgrid(*pc.ax, indexing='ij', sparse=True)
            for q in 'LR': E, H = J['Forearm' + q], J['Hand' + q]; a = (H - E).astype(F); u = 1 + ((X - F(E[0])) * a[0] + (Y - F(E[1])) * a[1] + (Z - F(E[2])) * a[2]) / F(a @ a); near = X * (1 if q == 'L' else -1) > 0; pc.d += F(.013 * k) * step(s.cuffs - .03, s.cuffs - .14, u) * near
        arms = union(*[limb(at('Hand' + q, 'Forearm' + q, cuff * 2), J['Hand' + q], .055 * k, .05 * k) for q in 'LR'], *[ball(J['Weapon' + q] + s.V(0, -.02, .01), .105 * k) for q in 'LR'], *[limb(J['Hand' + q], J['Weapon' + q], .055 * k) for q in 'LR']); pc.cut(less(box((0, .9, 0), (3, 3, 3)), arms)); pc.least = int(2500 / COARSE[0] ** 2); pc.bones = s.bones(1., ('Forearm', 'Hand', 'Weapon')); return pc
    def skin(s, name, region, mat='skin', vox=.0042, tris=6000, blend=.03):
        lo, hi = np.maximum(region.lo, s.B[0].min(0) - .02), np.minimum(region.hi, s.B[0].max(0) + .02); pc = flesh(name, s.B, s.J, vox * s.k, tris, mat, lo, hi, blend * s.k); pc.cut(less(box((0, .9, 0), (3, 3, 3)), region)); return pc

    # ---- regions
    def torso(s, low=-.02, high=0.): return both(box((0, (s.WY + s.NY) / 2, 0), (.24 * s.k, (s.NY - s.WY) / 2 + .08 * s.k, .3 * s.k)), box((0, (s.WY + low * s.k + s.NY + high * s.k) / 2, 0), (1, (s.NY + high * s.k - s.WY - low * s.k) / 2, 1)))
    def arm(s, side, a=0., b=1., r=.075):
        """Along the arm: 0 shoulder, 1 elbow, 2 wrist."""
        J = s.J; P = [J['Arm' + side], J['Forearm' + side], J['Hand' + side]]; at = lambda t: P[int(min(t, 1.999))] * (1 - (t - int(min(t, 1.999)))) + P[int(min(t, 1.999)) + 1] * (t - int(min(t, 1.999))); q = [at(a)] + ([P[1]] if a < 1 < b else []) + [at(b)]; return union(*[limb(u, v, r * s.k, (r - .012) * s.k) for u, v in zip(q, q[1:])])
    def leg(s, side, a=0., b=2., r=.1):
        J = s.J; P = [J['Thigh' + side], J['Shin' + side], J['Foot' + side]]; at = lambda t: P[int(min(t, 1.999))] * (1 - (t - int(min(t, 1.999)))) + P[int(min(t, 1.999)) + 1] * (t - int(min(t, 1.999))); q = [at(a)] + ([P[1]] if a < 1 < b else []) + [at(b)]; return union(*[limb(u, v, r * s.k, (r - .02) * s.k) for u, v in zip(q, q[1:])])

    # ---- clothes
    def piece(s, name, vox, tris, lo=(-.5, 0, -.5), hi=(.5, 1.75, .5), blend=.028, wide=1.): pc = Piece(name, vox * s.k, V(*lo) * s.k, V(*hi) * s.k, tris, blend=blend * s.k); pc.bones = s.bones(wide); return pc
    def armless(s, pc, t=.3):
        """Cuts the arms off a sculpt from t of the way to the elbow."""
        J, k = s.J, s.k; [pc.cut(union(limb(J['Arm' + q] * (1 - t) + J['Forearm' + q] * t, J['Forearm' + q], .085 * k), limb(J['Forearm' + q], J['Weapon' + q], .090 * k))) for q in 'LR']; return pc
    def trunk(s, pc):
        """A copy of a sculpt without its arms: what is wound about the body must not catch on them."""
        T = copy.copy(pc); T.d, T.m = pc.d.copy(), pc.m.copy(); return s.armless(T)
    def cover(s, pc, region, mat, off=.003, thick=.022, rim=0., bone=None):
        if region.lo[1] < s.J['ShinL'][1] + .1 * s.k < region.hi[1]:  # breeches: a hand that hangs beside the thigh is not theirs
            leg = union(*[p for p, n in s.bones() if n[:-1] in ('Thigh', 'Shin') or n == 'Pelvis']); hand = union(*[p for p, n in s.bones() if n[:-1] in ('Forearm', 'Hand', 'Weapon')]); r = region
            region = Prim(r.lo, r.hi, lambda x, y, z: np.maximum(r(x, y, z), (leg(x, y, z) - hand(x, y, z)) * F(.5)))
        return pc.shell(s.form, off * s.k, thick * s.k, region, mat, bone, rim * s.k)
    def sleeves(s, pc, mat, a=0., b=1.9, off=.004, thick=.02, wide=.09, folds=.0):
        if pc.d.min() > 0: pc.bones = s.bones(1., ('Clavicle', 'Chest', 'Arm', 'Forearm', 'Hand', 'Weapon'))  # sleeves on their own: a wide cuff beside the hip is still sleeve
        s.cuffs = b; J, trunk = s.J, union(*[p for p, n in s.bones() if n in ('Pelvis', 'Spine', 'Chest', 'ThighL', 'ThighR')])
        for q in 'LR':
            mid = J['Arm' + q] * .6 + J['Forearm' + q] * .4
            def own(x, y, z, r=s.arm(q, a, b, wide), up=limb(J['Arm' + q], mid, .033 * s.h), low=union(limb(mid, J['Forearm' + q], .033 * s.h), limb(J['Forearm' + q], J['Hand' + q], .026 * s.h))):  # no scrap of the trunk beside the arm
                d = low(x, y, z); return np.maximum(r(x, y, z), np.where(up(x, y, z) < d, F(-1), (d - trunk(x, y, z)) * F(.5)))
            r = s.arm(q, a, b, wide); pc.shell(s.form, off * s.k, thick * s.k, Prim(r.lo, r.hi, own), mat, None)
        return pc
    def skirt(s, pc, mat, top=None, hem=.02, r=(.105, .26), ry=1.06, folds=(13, .024), power=1.2, ragged=.012, slit=None, thick=.0056, flare=.09, z0=0., seed=0.):
        """Cloth hung from the waist. slit=(angle, half-width in radians) leaves it open there."""
        k = s.k; top = s.WY / k + .02 if top is None else top; n, amp = folds; hug = None
        if abs(top * k - s.WY) < .09 * k: hug = s.waist(top, ry, z0); more = np.clip(r[0] - hug[1].mean(), 0, .06) * .6 + .009  # gathered on the body itself, or it would stand open like a box
        def f(x, y, z):
            x, y, z = x / F(k), y / F(k), z / F(k) - F(z0); a = np.arctan2(x, z); u = np.clip((F(top) - y) / F(top - hem), 0, 1); r0 = r[0] if hug is None else r[0] + (np.interp(a, *hug).astype(F) + F(more) - r[0]) * step(.055, .0, F(top) - y - .035); rr = r0 + flare * step(0, .24, u) + (r[1] - r[0] - flare) * u ** power + (.001 + amp * step(.05, .85, u)) * np.sin(n * a + 1.6 * np.sin(2 * a + 1 + seed) + seed) + amp * .45 * u * np.sin((2 * n + 3) * a + 3 * u + seed); R = np.sqrt(x * x + (z * F(ry)) ** 2)
            low = hem + ragged * (np.sin(9 * a + seed) + .7 * np.sin(5 * a + 2 + seed) + .9 * np.sin(23 * a) * np.sin(3 * a + seed) + .5 * np.sin(41 * a)); d = np.maximum(np.abs(R - rr) - F(thick), np.maximum(low - y, y - F(top)))
            if slit: b = np.abs((a - slit[0] + np.pi) % (2 * np.pi) - np.pi); d = np.maximum(d, (slit[1] * (.35 + .65 * u) - b) * R)
            return d * F(.78 * k)
        e = (r[1] + amp * 2.2) * k; pc.add(Prim((-e, (hem - ragged * 3.2) * k, -e / ry + z0 * k), (e, (top + .005) * k, e / ry + z0 * k), f), mat); return pc
    def waist(s, top, ry, z0):
        """How far the trunk reaches in every direction at a height, measured as skirt() does."""
        A = np.linspace(-np.pi, np.pi, 65); q = np.linspace(.02, .34, 90); out = []
        for a in A:  # outward from the middle: from outside the arms would be in the way
            o = V(np.sin(a), 0, np.cos(a)); d = s.form.sample(((V(0, top, z0) + o * q[:, None]) * s.k).astype(F)); i = np.flatnonzero(d > 0); m = q[i[0]] if len(i) else .1; out.append(m * np.hypot(o[0], o[2] * ry))
        return A, np.array(out)
    def follow(s, legs=.36, high=.16, drop=.5, back=None, shin=0.):
        """Weights of a gown: trunk above, hips and thighs below. drop: how far under the waist it is all theirs. back: how much its rear goes with the thighs, when it is not the same. shin: how much of the rear, below the knee, goes with the calf, so that a bent leg does not come out through it."""
        WY, k = s.WY, s.k; KY = s.J['ShinL'][1]
        def w(P):
            x, y = P[:, 0], P[:, 1]; q = legs if back is None else back + (legs - back) * step(-.11 * k, .02 * k, P[:, 2]); d = step(WY, WY - drop * k, y); c = step(WY, WY + high * k, y); sp = step(WY - .06 * k, WY + .04 * k, y); l = step(-.12 * k, .12 * k, x); n = shin * step(KY + .08 * k, KY - .16 * k, y) * step(.06 * k, -.08 * k, P[:, 2]) if shin else 0; t = 1 - n; return dict(Chest=c, Spine=(1 - c) * (1 - d) * sp, Pelvis=((1 - c) * (1 - d) * (1 - sp) + d * (1 - 2 * q) * .62) * t, Skirt=d * (1 - 2 * q) * .38 * t, ThighL=d * 2 * q * l * t, ThighR=d * 2 * q * (1 - l) * t, **(dict(ShinL=d * n * l, ShinR=d * n * (1 - l)) if shin else {}))
        w.bare = union(*[s.arm(q, .34, 1.5, .068) for q in 'LR']); return w  # what is fixed to the trunk must not carry a length of sleeve
    def lining(s, mat, high=0., tris=1100):
        """The trunk under a shirt, closed at the shoulders: what shows between the back and a sleeve when the arm goes forward is cloth, and not the hollow of the figure."""
        pc = s.piece('forro', .0052, tris, (-.34, .80, -.36), (.34, 1.62, .42)); T = s.trunk(s.form); pc.shell(s.armless(T, .12), .001 * s.k, .008 * s.k, s.torso(high=high), mat, None); pc.weigh = s.follow(.42); pc.weigh.bare = box((0, 9, 0), (.01, .01, .01)); return pc
    def flank(s, a=.16, r=.105, sleeve=False):
        """What lies nearer to an upper arm than to the trunk: a shirt sewn to the trunk leaves scraps of sleeve there, which would hang in the air when the arm lifts. sleeve: the other way about, what a sleeve must not keep of the flank."""
        J = s.J; trunk = union(*[p for p, n in s.bones() if n in ('Pelvis', 'Spine', 'Chest')]); out = []
        for q in 'LR':
            up = union(limb(J['Arm' + q], J['Forearm' + q], .033 * s.h), limb(J['Forearm' + q], J['Hand' + q], .026 * s.h)); near = s.arm(q, a, 1.6, r)
            out.append(Prim(near.lo, near.hi, lambda x, y, z, near=near, up=up: np.maximum(near(x, y, z), (up(x, y, z) - trunk(x, y, z)) * F(-.5 if sleeve else .5) + F(.004))))
        return union(*out)
    def hood(s, pc, mat, open_=(.066, .098), drop=.0, peak=.05, mantle=.16, folds=(9, .008), hem=.17, gap=.35, thick=.005, ragged=.012, sag=0.):
        """Cowl with a deep opening and the mantle that falls from it over the shoulders."""
        k, c = s.k, s.HC; NY = s.NY / k; cy = c[1] / k; cz = c[2] / k; n, amp = folds
        def f(x, y, z):
            x, y, z = x / F(k), y / F(k) - F(cy), z / F(k) - F(cz); zz = z + F(.012); u = np.clip((F(-.03) - y) / F(cy - .03 - NY + hem), 0, 1); a = np.arctan2(x, zz)
            q = np.sqrt((x / F(.1)) ** 2 + ((y - F(.004)) / F(.128)) ** 2 + (zz / np.where(zz > 0, F(.13), F(.118) + F(peak) * np.clip(y * 6, 0, 1))) ** 2); cap = np.maximum(np.abs(q - 1) * F(.108) - F(thick), F(-.05) - y)
            r = .1 + mantle * u ** 1.5 + .012 * np.sin(u * 6) + (.002 + amp * u) * np.sin(n * a + 1.3 * np.sin(2 * a)) + .4 * amp * u * np.sin(21 * a + 2); R = np.sqrt((x * (1 - .16 * u)) ** 2 + (zz * F(.92)) ** 2); low = -(cy - NY + hem) + ragged * (np.sin(7 * a) + np.sin(17 * a + 1) * .8 + .6 * np.sin(29 * a)) - F(.0); drape = np.maximum(np.abs(R - r) - F(thick), np.maximum(np.maximum(low - y, y - F(-.03)), (gap * step(.75, .1, u) + .02 - np.abs(a)) * R))
            hole = np.where(z > .01, (np.sqrt((x / F(open_[0])) ** 2 + ((y + F(.022 + drop)) / F(open_[1])) ** 2) - 1) * F(min(open_)), F(.05)); return np.minimum(np.maximum(cap, -hole), np.maximum(drape, -hole)) * F(.72 * k)
        e = (.11 + mantle + amp * 2) * 1.2; lo, hi = V(-e, NY - hem - ragged * 3, cz - e), V(e, cy + .145, cz + max(e, .15)); q = Prim(lo * k, hi * k, f); pc.add(q, mat); return pc
    def mantle(s, high=.02, low=.16):
        """Weights of a hood: the cowl turns with the head, its fall stays on the chest."""
        NY, k = s.NY, s.k
        def w(P): u = step(NY - .02 * k, NY + .09 * k, P[:, 1]); o = step(.15 * k, .24 * k, np.abs(P[:, 0])) * (1 - u) * .45; l = P[:, 0] > 0; return dict(Head=u * .9, Neck=u * .1, Chest=(1 - u) - o, ArmL=o * l, ArmR=o * ~l)
        return w
    def cape(s, pc, mat, top=None, hem=.12, r=(.12, .26), open_=(1.9, 1.25), folds=(9, .02), ragged=.03, thick=.0052, z0=-.012, seed=0.):
        k = s.k; top = s.NY / k - .005 if top is None else top; n, amp = folds
        def f(x, y, z):
            x, y, z = x / F(k), y / F(k), z / F(k) - F(z0); a = np.arctan2(x, -z); u = np.clip((F(top) - y) / F(top - hem), 0, 1); rr = r[0] + .075 * np.minimum(u * 5, 1) + (r[1] - r[0] - .075) * u + (.004 + amp * u) * np.sin(n * a + 1.3 * np.sin(3 * a + seed) + 2 * u) + .35 * amp * np.sin(17 * a + 1.7 + seed); R = np.sqrt((x * F(.96)) ** 2 + (z * F(1.1)) ** 2)
            low = hem + ragged * (1.3 * np.sin(3.1 * a + .6 + seed) + np.sin(11 * a) * np.sin(4 * a + 1) + .7 * np.sin(23 * a)); side = (np.abs(a) - (open_[0] + (open_[1] - open_[0]) * u + .06 * np.sin(14 * y))) * R; return np.maximum(np.maximum(np.abs(R - rr) - F(thick), side), np.maximum(low - y, y - F(top))) * F(.78 * k)
        e = (r[1] + amp * 1.6) * 1.05; pc.add(Prim((-e * k, (hem - ragged * 3.2) * k, (z0 - e) * k), (e * k, (top + .004) * k, (z0 + e * .75) * k), f), mat); return pc
    def hang(s):
        """Weights of a cape."""
        T, L = s.NY, s.J['Hem'][1]
        def w(P): y = P[:, 1]; t = (T - y) / (T - L); low = step(.55, 1.1, t); mid = step(.08, .4, t); return dict(Chest=np.maximum(1 - mid, .02), Cape=mid * (1 - low), Hem=mid * low)
        return w
    def boots(s, pc, mat, high=1.15, sole='strap', off=.006, thick=.018, cuff=.012):
        for q, m in (('L', 1), ('R', -1)):
            f, t = s.J['Foot' + q], s.J['Toes' + q]; k = s.k; pc.shell(s.form, off * k, thick * k, union(s.leg(q, high, 2., .085), limb(f, t + s.V(0, 0, .09), .075 * k, .07 * k)), mat, None, cuff * k if cuff > .02 else 0.)
            pc.add(both(limb(V(f[0], .012 * k, f[2] - .045 * k), V(t[0], .012 * k, t[2] + .062 * k), .037 * k, .043 * k, ((0, 1, 0), .6)), half((0, -1, 0), (0, .0, 0))), sole, 'Foot' + q, .006 * k); p = s.leg(q, high, high + .06, .1); pc.shell(s.form, off * k * 1.8, thick * k, p, mat, None, .004 * k)
        return pc
    def belt(s, pc, mat, y=None, wide=.02, off=.014, thick=.012, buckle='iron', tilt=(3, 0, -3), bone='Spine'):
        k = s.k; y = s.WY if y is None else y; pc.shell(s.form, off * k, thick * k, both(box((0, y, 0), (.3 * k, wide * k, .3 * k), euler(*tilt)), box((0, y, 0), (.2 * k, .2 * k, .3 * k))), mat, bone, .002 * k)
        if buckle: c = V(0, y, s.z(0, y) + (off + thick * .6) * k); pc.add(both(ring(c, (0, .1, 1), wide * 1.15 * k, .0052 * k), box(c, s.V(wide * 1.05, wide * 1.2, .03))), buckle, bone).add(limb(c - s.V(wide, 0, 0), c + s.V(wide * .9, 0, .003), .0035 * k), buckle, bone)
        return pc
    def rope(s, y, r, thick, mat, pc, bone='Spine', dip=.02, z0=0., n=22):
        """r: radius of the turn, or, under 6 cm, how far it lies from the body itself."""
        k = s.k; hug = s.waist(y / k, 1., z0) if r < .06 else None; R = lambda t: r if hug is None else r + np.interp((t + np.pi) % (2 * np.pi) - np.pi, *hug); c = .9 if hug is None else 1.
        return pc.add(path([(np.sin(t) * R(t) * k, y - dip * k * max(0, np.cos(t)) ** 2 + .004 * k * np.sin(3 * t), (np.cos(t) * R(t) * c + z0) * k) for t in np.linspace(0, 2 * np.pi, n)], thick * k), mat, bone, .002 * k)


def feather(root, tip, wide, thick=.004, bend=.1, n=(0, 0, 1)):
    """A quill with its vane: long flat leaf."""
    root, tip = np.asarray(root, float), np.asarray(tip, float); L = np.linalg.norm(tip - root); u = unit(tip - root); v = unit(np.cross(n, u)); return plate([(0, -.18 * wide), (.12 * L, -.42 * wide), (.6 * L, -.5 * wide), (.9 * L, -.3 * wide), (L, 0), (.92 * L, .3 * wide), (.55 * L, .5 * wide), (.1 * L, .4 * wide), (0, .15 * wide)], root, u, v, thick, .8)


def blade(profile, o, u, v, thick, mat, pc, fuller=None): pc.add(plate(profile, o, u, v, thick, 1.), mat); return pc


def haft(pc, w, lo, hi, r, mat, bands=(), band='strap', bow=0.): pc.add(path([w + V(bow * .5, lo, 0), w + V(-bow, (lo + hi) / 2, 0), w + V(bow * .5, hi, 0)], [r * 1.05, r * .95, r * 1.02], 8), mat); [pc.add(ring(w + V(0, y, 0), (.15, 1, 0), r * 1.02, r * .28, 1.4), band, None, .001) for y in bands]; return pc

def crossbow(w):
    """A bough that was never straight, lashed to a stock. Its matters: wood, pale, rope and iron."""
    q = lambda x, y, z: w + V(x, y, z); x_ = Piece('ballesta', .0032, q(-.12, -.16, -.40), q(.12, .56, .40), 10500, 'WeaponR'); x_.add(path([q(0, -.12, .035), q(0, -.04, .012), q(.002, .16, .0), q(-.003, .36, .004), q(0, .47, .0)], [.026, .0185, .0205, .0195, .0165], 7, ((1, 0, 0), .8)), 'wood').add(path([q(0, -.12, .035), q(0, -.145, .070)], [.026, .034], 3, ((1, 0, 0), .6)), 'wood', None, .01)
    bow = [q(.0, .33, -.355), q(.012, .425, -.20), q(-.004, .448, -.04), q(.004, .452, .05), q(-.010, .435, .19), q(.006, .355, .335)]; x_.add(path(bow, [.0085, .0140, .0195, .0190, .0150, .0080], 8), 'pale').add(limb(q(-.004, .43, .12), q(.02, .46, .15), .0085, .006), 'pale', None, .008).add(limb(q(.010, .42, -.17), q(-.012, .45, -.20), .0080, .005), 'pale', None, .008)
    [x_.add(ring(q(0, .445 + .008 * i, .012 * (i - 1.5)), (.2 * (-1) ** i, .3, 1), .0265, .0050), 'rope') for i in range(4)]; nock = q(-.020, .155, .0); x_.add(limb(bow[0] + V(0, .004, .008), nock, .0026), 'rope').add(limb(bow[-1] + V(0, .004, -.008), nock, .0026), 'rope'); x_.add(ring(q(-.004, .505, 0), (1, 0, 0), .036, .0065), 'iron')
    x_.add(box(q(-.021, .150, 0), (.009, .015, .011), None, .003), 'iron').add(path([q(.018, .06, .0), q(.045, .02, .0), q(.040, -.055, .0)], .0052, 5), 'iron').add(limb(nock + V(-.002, 0, 0), q(-.021, .52, 0), .0048), 'pale').add(gem(q(-.021, .535, 0), (0, 1, 0), .0095, .038, .012, 4, .3), 'iron')
    return x_
