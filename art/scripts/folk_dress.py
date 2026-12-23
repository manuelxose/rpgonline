"""The people of Saradyn, stage 2: poses each body, cuts and drapes its clothes on it and grows its hair. Outside Blender (numpy, numba, Pillow).

    python art/scripts/folk_dress.py <acolyte|a|b|c>        after folk_body.py; leaves <who>_dressed.npz in FOLK_TMP for folk_bake.py

Clothes are cut on the standing body (FIT) and fall on it with folk_cloth.py; the wounded then lie or sit down with them on.
"""
import json, math, os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import folk_cloth as cloth, folk_hair as hair
from folk_mesh import *
from folk_pose import BASE, GRIP, RELAXED, Rig, skin, unit, rot

TMP = os.environ.get('FOLK_TMP') or os.path.join(os.environ.get('TEMP', '/tmp'), 'folk')
V = lambda *a: np.array(a, float)
SIDES = (('R', -1), ('L', 1))


class Body:
    def __init__(self, who):
        J = json.load(open(os.path.join(TMP, who + '_joints.json')))['joints']; self.rig = Rig(J); self.raw = load(os.path.join(TMP, who + '_body.npz'), J); self.who = who
        a = self.rig.at; self.arm = np.linalg.norm(a['ForearmL'] - a['ArmL']) + np.linalg.norm(a['HandL'] - a['ForearmL'])
        reach = lambda k, d: a['Arm' + ('L' if k > 0 else 'R')] + unit(V(k * d[0], d[1], d[2])) * self.arm * .985; d = (.4, -.13, -.92)
        self.fit = {**BASE, 'rh': ('W', *reach(-1, d)), 'lh': ('W', *reach(1, d)), 'rf': (-.12, .015, 0), 'lf': (.12, -.015, 0), 'rt': (0, -9, 0, 0), 'lt': (0, 9, 0, 0)}
    def pose(self, piece, pose, dual=True): R, P = self.rig.solve(pose); p = piece.copy(); p.co = skin(piece.co, piece.W, BONES, self.rig, R, P, dual); return p
    def lying(self, Z):
        if getattr(self, '_z', (None,))[0] is not Z: self._z = (Z, {k: self.pose(p, Z) for k, p in self.raw.items()})
        return self._z[1]
    def stand(self, **o):
        """Everything the body brings, standing; the joints with it."""
        self.fit.update(o); self.R, self.P = self.rig.solve(self.fit); self.now = {k: self.pose(p, self.fit) for k, p in self.raw.items()}; return self.now


def grid(p): return cloth.tris(p.F)
def solid(*ps):
    m = merge('hit', *ps); return [m.co], grid(m)


def fall(p, body, fine=None, cut=None, grow=(1., 1.), pin=None, pins=None, settle=(60, 16), levels=1, sub=(22, 12), log='', **o):
    """drape() from coarse to fine: the big shapes settle on few vertices, which keeps threads from stretching, and the small folds come after."""
    n = len(p.co); p.at['_cut'] = np.array(p.co if cut is None else cut, float); p.at['_pin'] = np.zeros(n) if pin is None else np.asarray(pin, float); p.at['_pins'] = np.array(p.co if pins is None else pins, float); g = np.asarray(grow, float); per = len(g) == n; p.at['_grow'] = g if per else np.zeros(n)
    for l in range(levels + 1):
        if l: p = p.split()
        a = p.at; first = l == 0; o['selfhit'] = .009 if first else .0065; p.co = cloth.drape(p.co, p.F, body if first or fine is None else fine, settle=settle[0] if first else settle[1], cut=a['_cut'], grow=a['_grow'] if per else grow, pin=a['_pin'], pins=a['_pins'], sub=sub[0] if first else sub[1], it=3 if first else 2, gravity=9.8 if first else 1.2, log=log, **o)
    if levels: [p.at.pop(k) for k in ('_cut', '_pin', '_pins', '_grow')]  # one level only: carry() goes on from here
    return p
def moved(p, R0, P0, R1, P1, W=None):
    """Vertices taken from one solved pose to another by their bones."""
    W = p.W if W is None else W; out = np.zeros_like(p.co)
    for b, i in IX.items():
        w = W[:, i]
        if w.any() and b in R1: m = w > 0; out[m] += w[m, None] * ((p.co[m] - P0[b]) @ (R1[b] @ R0[b].T).T + P1[b])
    return out
def ground(z=0., size=1.6): return [np.array([(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], float)], np.array([(0, 1, 2), (0, 2, 3)], np.int64), .006
def box(c, half):
    x = np.array([(i, j, k) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)], float) * half + c; F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; return [x], cloth.tris(F), .006
def joined(a, b): return [np.concatenate([a[0][0], b[0][0]])], np.concatenate([a[1], b[1] + len(a[0][0])])
def carry(B, p, Z, extra=(), inner=None, frames=70, settle=26, thick=.008, arms=True, **o):
    """A garment that fell on the standing body goes with it as it sits or lies down (Z), then settles there over `inner` layers."""
    if getattr(B, '_way', None) is None or B._way[0] is not Z: T = B.raw['tights'].copy(); T.push(.003 + .012 * T.W[:, [IX[b + s] for b in ('Foot', 'Toes') for s in 'RL']].sum(1) + .007 * T.W[:, [IX['Shin' + s] for s in 'RL']].sum(1)); B.raw['hull'] = T; B._z = (None,); way = [B.rig.solve(B.fit, Z, u) for u in np.linspace(0, 1, 26)]; B._way = (Z, way, [skin(T.co, T.W, BONES, B.rig, *w, dual=True) for w in way])
    _, way, keys = B._way; T = cloth.tris(B.raw['tights'].F); a = p.at; T = T if arms else T[(B.raw['tights'].W[:, [i for b, i in IX.items() if b[:3] in ('Arm', 'For', 'Han') or '_0' in b]].sum(1) < .4)[T].all(1)]; f = follow(p.copy(), B.now['body'], 6).W; pins = [moved(p, B.R, B.P, *w, W=f) for w in way]; g = a['_grow'] if a['_grow'].any() else (1.03, 1.); com = dict(bend=2.2e-4, **o)
    p.co = cloth.drape(p.co, p.F, (keys, T), frames=frames, settle=settle, cut=a['_cut'], grow=g, pin=a['_pin'], pins=pins, thick=thick, sub=18, it=3, selfhit=.012, extra=[*extra], log='carry ' + p.name, **com); p.at['_pins'] = p.co.copy(); p = p.split(); a = p.at
    p.co = cloth.drape(p.co, p.F, (keys[-1:], T) if inner is None else joined((keys[-1:], T), solid(*inner)), settle=18, damp=.93, cut=a['_cut'], grow=a['_grow'] if a['_grow'].any() else (1.03, 1.), pin=a['_pin'], pins=a['_pins'], thick=.006, sub=12, it=2, gravity=1.6, selfhit=.007, extra=[*extra], log='settle ' + p.name, **com); [p.at.pop(k) for k in ('_cut', '_pin', '_pins', '_grow')]; p.co = cloth.relax(p.co, p.F, 1); return p
def tidy(p, where, times=25):
    """An even hem where the faces were cut in steps: the open edge slides along itself."""
    e = border(p.F); e = e[where[e].all(1)]; n = np.bincount(e.ravel(), minlength=len(p.co)); on = n > 1
    for _ in range(times): S = np.zeros_like(p.co); np.add.at(S, e[:, 0], p.co[e[:, 1]]); np.add.at(S, e[:, 1], p.co[e[:, 0]]); p.co[on] = p.co[on] * .5 + S[on] / n[on, None] * .5
    return p


def blouse(B, waist, ease=.03, sleeve=.05, more=1.05, cuff=1.12, short=.97, over=.05, neck=.03, name='blouse', levels=1, hit=None, bend=1.2e-4, **o):
    """Shirt or bodice of a habit from the body's offset layer: wider than the body and longer than the trunk, so it hangs from the shoulders and folds over the belt."""
    T = B.now['tights']; W = T.W; arm = W[:, [IX[b + s] for b in ('Arm', 'Forearm', 'Hand') for s in 'RL']].sum(1); c = T.co; P = B.P; s_ = np.zeros(len(c)); T.at.clear()
    for S, k in SIDES:
        A, E, H = P['Arm' + S], P['Forearm' + S], P['Hand' + S]; L1, L2 = np.linalg.norm(E - A), np.linalg.norm(H - E); on = (c[:, 0] * k > 0) & (arm > .45)
        u = (c - A) @ (E - A) / L1; v = (c - E) @ (H - E) / L2; s_[on] = np.where(v[on] > 0, L1 + v[on], np.clip(u[on], 0, L1)) / (L1 + L2)
    p = T.copy(); p.at['slv'] = s_; p = p.keep(((arm > .45) & (s_ < short)) | ((arm <= .45) & (c[:, 2] > waist - .03) & (c[:, 2] < P['Neck'][2] + neck))); p.name = name; p.o = dict(o); at = lambda p: (even(p.at['slv'], p.F, 1), p.co[:, 2])
    s, up = at(p); p = tidy(p, (up > P['Neck'][2] - .05)); p = tidy(p, (s < .3) & (up < waist + .04)); p = tidy(p, s > .7, 8); p = p.split(); s, up = at(p); torso = 1 - smooth(.02, .2, s)
    p.push(.006 + ease * torso * smooth(P['Neck'][2] - .02, P['Neck'][2] - .16, up) + sleeve * smooth(.35, 1., s) + .012 * smooth(.05, .3, s)); start = p.co.copy(); long = p.co.copy(); long[:, 2] -= torso * smooth(P['Chest'][2] + .1, waist + .02, up) * over
    grow = 1 + (more - 1) * torso + (cuff - 1) * smooth(.45, .95, s) + .05 * smooth(.05, .3, s); edge = np.zeros(len(start), bool); edge[np.unique(border(p.F))] = True; low = (torso > .5) & (up < waist + .008); collar = edge & (up > P['Neck'][2] - .06) & (torso > .5)
    pins = start.copy(); y0 = np.median(start[low, 1]); r = np.array([[.9, .9]]); pins[low, :1] *= .9; pins[low, 1] = y0 + (pins[low, 1] - y0) * .9; pins[low, 2] = np.minimum(pins[low, 2], waist - .004)
    p.co = start; p = fall(p, solid(hit or T), levels=levels, cut=long, grow=grow, pin=np.maximum(low * 1., collar * 1.), pins=pins, settle=(55, 14), thick=.005, bend=bend, log=name); p.at['torso'] = 1 - smooth(.02, .2, p.at['slv']); return follow(p, B.now['body'], 6)


def skirt(B, body, waist, hem, flare=.75, pleats=(13, 21), trail=.02, rows=36, n=96, seed=3, depth=1., name='skirt', extra=None, levels=1, **o):
    """The lower part of a habit: cloth gathered at the waist, down to `hem` metres from the floor."""
    c = body.co; at = c[(abs(c[:, 2] - waist) < .02) & (abs(c[:, 0]) < .24)]; at = at[body.W[nearest(at, c)][:, [IX['ForearmL'], IX['ForearmR'], IX['HandL'], IX['HandR'], IX['ArmL'], IX['ArmR']]].sum(1) < .3]; cy, rx, ry = (at[:, 1].max() + at[:, 1].min()) / 2, np.ptp(at[:, 0]) / 2 + .016, np.ptp(at[:, 1]) / 2 + .016; ph = np.random.default_rng(seed).uniform(0, 6.28, 6)
    def ring(v, a):
        g = v ** .85; w = depth * (.012 * math.sin(pleats[0] * a + ph[0] + 1.2 * math.sin(2 * a + ph[1])) + .009 * math.sin(pleats[1] * a + ph[2] + math.sin(3 * a + ph[3]))) * (.45 + 1.5 * g); r = 1 + g * flare
        return math.sin(a) * (rx * r + w), cy - math.cos(a) * (ry * (r + .22 * g * flare) + w) + trail * max(0, -math.cos(a)) * v * v, waist + .025 - v * (waist + .025 - hem - .012 * math.sin(3 * a + ph[4]))
    p = loft(name, rows, n, ring, **o); return fall(p, solid(body), pin=(p.at['v'] < .02) * 1., grow=(1.04, 1.), settle=(60, 16), thick=.006, bend=2.5e-4, log=name, extra=extra, levels=levels)


def around(c, z, y0, n=96, far=.35, tall=.014):
    """How far a dressed body reaches at height z, in every direction from its axis (0 the front, + its left)."""
    m = c[(abs(c[:, 2] - z) < tall) & (np.hypot(c[:, 0], c[:, 1] - y0) < far)]; a = np.arctan2(m[:, 0], -(m[:, 1] - y0)); r = np.hypot(m[:, 0], m[:, 1] - y0); A = np.linspace(0, 2 * np.pi, n, endpoint=False); out = np.zeros(n)
    for i, t in enumerate(A): d = np.abs((a - t + np.pi) % (2 * np.pi) - np.pi); k = d < 2.2 * np.pi / n; out[i] = r[k].max() if k.any() else np.nan
    bad = np.isnan(out); out[bad] = np.interp(A[bad], A[~bad], out[~bad], period=2 * np.pi); return A, out


def belt(over, waist, y0, wide=.036, thick=.006, off=.003, tail=.16, name='belt'):
    A, r = around(over.co, waist, y0, 72, .24, .02); r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2); r = np.convolve(np.r_[r[-3:], r, r[:3]], np.ones(5) / 5, 'same')[3:-3] + off; tilt = lambda a: -.012 * np.cos(a)
    P = np.stack([np.sin(A) * r, y0 - np.cos(A) * r, waist + tilt(A)], 1); U = np.stack([np.sin(A), -np.cos(A), 0 * A], 1); strap = sweep(name, P, wide / 2, thick, U, closed=True, mat='leather'); f = P[0]; x = V(1, 0, 0)
    # buckle, tongue and the end that hangs through it
    q = np.linspace(0, 2 * np.pi, 20, endpoint=False); fr = lambda t, e=.62: np.sign(np.cos(t)) * abs(np.cos(t)) ** e
    b = np.array([f + V(.019 * fr(t) - .004, -thick - .003, .026 * fr(t - np.pi / 2)) for t in q]); buckle = sweep('buckle', b, .0036, .0036, (0, -1, 0), closed=True, sides=7, mat='brass'); pin_ = sweep('tongue', [f + V(-.021, -thick - .006, 0), f + V(0, -thick - .0085, .001), f + V(.018, -thick - .006, 0)], .0026, .0026, (0, -1, 0), sides=6, mat='brass')
    t = np.linspace(0, 1, 12); e = np.array([f + V(-.014 - .045 * math.sin(s * 1.7), -thick - .002 - .010 * math.sin(s * 3.1), -.004 - tail * s + .03 * (1 - s) * 0) for s in t]); end = sweep('tail', e, wide / 2 * np.interp(t, [0, .85, 1], [.8, .8, .35]), thick * .7, (-.12, -1, .1), mat='leather')
    return [strap, buckle, pin_, end], P


def pouch(at, out, w=.075, h=.085, d=.036, name='pouch', seal=True):
    """A leather bag drawn shut under its flap, with the seal of the order in wax."""
    out = unit(V(*out) * V(1, 1, 0)); side = np.cross(V(0, 0, 1), out); n, m = 28, 18; co = []; at = V(*at)
    for j in range(m):
        t = j / (m - 1); z = -h * t; full = math.sin(math.pi * min(1, .16 + t * .86)) ** .55; sx = w / 2 * (.78 + .3 * smooth(0, .7, t)) * (1 - smooth(.86, 1.02, t) * .42)
        for i in range(n):
            a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a); p = 4.; k = (abs(c) ** p + abs(s) ** p) ** (-1 / p); y = d / 2 * full * (1 + .16 * smooth(.3, .9, t)); fold = 1 + .035 * math.sin(a * 7 + t * 3) * (1 - t); co.append(at + side * c * k * sx * fold + out * (s * k * y * fold + d * .5) + V(0, 0, z))
    F = [(j * n + i, (j + 1) * n + i, (j + 1) * n + (i + 1) % n, j * n + (i + 1) % n) for j in range(m - 1) for i in range(n)]; top, bot = len(co), len(co) + 1; co += [at + out * d * .5, at + out * d * .5 - V(0, 0, h * 1.02)]; F += [(i, (i + 1) % n, top) for i in range(n)] + [((m - 1) * n + (i + 1) % n, (m - 1) * n + i, bot) for i in range(n)]
    per = 2 * w + 2 * d; uv = [(((i % n) + (n if i % n == 0 and max(k % n for k in f if k < top) == n - 1 else 0)) / n * per if i < top else (f[0] % n + .5) / n * per, co[i][2]) for f in F for i in f]; bag = Piece(name, co, F, uv, mat='leather')
    g = []; nu, nv = 14, 12
    for j in range(nv):
        t = j / (nv - 1)
        for i in range(nu): u = i / (nu - 1) * 2 - 1; r = 1 - .5 * smooth(.55, 1., t) * u * u - .0 * t; y = d * .5 + (d * .5 + .005) * (1 - (1 - min(1, t * 3.2)) ** 2); g.append(at + side * u * w / 2 * 1.0 * (1 - .1 * t) * (1 if t < .5 else (1 - .55 * smooth(.5, 1, t) * abs(u) ** 1.5)) + out * (y + .004 * math.sin(u * 3) * t) + V(0, 0, .004 * (1 - t) - h * .66 * t * (1 - .25 * u * u * t)))
    flap = Piece(name + '_flap', g, [(j * nu + i, (j + 1) * nu + i, (j + 1) * nu + i + 1, j * nu + i + 1) for j in range(nv - 1) for i in range(nu - 1)], [((i + di) / nu * w, -(j + dj) / nv * h * .8) for j in range(nv - 1) for i in range(nu - 1) for di, dj in ((0, 0), (0, 1), (1, 1), (1, 0))], mat='leather')
    parts = [bag, flap]
    if seal: parts.append(lathe('seal', [(0, 0), (.0135, 0), (.0145, .002), (.0125, .0045), (.0095, .0036), (.0, .0038)], 16, at + out * (d + .0055) - V(0, 0, h * .5), out, mat='waxred'))
    return parts


def book(at, out, w=.075, h=.1, d=.028):
    """A girdle book: boards, spine, pages set back, strap and clasp."""
    out = unit(V(*out) * V(1, 1, 0)); side = np.cross(V(0, 0, 1), out); at = V(*at); parts = []
    def slab(name, c, sx, sy, sz, r, mat, seg=3):
        n = 4 * (seg + 1); ring = []
        for q in range(4):
            for k in range(seg + 1): a = (q + k / seg) * math.pi / 2; ring.append(((1, -1, -1, 1)[q] * (sx - r) + r * math.cos(a), (1, 1, -1, -1)[q] * (sz - r) + r * math.sin(a)))
        co = [c + side * x * f + V(0, 0, z * f2) + out * y for y, f, f2 in ((-sy, .985, .985), (-sy * .7, 1, 1), (sy * .7, 1, 1), (sy, .985, .985)) for x, z in ring]; F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(3) for i in range(n)]; a, b = len(co), len(co) + 1; co += [c - out * sy, c + out * sy]; F += [((i + 1) % n, i, a) for i in range(n)] + [(3 * n + i, 3 * n + (i + 1) % n, b) for i in range(n)]
        uv = [((V(*co[i]) - at) @ side + .02 * ((V(*co[i]) - at) @ out > 0), co[i][2]) for f in F for i in f]; parts.append(Piece(name, co, F, uv, mat=mat).flip())
    c = at + out * (d / 2 + .004) - V(0, 0, h / 2); slab('board', c - out * d * .42, w / 2, .0028, h / 2, .006, 'leather'); slab('board', c + out * d * .42, w / 2, .0028, h / 2, .006, 'leather'); slab('pages', c + side * .002, w / 2 - .006, d * .38, h / 2 - .005, .003, 'pages')
    a = np.linspace(-1.5, 1.5, 9); parts.append(sweep('spine', [c - side * (w / 2 - .006 + .008 * math.cos(t)) + out * d * .46 * math.sin(t) for t in a], h / 2 * .97, .0022, [-side * math.cos(t) + out * math.sin(t) for t in a], mat='leather')); z = -h * .1
    parts.append(sweep('strap', [c + side * w * .5 + out * (d * .48) + V(0, 0, z), c + side * (w * .5 + .004) + V(0, 0, z), c + side * w * .5 - out * d * .48 + V(0, 0, z)], .006, .0016, [out + side * .4, side, side - out * .4], mat='leather')); parts.append(sweep('strap', [c + side * x + out * (d * .46 + .003) + V(0, 0, z) for x in np.linspace(w * .5, -w * .1, 6)], .006, .0018, out, mat='leather'))
    parts.append(lathe('clasp', [(0, .0), (.0065, 0), (.007, .0018), (.004, .003), (0, .0032)], 10, c - side * w * .06 + out * (d * .46 + .0035) + V(0, 0, z), out, mat='brass')); parts.append(sweep('hang', [c + V(0, 0, h * .47) + side * x for x in (0, .0)][:1] + [at + V(0, 0, .02), at + V(0, 0, .035) - out * .004], .009, .002, out, mat='leather')); return parts


def candles(at, out, h=.15):
    """A turned leather case with three candle ends showing."""
    out = unit(V(*out) * V(1, 1, 0)); side = np.cross(V(0, 0, 1), out); at = V(*at) + out * .024; ax = unit(V(0, 0, 1) + side * .1); r = .021
    parts = [lathe('case', [(0, -h), (r * .8, -h), (r * .98, -h + .006), (r, -h * .75), (r * 1.06, -h * .74), (r * 1.06, -h * .69), (r, -h * .68), (r * 1.02, -h * .2), (r * 1.1, -h * .19), (r * 1.1, -h * .12), (r * 1.03, -h * .11), (r * 1.05, 0), (r * .92, .001), (r * .9, -.012), (0, -.013)], 18, at, ax, mat='leather')]
    for i, (a, t) in enumerate(((.3, .028), (2.5, .019), (4.4, .035))): p = at + (side * math.cos(a) + out * math.sin(a)) * .0095; parts.append(lathe('candle', [(.0072, -.012), (.0072, t * .6), (.0066, t * .92), (.0045, t), (.0015, t * .98), (.0009, t + .007), (0, t + .008)], 9, p, ax, mat='wax'))
    return parts


def hull(P2):
    p = sorted(map(tuple, P2)); half = lambda q: [q.pop(i) or 1 for i in ()] or q
    def run(q):
        h = []
        for a in q:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (a[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (a[0] - h[-2][0]) <= 0: h.pop()
            h.append(a)
        return h[:-1]
    return np.array(run(p) + run(p[::-1]))


def satchel(B, over, shoulder, hip, wide=.03, drop=.10, size=(.2, .16, .062)):
    """Strap across the chest, taut over whatever is worn, and the bag at the other hip."""
    c = over.co; a, b = V(*shoulder), V(*hip); m = (a + b) / 2; u = unit(b - a); n = unit(np.cross(u, V(0, 1, 0))); w = np.cross(n, u); q = c[(abs((c - m) @ n) < .02) & (over.at.get('slv', np.zeros(len(c))) < .03)]; H = hull(np.stack([(q - m) @ u, (q - m) @ w], 1))
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.vstack([H, H[:1]]), axis=0), axis=1))]; t = np.linspace(0, L[-1], 90, endpoint=False); h = np.stack([np.interp(t, L, np.r_[H[:, k], H[0, k]]) for k in (0, 1)], 1)
    for _ in range(6): h = h * .5 + (np.roll(h, 1, 0) + np.roll(h, -1, 0)) * .25
    P = m + h[:, :1] * u + h[:, 1:] * w; out = P - P.mean(0); out -= np.outer(out @ n, n); out /= np.linalg.norm(out, axis=1, keepdims=True); P = P + out * .006; strap = sweep('strap', P, wide / 2, .0045, out, closed=True, mat='leather')
    i = np.argmax((P - m) @ u); at = P[i]; o = unit(out[i] * V(1, 1, 0)); W, Hh, D = size; parts = pouch(at + V(0, 0, .012), o, W, Hh, D, 'satchel', seal=False); return [strap, *parts], at, o


def feet(B, top=.43, boot=.15, wraps=True):
    """Turnshoes over the foot layer and linen bands wound up the shin."""
    T = B.now['tights']; out = []
    for S, k in SIDES:
        A, K = B.P['Foot' + S], B.P['Shin' + S]; side = T.co[:, 0] * k > 0; leg = T.W[:, [IX[b + S] for b in ('Shin', 'Foot', 'Toes', 'Thigh')]].sum(1) > .5; h = T.co[:, 2]
        p = T.keep(side & leg & (h < boot + .02)).split(2); p.name = 'boot' + S; p.o.update(mat='boot'); f = B.rig.floor; p.co = cloth.relax(p.co, p.F, 10); p.push(.0065 + .002 * smooth(.09, .13, p.co[:, 2])); z = p.co[:, 2]; low = smooth(.05, .012, z); N = p.normals
        p.co[:, :2] += N[:, :2] * (low * .0045)[:, None]; sole = z < .016; p.co[:, 2] = np.where(sole, np.minimum(z, .002), np.where(z < .03, .012 + (z - .016) * 1.3, z)); p.at['sole'] = smooth(.022, .010, z); r = rim(p); p.push(.004 * smooth(.022, .012, r) + .0035 * smooth(.05, .0, r)); follow(p, B.now['body'], 4); out.append(p)
        if wraps:
            q = T.keep(side & leg & (h > boot - .035) & (h < top)).split(3); q.name = 'wrap' + S; q.o.update(mat='wraps'); d = K - A; L = np.linalg.norm(d); ax = d / L; r = q.co - A; t = r @ ax; e = r - np.outer(t, ax); ang = np.arctan2(e @ V(k, 0, 0), -e[:, 1]) / (2 * np.pi); turn = (t / .046 + ang + .22 * np.sin(ang * 6.28 + 1)) % 1; q.at['band'] = turn; lay = .0035 + .0055 * smooth(0, .12, turn) * (1 - .55 * turn); q.push(lay + .0004 * np.sin(ang * 40 + t * 90)); q.at['turn'] = np.floor(t / .046 + ang + .22 * np.sin(ang * 6.28 + 1)); follow(q, B.now['body'], 3); out.append(q)
    return out


# ---------------------------------------------------------------- the acolyte
def mantle(B, over, low, open_=.62, name='mantle', rows=32, n=86, drop=0., levels=1, mat='mantle', gaps=None, **o):
    """A short travelling mantle, open at the breast and closed at the throat."""
    neck, sh, y = B.P['Neck'], B.P['ArmL'], B.P['Neck'][1] + .012; z0, zs = neck[2] - .005, sh[2]
    K = np.array([(0, z0 + .012, .068, .066, .062), (.1, z0 - .004, .092, .085, .082), (.25, zs + .085, .16, .115, .115), (.4, zs + .062, .235, .14, .14), (.52, zs + .012, .285, .165, .16), (.75, (zs + low) / 2, .335, .2, .2), (1, low, .385, .235, .24)]); f = lambda v, i: float(np.interp(v, K[:, 0], K[:, i]))
    def ring(v, a): c = math.cos(a); d = f(v, 3) if c > 0 else f(v, 4); w = (.014 * math.sin(8 * a + .7 + math.sin(2 * a)) + .008 * math.sin(15 * a + 2)) * smooth(.35, 1, v); return math.sin(a) * (f(v, 2) + w), y - c * (d + w), f(v, 1) - .05 * smooth(.5, 1, v) * abs(math.sin(a)) ** 2 + drop * smooth(.5, 1, v) * max(0, -c)
    p = loft(name, rows, n, ring, lambda v: float(np.interp(v, [0, .1, .3, 1], gaps or [.12, .09, .2, open_])), mat=mat, **o); pin = np.where(p.at['v'] < .03, .9, 0.); pin = np.maximum(pin, ((p.at['v'] < .1) & (np.minimum(p.at['a'], 2 * np.pi - p.at['a']) < .2)) * .9)
    return fall(p, solid(over), grow=(1.03, 1.), pin=pin, settle=(60, 18), thick=.008, bend=2.2e-4, log=name, levels=levels)


def hood(B, over, name='hood', size=1., deep=.2, **o):
    """The hood, let fall: it stands round the neck, rolls over and hangs behind as a bag with a few deep folds."""
    neck = B.P['Neck']; y = neck[1] + .012; z0 = neck[2] - .012
    def ring(v, a):
        c, s = math.cos(a), math.sin(a); back = smooth(-.25, .95, -c); L = (.075 + (deep - .035) * back) * size; t = v * (.085 + L); r0 = .066 + .012 * back; R = .026 + .012 * back
        if t < .035: r, z = r0 + .008 * t / .035, t
        elif t < .035 + math.pi * R: q = (t - .035) / R; r, z = r0 + .008 + R * (1 - math.cos(q)), .035 + R * math.sin(q)
        else: r, z = r0 + .008 + 2 * R + .25 * (t - .035 - math.pi * R), .035 - (t - .035 - math.pi * R)
        fold = back * smooth(.35, .7, v); r += .016 * fold * math.sin(17 * v + 2.2 * math.cos(2.2 * (a - math.pi))) + .03 * back * math.sin(math.pi * smooth(.4, 1., v)); r += .004 * math.sin(9 * a + 3 * v) * smooth(.2, .6, v)
        return s * r * (1 - .32 * fold * v), y - c * r, z0 + z
    p = loft(name, 26, 64, ring, lambda v: .24 + .3 * v, mat='mantle', **o); return fall(p, solid(over), grow=(1.02, 1.), pin=(p.at['v'] < .16) * 1., settle=(14, 8), thick=.009, bend=2e-5, damp=.95, log=name)


def tousled(head):
    """Dark hair cut with a knife some months ago, damp and combed with the fingers."""
    c0, top = hair.crown(head); whorl = c0 + V(.012, .045, .1); line = lambda a, dz, x, y: dz < np.interp(a, [0, 25, 45, 62, 75, 92, 100, 118, 180], [.044, .044, .05, .062, .125, .1, .085, .165, .185])
    def flow(p, n): d = p - whorl; d -= n * (d @ n); d = unit(d); up = max(0, n[2]); return unit(d + V(.55, -.35, 0) * up + V(0, .3 * (1 - up) * (p[1] > c0[1] - .05), -.6 * (1 - up)))
    P, N, c = hair.roots(head, 470, line, 4); return hair.locks('hair', head, P, N, flow, lambda p: .07 - .01 * smooth(.05, .1, p[2] - c0[2]) + .014 * smooth(0, .08, p[1] - c0[1]), .021, 3, .62, .2, .2, .14, seed=3, off=.0055), line


def face(head, eyes, beard=None, scalp=None):
    """Where the skin is tired, flushed, unshaven: measures for folk_paint.flesh."""
    c = head.co; N = head.normals; e = np.stack([eyes.co[eyes.co[:, 0] * k > 0].mean(0) for k in (1, -1)]); c0, top = hair.crown(head); m = e.mean(0); near = lambda p, r: np.exp(-((c - p) ** 2).sum(1) / r ** 2)
    head.at['socket'] = sum(near(q + V(0, -.012, -.013), .015) + .7 * near(q + V(np.sign(q[0]) * -.013, -.012, .002), .010) for q in e).clip(0, 1); front = c[(abs(c[:, 0]) < .012) & (c[:, 2] < m[2] - .02) & (c[:, 2] > m[2] - .06)]; nose = front[front[:, 1].argmin()]
    head.at['flush'] = (near(nose, .017) + sum(.8 * near(V(k * .042, nose[1] + .035, nose[2]), .02) + .8 * near(V(k * .077, m[1] + .095, m[2] - .01), .024) for k in (1, -1))).clip(0, 1); head.at['sweat'] = near(m + V(0, -.02, .04), .05); head.at['grime'] = near(V(.05, nose[1] + .03, nose[2] - .03), .03) + .8 * near(m + V(-.03, -.02, .05), .025)
    a = np.degrees(np.arctan2(np.abs(c[:, 0]), -(c[:, 1] - c0[1]))); dz = m[2] - c[:, 2]; mouth = nose + V(0, .012, -.036); lips = np.exp(-(((c - mouth) / V(.026, .03, .0095)) ** 2).sum(1)); up = c[:, 2] > m[2] - .15
    head.at['beard'] = (smooth(.03, .052, dz + .028 * smooth(60, 30, a) * 0 - .02 * smooth(35, 80, a) * -1) * smooth(104, 92, a) * smooth(.175, .14, dz) * (1 - np.exp(-(((c - nose) / V(.02, .03, .018)) ** 2).sum(1)) * 1.) * (1 - lips * 1.3)).clip(0, 1); head.at['scalp'] = np.zeros(len(c)) if scalp is None else even(np.array([float(scalp(p, q, 0, 0)) for p, q in zip(a, top - c[:, 2])]), head.F, 3); return dict(nose=nose, mouth=mouth, eye=m)


def looks(B):
    """Eyeballs without their glass and without the half no one sees, brows, lashes."""
    e = B.now['eyes'].copy(mat='eyes'); q = np.zeros(len(e.co), bool); k = 0
    for f in e.F: q[list(f)] |= e.uv[k:k + len(f), 0].mean() > .86 and e.uv[k:k + len(f), 1].mean() < .14; k += len(f)
    fwd = B.R['Head'] @ V(0, -1, 0); e = e.keep(~q); out = [e.keep(e.normals @ fwd > .3)]
    for n in ('brows', 'lashes'): p = B.now[n].copy(mat=n); out.append(p)
    return out


def part(p, where, name, **o): q = p.keep(where); q.name = name; q.o.update(o); return q


def lantern_staff(grip, low, high=1.72, seed=2):
    """An ash staff with a forged crook, from which the order's lantern hangs: a lit candle behind panes of horn."""
    x, y = grip[:2]; z = np.linspace(low, high, 34); w = lambda t: .006 * np.sin(t * 3.1 + 1) + .0035 * np.sin(t * 9.3); c = np.stack([x + w(z) - w(grip[2]), y + .6 * w(z + .7) - .6 * w(grip[2] + .7), z], 1); r = .0135 + .0025 * smooth(low + .4, high, z) + .0012 * np.sin(z * 23) + .0016 * np.sin(z * 61 + 1) * .5
    wood = sweep('staff', c, r, r, (0, -1, 0), sides=12, mat='wood'); h = wood.co[:, 2]; wood.at['grip'] = smooth(.16, .05, abs(h - grip[2])); wood.at['mud'] = smooth(low + .22, low, h); top = c[-1]; P = [wood]
    P.append(lathe('ferrule', [(0, -.012), (.011, -.012), (.0145, .0), (.0155, .05), (.0135, .052)], 12, c[0], mat='iron')); P.append(lathe('socket', [(.0165, -.085), (.0185, -.083), (.0185, -.075), (.0172, -.07), (.0165, -.012), (.0185, -.008), (.0185, .002), (.012, .012), (0, .013)], 12, top, mat='iron'))
    t = np.linspace(0, 1, 26); a = -.2 + t * 4.35; R = .062 * (1 - .28 * t); hook = np.stack([0 * t, -.062 + R * np.cos(a) * 1. , .055 + R * np.sin(a) * 1.05], 1) + top; hook[:3] = [top + V(0, 0, .005), top + V(0, .002, .025), top + V(0, .0, .045)]; P.append(sweep('crook', hook, .0058 * (1.1 - .45 * t), .0058 * (1.1 - .45 * t), (1, 0, 0), sides=7, mat='iron')); hang = hook[np.argmin(hook[8:, 2]) + 8] * 1.
    i = np.argmin(abs(hook[:, 2] - (top[2] + .012)) + (np.arange(26) < 12) * 9); hang = hook[i]; o = hang - V(0, 0, .034); L = []; lt = lambda n, prof, sides, mat, at=V(0, 0, 0): L.append(lathe(n, prof, sides, o + at, mat=mat)); q = np.linspace(0, 2 * np.pi, 12, endpoint=False)
    L.append(sweep('ring', [hang + V(.013 * math.sin(k), 0, -.0115 + .0135 * math.cos(k)) for k in q], .0018, .0018, [(math.sin(k), 0, math.cos(k)) for k in q], closed=True, sides=5, mat='iron'))
    lt('roof', [(.0, .012), (.0055, .0115), (.007, .006), (.0045, .001), (.011, -.004), (.02, -.012), (.036, -.026), (.044, -.031), (.044, -.0345), (.034, -.034), (.0, -.03)][::-1], 12, 'iron'); lt('floor', [(0, -.135), (.03, -.135), (.041, -.131), (.042, -.124), (.036, -.121), (0, -.121)], 12, 'iron'); lt('candle', [(.0115, -.122), (.0118, -.092), (.0095, -.086), (.002, -.087), (.0012, -.08), (0, -.079)], 10, 'wax')
    for k in range(6): b = V(math.cos(k * math.pi / 3 + .2), math.sin(k * math.pi / 3 + .2), 0) * .0365; L.append(sweep('bar', [o + b - V(0, 0, .127), o + b - V(0, 0, .031)], .0026, .0026, unit(b), sides=5, mat='iron'))
    L.append(sweep('band', [o + V(.0378 * math.cos(k), .0378 * math.sin(k), -.078) for k in q], .0022, .0012, [(math.cos(k), math.sin(k), 0) for k in q], closed=True, sides=4, mat='iron'))
    fl = lathe('flame', [(0, -.083), (.0055, -.078), (.0072, -.071), (.0055, -.06), (.0022, -.049), (0, -.041)], 8, o, mat='flame'); glass = lathe('horn', [(.0335, -.125), (.0335, -.032)], 6, o, mat='glass'); return P, L, [fl, glass], hang, o


def fist(B, S): f, n, r = (B.R['Hand' + S] @ v for v in B.rig.hand[S]); return B.P['Hand' + S] + f * .083 + n * .031
def square(B, S):
    """The hand turned so that a haft held in it points straight ahead, as the heroes' hands do at rest (clip_rig.py)."""
    k = {'R': -1, 'L': 1}[S]; f = unit(B.P['Hand' + S] - B.P['Forearm' + S]); r = V(0, -1, 0); r = unit(r - f * (r @ f)); return tuple(f), tuple(np.cross(f, r) * k)
def rimmed(p, where=None):
    """Metres to the open edge and, for a woven band, metres along it (counted from the collar)."""
    p.at['rim'] = rim(p, where); E = border(p.F).astype(int); near = {}; [near.setdefault(a, []).append(b) for e in E for a, b in (e, e[::-1])]
    if 'v' not in p.at or not near: return p
    at, i, last, run = {}, min(near, key=lambda q: p.at['v'][q]), None, 0.
    while i is not None and i not in at: at[i] = run; n = next((q for q in near[i] if q not in at), None); run += 0 if n is None else np.linalg.norm(p.co[n] - p.co[i]); i = n
    b = np.array([q for q in at if p.at['rim'][q] < 1e-6]); 
    if len(b): p.at['along'] = np.array([at[q] for q in b])[nearest(p.co, p.co[b])]
    return p


def acolyte():
    B = Body('acolyte'); B.stand(rc=GRIP, lc=(18, 30, 20, 12, 3)); N = B.stand(rp=square(B, 'R'), lp=square(B, 'L')); body = N['body']; P = B.P; waist = P['Waist'][2] + .045; t = time.time(); y0 = P['Waist'][1]; tick = lambda *a: print('TIME', *a, round(time.time() - t, 1), flush=True)
    shoes = feet(B); low = skirt(B, merge('m', N['tights'], *shoes), waist, .33, mat='habit'); tick('skirt'); top = blouse(B, waist, ease=.026, sleeve=.02, cuff=1.03, short=.93, over=.025, mat='habit'); tick('blouse')
    dressed = merge('m', low.keep(low.at['v'] < .3), top.keep(top.at['torso'] > .5)); straps, line = belt(dressed, waist - .012, y0); bag, at, out = satchel(B, merge('m', top, low), (-.115, 0, P['ArmR'][2] + .09), (.17, .05, waist - .075)); tick('props')
    A, r = around(merge('m', dressed, straps[0]).co, waist - .03, y0, 72, .26, .02); on = lambda deg, dz=0.: (lambda a: (V(math.sin(a), -math.cos(a), 0) * np.interp(a % (2 * np.pi), A, r) + V(0, y0, waist - .02 + dz), (math.sin(a), -math.cos(a), 0)))(math.radians(deg))
    girdle = [*book(*on(-62)), *pouch(*on(-27), .062, .074, .033), *candles(*on(-104))]; cape = mantle(B, merge('m', N['tights'], top, *straps[:1], bag[0]), P['ForearmL'][2] + .05); tick('mantle'); cowl = hood(B, merge('m', N['tights'], cape)); tick('hood')
    c = P['Neck'] + V(0, -.093, -.047); clasp = [lathe('clasp', [(0, 0), (.021, 0), (.0225, .0025), (.019, .0045), (.0165, .003), (.009, .0035), (.007, .006), (0, .0065)], 16, c, (0, -1, .25), mat='brass')]
    g = fist(B, 'R'); staff, lamp, light, hang, _ = lantern_staff(g, B.rig.floor + .012 + g[2] - 1.1, g[2] + .6); return B, dict(body=body, blouse=top, skirt=low, belt=straps, bag=bag, girdle=girdle, mantle=cape, hood=cowl, clasp=clasp, shoes=shoes, staff=staff, lamp=lamp, light=light, hang=hang)


def group(ps, name, tris, dens=1., mats=None):
    """Small pieces of the same stuff become one, with a common budget."""
    out = []; total = sum(len(p.F) for p in ps)
    for m in dict.fromkeys(p.o['mat'] for p in ps): q = [p for p in ps if p.o['mat'] == m]; j = merge(name + '_' + m, *q); j.o = dict(mat=(mats or {}).get(m, m), tris=max(12, round(tris * sum(len(p.F) for p in q) / total)), dens=dens, thin=1); out.append(j)
    return out
def limb_cloth(p, B, soft=.055):
    """A skirt goes with the leg it hangs over; between the legs it shares both."""
    v = p.at['v']; P = B.P; z = p.co[:, 2]; left = smooth(-soft, soft, p.co[:, 0] - P['Pelvis'][0]) if soft else 0; k = smooth(.02, .42, v) * .92; knee = smooth(P['ShinL'][2] + .1, P['ShinL'][2] - .12, z); p.W[:] = 0; p.W[:, IX['Pelvis']] = 1 - k
    for S, w in (('L', left), ('R', 1 - left)): p.W[:, IX['Thigh' + S]] = k * w * (1 - knee * .8); p.W[:, IX['Shin' + S]] = k * w * knee * .8
    p.W = even(p.W.astype(float), p.F, 14).astype(np.float32); return p
def cape_cloth(p, B, arms=.75):
    """A mantle rests on the shoulders: its sides go partly with the arms, its back is left to Cape and Hem (see folk_rig.py)."""
    W = even(B.now['body'].W[nearest(p.co, B.now['body'].co)].astype(float), p.F, 30); new = np.zeros_like(W)
    for S in 'RL': a = W[:, [IX[b + S] for b in ('Arm', 'Forearm', 'Hand')]].sum(1); new[:, IX['Arm' + S]] = a * arms; new[:, IX['Clavicle' + S]] = W[:, IX['Clavicle' + S]] * .6
    new[:, IX['Neck']] = W[:, IX['Neck']] * .4; new[:, IX['Chest']] = 1 - new.sum(1); p.W = new.astype(np.float32); return p


def under(p, over, margin=.05, deep=.07, spare=()):
    """The piece without what `over` always hides: it cannot poke through and costs nothing."""
    i = nearest(p.co, over.co); d = over.co[i] - p.co; r = rim(over)[i]; hid = ((d * over.normals[i]).sum(1) > -.004) & (np.linalg.norm(d, axis=1) < deep) & (r > margin) & (p.W[:, [IX[b] for b in spare]].sum(1) < .3); return p.keep(~hid)


def beneath(p, over, gap=.006, reach=.04):
    """Whatever of the piece has come through `over` goes back under it."""
    i = nearest(p.co, over.co); e = p.co - over.co[i]; d = (e * over.normals[i]).sum(1); out = (d > -gap) & (np.linalg.norm(e, axis=1) < reach) & (rim(over)[i] > .004); m = even((out * (d + gap))[:, None], p.F, 3)[:, 0]; m = np.maximum(m, out * (d + gap)); p.co = p.co - over.normals[i] * m[:, None]; return p


def finish(who, B, bare, worn, marks=None, view=1.9, mid=.86, Z=None, **keep):
    """Budgets checked, measures the painter needs filled in, everything saved for folk_bake.py."""
    boots = {p.name[-1]: p for p in worn if p.name[:4] == 'boot'}
    for p in worn:  # what goes into the boot stays inside it
        if p.name[:4] == 'wrap' and p.name[-1] in boots: b = boots[p.name[-1]]; i = nearest(p.co, b.co); p.push(-.010 * ((np.linalg.norm(p.co - b.co[i], axis=1) < .02) & (rim(b)[i] > .003)))
    R, P = (B.R, B.P) if Z is None else (Z['_R'], Z['_P']); ps = [*bare, *worn]; [p.at.pop(k, None) for p in ps for k in ('_cut', 'torso', 'x', 's')]
    for p in ps: assert np.isfinite(p.co).all(), p.name; assert p.W.any(1).all(), 'no bones: ' + p.name
    save(os.path.join(TMP, who + '_dressed.npz'), ps, keep_P=np.array([P.get(b, (0, 0, 0)) for b in BONES]), keep_R=np.array([R.get(b, np.eye(3)) for b in BONES]), keep_floor=B.rig.floor, keep_eye=marks['eye'], keep_mid=(0, 0, mid), keep_view=view, **keep); print('DRESSED', who, len(ps), 'pieces; budget', sum(p.o.get('tris') or sum(len(f) - 2 for f in p.F) for p in ps), 'tris')


def pack_acolyte(B, G):
    P, body = B.P, B.now['body']; W = body.W; z = body.co[:, 2]; hw = lambda S: W[:, [i for b, i in IX.items() if b == 'Hand' + S or b.endswith('_' + S.lower())]].sum(1); eyes, brows, lashes = looks(B)
    head = part(body, (W[:, [IX['Head'], IX['Neck']]].sum(1) > .3) | (z > P['Neck'][2] - .0) & (abs(body.co[:, 0]) < .1), 'head', mat='skin', tris=3400, dens=2.5); locks, line = tousled(head); m = face(head, eyes, scalp=line); out = [head]
    for S, k in SIDES:
        E, H = P['Forearm' + S], P['Hand' + S]; u = (body.co - E) @ unit(H - E) / np.linalg.norm(H - E); q = part(body, (hw(S) > .4) | (W[:, IX['Forearm' + S]] > .5) & (u > .7), 'hand' + S, mat='skin', tris=700, dens=1.5); q.at['grime'] = np.full(len(q.co), .5); q.at['flush'] = np.full(len(q.co), .3); out.append(q)
    top, low, cape, cowl = G['blouse'], G['skirt'], G['mantle'], G['hood']; flatten(cape); flatten(cowl); cowl.o['mat'] = 'cowl'; rimmed(top, top.at['slv'] > .6); rimmed(low, low.at['v'] > .5); rimmed(cape, cape.at['v'] > .12); rimmed(cowl); cowl.at['rim'] += .07
    low.at['mud'] = low.at['v'] ** 1.6; top.at['mud'] = .45 * smooth(.8, 1., top.at['slv']); cape.at['mud'] = .42 * cape.at['v'] ** 2; limb_cloth(low, B); cape_cloth(cape, B, .95); cape_cloth(cowl, B, .3); top = under(top, cape)
    for p, n in ((top, 1800), (low, 2000), (cape, 1500), (cowl, 900)): p.o.update(tris=n)
    for p in G['shoes']: boot = p.name[0] == 'b'; p.o.update(tris=310 if boot else 140); p.at['mud'] = smooth(.1, .01, p.co[:, 2]) * .75 + .1; 
    near = lambda ps: [setattr(p, 'W', even(top.W[nearest(p.co, top.co)].astype(float), p.F, 6).astype(np.float32)) for p in ps]; near(G['belt'][1:]); near(G['bag'][:1]); stick(G['belt'][0], Pelvis=.6, Waist=.4); [stick(p, Pelvis=.6, Waist=.4) for p in G['belt'][1:]]; [stick(p, Pelvis=1) for p in G['bag'][1:] + G['girdle']]; [stick(p, Chest=.7, Neck=.3) for p in G['clasp']]
    for p in G['staff'] + G['lamp'] + G['light']: stick(p, HandR=1)
    for p in G['bag'][1:]: rimmed(p); p.o['mat'] = 'stitched'
    G['girdle'][-4].o['mat'] = 'leatherdark'; worn = [top, low, cape, cowl, *G['shoes'], *group(G['belt'], 'belt', 270), *group(G['bag'], 'bag', 370), *group(G['girdle'], 'girdle', 450, 1.3), *group(G['clasp'], 'clasp', 70, 1.6), *group(G['staff'], 'staff', 340), *group(G['lamp'], 'lamp', 430, 1.2)]
    mark = mark_on(cape, .98, .56, .05)
    for p in (eyes, brows, lashes, locks): stick(p, Head=1)
    flame, glass = G['light']; finish('acolyte', B, out, [*worn, eyes, brows, lashes, locks, flame, glass], m, keep_mark=mark, keep_hang=G['hang'], keep_fistR=fist(B, 'R'), keep_fistL=fist(B, 'L'))


# ---------------------------------------------------------------- the wounded
def palm(at, f, n, frame='C', key='r', back=.075, off=.022): f = unit(f); n = unit(V(*n) - f * (f @ V(*n))); return {key + 'h': (frame, *(V(*at) - f * back - n * off)), key + 'p': (tuple(f), tuple(n))}
def wind(src, sel, a, b, width=.046, front=(0, -1, 0), lay=.003, slope=1., name='bandage', seed=0., blood=None, tris=300, dens=1.2, splits=2):
    """A bandage wound round a limb, the head or the trunk, from a to b: each turn lies over half of the one before."""
    q = src.keep(sel).split(splits); q.at.clear(); q.name = name; q.o = dict(mat='bandage', tris=tris, dens=dens); q.co = cloth.relax(q.co, q.F, 3); d = V(*b) - V(*a); L = np.linalg.norm(d); ax = d / L; f = V(*front); f = unit(f - ax * (f @ ax)); r = q.co - V(*a); t = r @ ax; ang = np.arctan2(r @ np.cross(ax, f), r @ f) / (2 * np.pi)
    x = t / width + slope * ang + .16 * np.sin(ang * 6.28 + seed) + .05 * np.sin(ang * 19 + seed * 2); turn = x % 1; q.at['band'] = turn; q.push(lay + .0042 * smooth(0, .1, turn) * (1 - .6 * turn) + .0009 * np.sin(ang * 60 + 3 * np.floor(x)) * np.sin(t * 160)); q.at['blood'] = np.zeros(len(q.co))
    for p, r_, k in blood or (): q.at['blood'] = np.maximum(q.at['blood'], k * np.exp(-((q.co - V(*p)) ** 2).sum(1) / r_ ** 2))
    return q
def cuff(src, a, b, u0, u1, front=(0, -1, 0), rows=13, n=60, far=.2, W=None, give=.0, tight=False):
    """A clean strip round a limb or the head, from u0 to u1 metres along a → b: what a bandage is wound on, with no ragged edge."""
    a = V(*a); ax = unit(V(*b) - a); f = V(*front); f = unit(f - ax * (f @ ax)); s = np.cross(ax, f); r = src.co - a; t = r @ ax; x, y = r @ f, r @ s; h = np.hypot(x, y); ang = np.arctan2(y, x); near = h < far; step = 2 * np.pi / n; tall = max((u1 - u0) / (rows - 1), .011); G = np.full((rows, n), np.nan)
    for j, u in enumerate(np.linspace(u0, u1, rows)):
        for i in range(n): k = near & (abs(t - u) < tall) & (abs(np.angle(np.exp(1j * (ang - i * step)))) < 1.3 * step); G[j, i] = np.nan if not k.any() else h[k].max() if not tight else np.average(h[k], weights=1.02 - abs(t[k] - u) / tall) + .002
        bad = np.isnan(G[j])
        if not bad.all(): G[j, bad] = np.interp(np.flatnonzero(bad), np.flatnonzero(~bad), G[j, ~bad], period=n)
    ok = np.flatnonzero(~np.isnan(G).any(1)); G = np.stack([np.interp(np.arange(rows), ok, G[ok, i]) for i in range(n)], 1)  # levels that fall between two rings of a coarse mesh
    for _ in range(3): G = .5 * G + .25 * (np.roll(G, 1, 1) + np.roll(G, -1, 1)); G[1:-1] = .5 * G[1:-1] + .25 * (G[2:] + G[:-2])
    p = loft('cuff', rows, n, lambda v, q: a + ax * (u0 + (u1 - u0) * v) + (f * math.cos(q) + s * math.sin(q)) * (G[min(rows - 1, round(v * (rows - 1))), round(q / step) % n] + give), mat='bandage'); mid = a + ax * (u0 + u1) / 2; p = p.flip() if ((p.co - mid) * p.normals).sum() < 0 else p; p.W[:] = 0
    if W: p.W[:, IX[W]] = 1
    else: p.W = src.W[nearest(p.co, src.co)].copy()
    return p
def scarf(B, over, half=.05, front=(.62, .62), name='stole', mat='stole', levels=1, x0=.085, **o):
    """The madder stole of the order: a long band round the neck, its ends hanging in front."""
    n = B.P['Neck']; y0 = n[1]; zs = n[2] + .012; m, rows = 6, 88; q = np.linspace(-1, 1, rows); path = []
    for t in q:
        k = 1 if t > 0 else -1; h = abs(t)
        if h < .3: a = h / .3 * math.pi / 2 * 1.35; path.append((k * .092 * math.sin(a), y0 + .075 * math.cos(a) + .005, zs + .012 - .02 * h / .3))
        else: u = (h - .3) / .7; path.append((k * (x0 + .01 * u), y0 - .07 - .13 * smooth(0, .3, u), zs - .01 - (front[0 if k > 0 else 1]) * u ** 1.05))
    P = np.array(path); T = np.gradient(P, axis=0); out = np.stack([P[:, 0] * .4, P[:, 1] - y0, 0 * P[:, 0] + .05], 1); S = np.cross(T, out); S /= np.linalg.norm(S, axis=1, keepdims=True); co = np.array([P[i] + S[i] * half * w for i in range(rows) for w in np.linspace(-1, 1, m)]); F = [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(rows - 1) for i in range(m - 1)]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; uv = [((i + di) / (m - 1) * half * 2, L[j + dj]) for j in range(rows - 1) for i in range(m - 1) for di, dj in ((0, 0), (1, 0), (1, 1), (0, 1))]; p = Piece(name, co, F, uv, at={'t': np.repeat(q, m), 'v': np.repeat(np.clip((abs(q) - .3) / .7, 0, 1), m)}, mat=mat, **o)
    if (p.normals * (p.co - V(0, y0, zs - .2))).sum(1).mean() < 0: p.flip()
    return fall(p, solid(over), pin=(abs(p.at['t']) < .12) * 1., settle=(50, 14), thick=.008, bend=4e-4, log=name, levels=levels)


def hands_and_head(B, Z, head_tris=2700, hand_tris=560, sleeve=.7, scalp=None, neck=0., chest=None):
    """The skin that shows: head, hands and what the clothes leave bare."""
    N = B.lying(Z); body, W, P = N['body'], N['body'].W, Z['_P']; hw = lambda S: W[:, [i for b, i in IX.items() if b == 'Hand' + S or b.endswith('_' + S.lower())]].sum(1); st = B.now['body'].co; keep, B.now = B.now, N; R0, B.R = B.R, Z['_R']; eyes, brows, lashes = looks(B); B.now, B.R = keep, R0
    head = part(body, (W[:, [IX['Head'], IX['Neck']]].sum(1) > .3) | (st[:, 2] > B.P['Neck'][2] - neck) & (abs(st[:, 0]) < .1 + neck * .6), 'head', mat='skin', tris=head_tris, dens=2.4); sel = (W[:, [IX['Head'], IX['Neck']]].sum(1) > .3) | (st[:, 2] > B.P['Neck'][2] - neck) & (abs(st[:, 0]) < .1 + neck * .6); up = part(B.now['body'], sel, 'head'); m = face(up, B.now['eyes'], scalp=scalp); head.at.update(up.at); out = [head]
    for S, k in SIDES:
        E, H = P['Forearm' + S], P['Hand' + S]; u = (body.co - E) @ unit(H - E) / np.linalg.norm(H - E); q = part(body, (hw(S) > .4) | (W[:, IX['Forearm' + S]] > .5) & (u > sleeve), 'hand' + S, mat='skin', tris=hand_tris, dens=1.5); q.at['grime'] = np.full(len(q.co), .5); q.at['flush'] = np.full(len(q.co), .3); out.append(q)
    return out, [eyes, brows, lashes], m, up
def posed(B, Z): Z['_R'], Z['_P'] = B.rig.solve(Z); return Z
def seat(B, Z, *ps):
    for p in ps: p.co = moved(p, B.R, B.P, Z['_R'], Z['_P']); 
    return ps
def hairs(B, Z, up, **o): p = hair.locks('hair', up, **o); stick(p, Head=1); n = p.o['nor']; seat(B, Z, p); p.o['nor'] = n @ (Z['_R']['Head'] @ B.R['Head'].T).T; return p
def bones_from(B, Z, *ps, times=6): b = B.lying(Z)['body']; [setattr(p, 'W', even(b.W[nearest(p.co, b.co)].astype(float), p.F, times).astype(np.float32)) for p in ps]; return ps


def beard(up, m, n, length, line, seed, **o):
    c = hair.crown(up)[0]; top = up.co[:, 2].max(); P, N, _ = hair.roots(up, n, line, seed)
    return dict(P=P, N=N, flow=lambda p, q: unit(V(p[0] * 1.2, -.35, -1)), length=length, width=.019, segs=3, gravity=.55, lift=.3, curl=.18, wild=.16, seed=seed, off=.004, **o)


SEAT_A = dict(pelvis=(0, .03, -.80), hips=(-17, 0, 0), spine=(30, -7, 7), look=(17, 12, 7), rf=(-.17, -.79, .022), rt=(-60, -18, 0, 0), rk=(-.3, -.1, 1), lf=(.20, -.42, 0), lt=(0, 14, 0, 0), lk=(.4, -.3, 1), rs=(7, 6), ls=(5, 10), re=(-1, .7, -.15), le=(.9, .5, -.5), rc=(12, 20, 12, 12, 4), lc=(22, 36, 22, 12, 5), **palm((-.15, -.125, -.085), (.75, -.6, -.22), (.45, .9, .05)), **palm((.0, -.075, .02), (-.25, -.3, -1), (0, 1, -.15), 'L', 'l'))
def roll(B, Z, low, radius=.021):
    """The upper half of a habit, let down and twisted round the waist: a thick roll of cloth that follows the top of the skirt."""
    p = low.co[low.at['v'] < 1e-5]; c = p.mean(0); R = Z['_R']['Waist']; q = (p - c) @ R; a = np.arctan2(q[:, 0], -q[:, 1]); A = np.linspace(-np.pi, np.pi, 84, endpoint=False); r = np.array([np.hypot(q[:, 0], q[:, 1])[np.argsort(abs(np.angle(np.exp(1j * (a - x)))))[:6]].max() for x in A]); r = np.convolve(np.r_[r[-4:], r, r[:4]], np.ones(7) / 7, 'same')[4:-4] + radius * .55; z = np.interp(A, a[np.argsort(a)], q[np.argsort(a), 2], period=2 * np.pi); z = np.convolve(np.r_[z[-4:], z, z[:4]], np.ones(7) / 7, 'same')[4:-4]
    U = np.stack([np.sin(A), -np.cos(A), 0 * A], 1); big = radius * (1 + .13 * np.sin(5 * A + 1) + .09 * np.sin(11 * A)); P = sweep('roll', c + (np.stack([np.sin(A) * r, -np.cos(A) * r, z + .006 + .005 * np.sin(3 * A)], 1)) @ R.T, big * 1.15, big, U @ R.T, closed=True, sides=26, mat='habit'); n = 26; t = np.repeat(A, n); k = np.tile(np.linspace(0, 2 * np.pi, n, endpoint=False), len(A)); w = 3 * k + 9 * t + .7 * np.sin(7 * t); P.push(-.0052 * abs(np.sin(w / 2)) ** .6 + .0018 * np.sin(2 * k + 23 * t)); P.at['v'] = np.full(len(P.co), .3); return P
def cleric_a():
    """An elder with a wound in the side: habit let down to the waist over a dark undershirt, trunk and brow bandaged, mantle round the shoulders."""
    B = Body('a'); Z = {**BASE, **SEAT_A}; N = B.stand(rc=Z['rc'], lc=Z['lc']); posed(B, Z); P = B.P; T = N['tights']; waist = P['Waist'][2] + .03; t = time.time(); tick = lambda *a: print('TIME', *a, round(time.time() - t, 1), flush=True); earth = [ground()]
    shoes = feet(B, wraps=True); low = skirt(B, merge('m', T, *shoes), waist, .13, flare=.72, mat='habit', levels=0); tick('skirts')
    cape = mantle(B, T, P['Waist'][2] - .1, levels=0, rows=36, n=84, drop=.05, gaps=[.36, .4, .85, 1.7]); tick('mantle'); top = blouse(B, waist, ease=.02, sleeve=.022, cuff=1.06, more=1.04, short=.93, over=.03, neck=.015, mat='rough', levels=0, name='shirt'); tick('shirt'); limb_cloth(low, B); low = carry(B, low, Z, earth); top = carry(B, top, Z, earth); let = roll(B, Z, low); tick('carried'); body = B.lying(Z)['body']; c = body.co; Q = Z['_P']; W = body.W; st = B.now['body'].co; arm = W[:, [i for b, i in IX.items() if b[:3] in ('Arm', 'For', 'Han', 'Cla') or '_0' in b]].sum(1)
    wound = c[np.argmin(((st - V(-.165, -.075, P['Waist'][2] + .07)) ** 2).sum(1))]; body.at.clear(); far = Q['Chest'] + Z['_R']['Chest'] @ V(0, -.02, .2); ring = cuff(top.keep(top.at['torso'] > .6), Q['Waist'], far, .05, np.linalg.norm(far - Q['Waist']) - .05, Z['_R']['Chest'] @ V(0, -1, 0), rows=20, far=.3, tight=True); wound = ring.co[np.argmin(((ring.co - wound) ** 2).sum(1))]; trunk = wind(ring, np.ones(len(ring.co), bool), Q['Waist'], far, .062, name='bandage_trunk', seed=1., blood=[(wound, .06, 1.), (wound + V(.05, -.01, -.04), .035, .7)], tris=900, splits=1); beneath(top, trunk, .006, .06)
    over = [low, let, trunk, top]; cape_cloth(cape, B, .9); cape = carry(B, cape, Z, earth, over, thick=.014); tick('all'); return B, dict(Z=Z, shoes=shoes, skirt=low, let=let, mantle=cape, trunk=trunk, shirt=top, wound=wound)
def pack_cleric_a(B, G):
    Z = G['Z']; low, let, cape, trunk, top_ = G['skirt'], G['let'], G['mantle'], G['trunk'], G['shirt']; bald = lambda a, dz, x, y: dz < np.interp(a, [0, 60, 72, 92, 100, 118, 180], [0, 0, .125, .1, .085, .16, .18]) and dz > np.interp(a, [60, 80, 120, 180], [.03, .045, .05, .055]); skins, eyes, m, up = hands_and_head(B, Z, 1950, 430, scalp=bald, neck=.0)
    N = B.lying(Z); st = B.now['body'].co; W = N['body'].W; arm = lambda *n: W[:, [i for b, i in IX.items() if any(b.startswith(k) for k in n)]].sum(1); bare = part(N['body'], ((st[:, 2] > B.P['Waist'][2]) | (arm('Forearm', 'Hand') > .5)) & (st[:, 2] < B.P['Neck'][2] + .03) & (arm('Hand') < .8) & (W[:, [i for b, i in IX.items() if '_0' in b]].sum(1) < .1) & (W[:, [IX['Head']]].sum(1) < .5), 'trunk', mat='skin', tris=950, dens=1.1); bare.at['blood'] = np.exp(-((bare.co - G['wound'] + V(0, 0, .05)) ** 2).sum(1) / .07 ** 2) * .8; bare.at['grime'] = np.full(len(bare.co), .25); bare = under(under(bare, trunk, .02, .07), top_, .02, .07)
    for q in skins[1:]: q.at['blood'] = (.75 if q.name[-1] == 'R' else .0) * np.exp(-((q.co - G['wound']) ** 2).sum(1) / .09 ** 2)
    c0, top = hair.crown(up); e = m['eye'][2]
    fringe = beard(up, m, 170, .05, bald, 3); fringe.update(flow=lambda p, q: unit(V(0, .5, -1)), length=.05, lift=.22, curl=.2); jaw = lambda a, dz, x, y: a < 97 and dz > top - e + np.interp(a, [0, 12, 26, 45, 70, 90], [.066, .066, .05, .052, .035, .01]) and dz < top - e + np.interp(a, [0, 50, 97], [.145, .13, .1]) and not (a < 14 and top - e + .068 < dz < top - e + .082)
    h1 = hairs(B, Z, up, **fringe); h2 = hairs(B, Z, up, **beard(up, m, 260, lambda p: .05 + .055 * smooth(.05, .0, abs(p[0])) * smooth(e - .06, e - .1, p[2]), jaw, 5)); h = merge('hair', h1, h2); h.o['nor'] = np.concatenate([h1.o['nor'], h2.o['nor']])
    low.at['mud'] = low.at['v'] ** 1.8 * .9; let.at['mud'] = .25 * let.at['v']; flatten(cape); swing = cape.W[:, [IX['ArmR'], IX['ArmL']]] * (.5, .75); cape.W[:, [IX['ArmR'], IX['ArmL']]] -= swing; cape.W[:, IX['Chest']] += swing.sum(1); low.W = even(low.W.astype(float), low.F, 14).astype(np.float32); cape.at['mud'] = .7 * cape.at['v'] ** 3; [beneath(q, cape, .012, .1) for q in (low, let, low, let)]; rimmed(low, low.at['v'] > .5); rimmed(cape, cape.at['v'] > .12); follow(let, B.lying(Z)['body'], 20); follow(top_, B.lying(Z)['body'], 5); beneath(top_, cape); rimmed(top_, top_.at['slv'] > .6); top_.at['mud'] = .4 * smooth(.7, 1, top_.at['slv']); in_metres(top_)
    H = Z['_R']['Head'] @ B.R['Head'].T; at = lambda p: seat_point(B, Z, V(*p)); b0 = V(0, m['eye'][1] + .085, e - .01); brow = cuff(up.keep(up.co[:, 2] > e - .03), b0, b0 + V(0, .13, 1), .034, .088, W='Head', rows=11, tight=True); seat(B, Z, brow); hz = H @ unit(V(0, .13, 1)); brow = wind(brow, np.ones(len(brow.co), bool), at(b0), at(b0) + hz * .1, .036, H @ V(0, -1, 0), .0035, name='bandage_head', seed=1.4, blood=[(at((-.05, m['eye'][1] - .008, e + .07)), .028, 1.)], tris=380, splits=2); Wf = follow(cape.copy(), B.lying(Z)['body'], 30).W; bones_from(B, Z, trunk, brow)
    for p in G['shoes']: seat(B, Z, p); p.o.update(tris=260 if p.name[0] == 'b' else 100); p.at['mud'] = smooth(.12, .02, np.linalg.norm(p.co - Z['_P']['Toes' + p.name[-1]], axis=1)) * .5 + .15
    for p, n in ((low, 1150), (let, 500), (cape, 1130), (trunk, 480), (top_, 800), (bare, 230)): p.o.update(tris=n)
    finish('a', B, [*skins, bare], [low, let, cape, trunk, top_, brow, *G['shoes'], *eyes, h], dict(eye=seat_point(B, Z, m['eye'])), view=1.25, mid=.42, Z=Z, keep_mark=mark_on(cape, np.pi, .62))
def seat_point(B, Z, p, b='Head'): return Z['_R'][b] @ B.R[b].T @ (p - B.P[b]) + Z['_P'][b]
def mark_on(p, a, v, s=.06):
    i = np.argmin(abs(p.at['a'] - a) * .3 + abs(p.at['v'] - v)); k = 0
    for f in p.F:
        if i in f:  # and which way is up there: the embroidery stands straight whatever the grain of the cloth does
            L = np.array([v for g in p.F for v in g]); q = np.zeros((len(p.co), 2)); q[L] = p.uv; w = np.linalg.norm(p.co - p.co[i], axis=1) < .035; n = p.normals[i]; J = np.linalg.lstsq(p.co[w] - p.co[i], q[w] - q[i], rcond=None)[0].T; u = J @ (V(0, 0, 1) - n * n[2]); return (*q[i], s, math.atan2(u[0], u[1]))
        k += len(f)


def trousers(B, low, waist, mat='rough', ease=.012, **o):
    T = B.now['tights']; leg = T.W[:, [IX[b + s] for b in ('Arm', 'Forearm', 'Hand') for s in 'RL']].sum(1) < .3; T.at.clear(); p = T.keep(leg & (T.co[:, 2] > low) & (T.co[:, 2] < waist)).split(); p.name = 'trousers'; p.o = dict(mat=mat, **o); z = p.co[:, 2]; p.push(.004 + ease * smooth(low, low + .08, z)); return fall(p, solid(T), grow=(1.08, 1.11), pin=np.maximum(z < low + .02, z > waist - .03) * 1., settle=(30, 1), thick=.004, bend=1e-4, log='trousers', levels=0)
def crutch(grip, d, high, low):
    """A forked branch with a padded crosspiece, cut this morning."""
    d = unit(d); g = V(*grip); t = np.linspace(low, high, 22); c = np.array([g + d * k + V(.004 * math.sin(k * 9), .005 * math.sin(k * 7 + 1), 0) for k in t]); c -= c[np.argmin(abs(t))] - g; r = .0165 + .002 * np.sin(t * 31) * .6 - .002 * (t - low); P = [sweep('crutch', c, r, r, (0, -1, 0), sides=10, mat='wood')]; h = P[0].at['s']; P[0].at['mud'] = smooth(.2, 0, h); top = c[-1]; side = unit(np.cross(d, V(0, 1, 0)))
    for k in (-1, 1): u = np.linspace(0, 1, 8); P.append(sweep('fork', [top - d * .10 + side * k * .062 * math.sin(q * 1.5) + d * .16 * q for q in u], .0095, .0095, (0, -1, 0), sides=7, mat='wood'))
    u = np.linspace(-1, 1, 14); bar = [top + d * (.062 - .012 * (1 - q * q)) + side * q * .092 for q in u]; P.append(sweep('pad', bar, .017 * np.interp(abs(u), [0, .8, 1], [1, 1, .55]), .017 * np.interp(abs(u), [0, .8, 1], [1, 1, .55]), d, sides=9, mat='bandage')); P[-1].at['band'] = (P[-1].at['s'] * 34) % 1; return P


F_C, W_C = V(-.345, -.43, .86), unit(V(.05, .05, 1)); _f = unit(V(.5, -.86, 0) - W_C * (V(.5, -.86, 0) @ W_C)); _n = -np.cross(_f, W_C)
SEAT_C = dict(pelvis=(0, .0, -.460), hips=(-4, -3, 2), spine=(31, 8, -5), look=(13, -9, 6), rf=(-.21, -.40, .006), rt=(0, -16, 0, 0), rk=(-.35, -.5, 1), lf=(.19, -.78, .02), lt=(-24, 12, 0, 0), lk=(.2, -.2, 1), rs=(9, 12), ls=(2, 8), re=(-1, .5, -.4), le=(1, .4, -.4), rc=GRIP, lc=(20, 32, 20, 12, 5), rh=('W', *(F_C - _f * .083 - _n * .031)), rp=(tuple(_f), tuple(_n)), **palm((-.01, -.115, .20), (-.45, -.25, -.85), (0, 1, 0), 'L', 'l'))
def cleric_c():
    """A cleric-at-arms on a log: mail and the madder stole, a bandaged brow, a bad leg, a crutch to lean on."""
    B = Body('c'); Z = {**BASE, **SEAT_C}; N = B.stand(rc=GRIP, lc=Z['lc']); posed(B, Z); P = B.P; T = N['tights']; waist = P['Waist'][2] + .05; t = time.time(); tick = lambda *a: print('TIME', *a, round(time.time() - t, 1), flush=True); solids = [ground(), box(V(0, .06, .19), V(.6, .19, .19))]; shoes = feet(B)
    legs = trousers(B, .36, waist - .02); low = skirt(B, merge('m', T, legs), waist, .60, flare=.42, pleats=(7, 12), rows=26, n=88, depth=.5, mat='mail', levels=0, name='mail_skirt'); top = blouse(B, waist, ease=.024, sleeve=.012, cuff=1.02, more=1.03, short=.46, over=.02, neck=.02, mat='mail', levels=0, name='mail_shirt'); arms = blouse(B, waist, ease=.012, sleeve=.018, cuff=1.03, short=.92, over=.0, mat='linen', levels=0, name='sleeves'); tick('standing')
    y0 = P['Waist'][1]; straps, line = belt(merge('m', low.keep(low.at['v'] < .3), top.keep(top.at['torso'] > .5)), waist - .012, y0, .046); stole = scarf(B, merge('m', top, straps[0]), .058, (.66, .60), levels=0); tick('stole')
    legs = carry(B, legs, Z, solids); low = carry(B, low, Z, solids, [legs]); top = carry(B, top, Z, solids); arms = carry(B, arms, Z, solids); tick('sat'); straps, _ = belt(merge('m', low.keep(low.at['v'] < .3), top.keep(top.at['torso'] > .5)), Z['_P']['Waist'][2] + .03, Z['_P']['Waist'][1], .046); [stick(p, Pelvis=.6, Waist=.4) for p in straps]; stole = carry(B, stole, Z, solids, [low, top, straps[0]], thick=.016); tick('stole sat')
    return B, dict(Z=Z, shoes=shoes, trousers=legs, skirt=low, top=top, arms=arms, belt=straps, stole=stole)
def pack_cleric_c(B, G):
    Z, Q, R = G['Z'], G['Z']['_P'], G['Z']['_R']; low, top, arms, legs, stole = G['skirt'], G['top'], G['arms'], G['trousers'], G['stole']; line = lambda a, dz, x, y: dz < np.interp(a, [0, 25, 45, 62, 75, 92, 100, 118, 180], [.044, .044, .046, .06, .125, .1, .085, .15, .17]); skins, eyes, m, up = hands_and_head(B, Z, 2050, 450, scalp=line, neck=-.01); b = B.lying(Z)['body']; st = B.now['body'].co
    e = m['eye']; H = R['Head'] @ B.R['Head'].T; hz = H @ V(0, -.16, 1); at = lambda p: seat_point(B, Z, V(*p)); c0 = V(0, e[1] + .085, e[2] - .01); ring = cuff(up.keep(up.co[:, 2] > e[2] - .03), c0, c0 + V(0, .13, 1), .034, .088, W='Head', rows=11, tight=True); seat(B, Z, ring); hz = H @ unit(V(0, .13, 1)); brow = wind(ring, np.ones(len(ring.co), bool), at(c0), at(c0) + hz * .1, .036, H @ V(0, -1, 0), .0035, name='bandage_head', seed=2., blood=[(at((-.055, e[1] - .012, e[2] + .062)), .032, 1.)], tris=520, splits=2)
    K, A, F = Q['ThighL'], Q['ShinL'], Q['FootL']; c = legs.co; u = (c - K) @ unit(A - K); ring = cuff(legs.keep((c[:, 0] > .01) & (u > .12) & (u < .45)), K, A, .20, .355, (0, -.3, 1), far=.17); thigh = wind(ring, np.ones(len(ring.co), bool), K, A, .05, (0, -.3, 1), .005, name='bandage_leg', seed=.6, blood=[(K + (A - K) * .66 + V(.02, 0, .085), .055, 1.05)], tris=420, splits=1)
    jaw = lambda a, dz, x, y: a < 96 and dz > e_ + np.interp(a, [0, 12, 26, 45, 70, 90], [.07, .068, .054, .058, .04, .01]) and dz < e_ + np.interp(a, [0, 50, 97], [.15, .14, .1]) and not (a < 14 and e_ + .072 < dz < e_ + .088); e_ = up.co[:, 2].max() - e[2]; h = hairs(B, Z, up, **{**beard(up, m, 230, .021, jaw, 6), 'width': .013, 'segs': 2, 'curl': .3})
    [rimmed(p, w) for p, w in ((low, low.at['v'] > .5), (top, top.at['slv'] > .3), (arms, arms.at['slv'] > .6), (stole, None))]; low.at['mud'] = .3 * low.at['v']; stole.at['mud'] = .55 * stole.at['v'] ** 2; arms.at['mud'] = .5 * smooth(.75, 1, arms.at['slv']); legs.at['mud'] = np.full(len(c), .3); limb = B.lying(Z)['body']; [follow(p, limb, n) for p, n in ((low, 26), (top, 6), (arms, 5), (legs, 5))]; follow(stole, limb, 30); arms = arms.keep(arms.at['slv'] > .26); arms.push(-.014 * (1 - smooth(.44, .53, arms.at['slv']))); bones_from(B, Z, brow, thigh)
    for p in stole, low:  # what hangs between the legs follows both
        W = p.W; a = W[:, [IX[k + s] for k in ('Arm', 'Forearm', 'Hand') for s in 'RL']].sum(1); W[:, IX['Chest']] += a; W[:, [IX[k + s] for k in ('Arm', 'Forearm', 'Hand') for s in 'RL']] = 0
    for p in G['shoes']: seat(B, Z, p); p.o.update(tris=280 if p.name[0] == 'b' else 110); p.at['mud'] = smooth(.12, .02, np.linalg.norm(p.co - Q['Toes' + p.name[-1]], axis=1)) * .5 + .15
    for p, n in ((low, 850), (top, 1150), (arms, 620), (legs, 950), (stole, 560)): p.o.update(tris=n)
    [in_metres(p) for p in (top, arms, legs)]
    pole = crutch(F_C, W_C, .47, -.86 / W_C[2] + .012); [stick(p, HandR=1) for p in pole]
    finish('c', B, skins, [low, top, arms, legs, stole, brow, thigh, *G['shoes'], *group(G['belt'], 'belt', 260), *group(pole, 'staff', 420), *eyes, h], dict(eye=at(e)), view=1.7, mid=.66, Z=Z, keep_mark=(.058, .13, .042), keep_fistR=F_C, keep_fistL=Q['HandL'])


CZ = .345  # what they lie on, metres of the body (the cot of camp_kit.py)
LIE_B = dict(pelvis=(-.01, -.03, -.84 + CZ + .125), hips=(-90, 0, 2, 0), spine=(7, 3, -2, 0), look=(-74, 4, 0, 22), rf=(-.12, -.80, CZ + .012), rt=(-64, -16, 0, 0), rk=(-.3, -.2, 1), lf=(.15, -.45, CZ + .004), lt=(-4, 10, 0, 0), lk=(.42, -.2, 1), rs=(3, 4), ls=(-2, -6), re=(-1, .55, -.2), le=(1, .4, -.4), rc=(12, 22, 14, 10, 4), lc=(26, 42, 28, 16, 6), lh=('W', .345, -.045, CZ + .06), lp=((.05, -1, -.12), (-.25, -.05, 1)), **palm((.015, -.135, -.055), (.9, -.12, .1), (.05, 1, 0)))
def cleric_b():
    """A young healer lying on her back, feverish: linen shift, bandaged leg and forearm, her hair in a plait."""
    B = Body('b'); Z = {**BASE, **LIE_B}; N = B.stand(rc=Z['rc'], lc=Z['lc']); posed(B, Z); P = B.P; T = N['tights']; waist = P['Waist'][2] + .06; t = time.time(); tick = lambda *a: print('TIME', *a, round(time.time() - t, 1), flush=True); solids = [ground(), box(V(0, 0, CZ - .10), V(.36, 1.0, .10)), box(V(0, .70, CZ + .02), V(.21, .13, .045))]
    low = skirt(B, T, waist, .40, flare=.42, pleats=(9, 15), rows=34, n=92, depth=.8, mat='linen', levels=0); top = blouse(B, waist, ease=.028, sleeve=.026, cuff=1.06, short=.9, over=.03, neck=-.0, mat='linen', levels=0); tick('standing'); low = carry(B, low, Z, solids); top = carry(B, top, Z, solids); tick('lying')
    return B, dict(Z=Z, skirt=low, top=top)
def pack_cleric_b(B, G):
    Z, Q, R = G['Z'], G['Z']['_P'], G['Z']['_R']; low, top = G['skirt'], G['top']; b = B.lying(Z)['body']; st = B.now['body'].co; line = lambda a, dz, x, y: dz < np.interp(a, [0, 25, 45, 62, 75, 92, 100, 118, 180], [.04, .042, .05, .064, .12, .09, .08, .15, .17]); skins, eyes, m, up = hands_and_head(B, Z, 2100, 440, scalp=line, neck=.03); e = m['eye']; at = lambda p: seat_point(B, Z, V(*p)); c0, top_ = hair.crown(up)
    P, N, _ = hair.roots(up, 235, line, 9); knot = V(-.042, c0[1] + .058, c0[2] - .075); h = hair.locks('hair', up, P, N, lambda p, n: unit(V((1 if p[0] > -.004 else -1) * (.25 + .8 * smooth(c0[1] + .02, c0[1] - .08, p[1])), .75, -.55)), lambda p: float(np.clip(1.12 * np.linalg.norm(knot - p), .05, .26)), .027, 5, 1.1, .06, .05, .05, seed=4, off=.0045, aim=knot, wide=[.9, 1., .9, .75, .55, .35]); stick(h, Head=1); n0 = h.o['nor']; seat(B, Z, h); h.o['nor'] = n0 @ (R['Head'] @ B.R['Head'].T).T; h.co[:, 2] = np.maximum(h.co[:, 2], CZ + .012 + .02 * (np.arange(len(h.co)) % 7) / 7)
    C = lambda *p: Q['Chest'] + R['Chest'] @ V(*p); path = np.array([C(-.045, .035, .40), C(-.085, -.01, .345), C(-.105, -.085, .285), C(-.098, -.135, .20), C(-.085, -.158, .10), C(-.06, -.165, .01), C(-.045, -.158, -.05)]); q = np.linspace(0, 6, 46); path = np.stack([np.interp(q, range(7), path[:, k]) for k in range(3)], 1); path = np.stack([np.convolve(np.pad(path[:, k], 4, 'edge'), np.ones(9) / 9, 'valid') for k in range(3)], 1); up_ = R['Chest'] @ V(0, -1, 0); T = unit(path[-1] - path[0]); sd = np.cross(up_, T); w = np.linspace(0, 2 * np.pi * 4.2, 46); th = .0125 * np.interp(np.linspace(0, 1, 46), [0, .8, 1], [1, .85, .55]); braid = [sweep('braid', path + np.outer(.0115 * np.sin(w + k * 2.094), sd) + np.outer(.0055 * np.sin(2 * (w + k * 2.094)) + .010, up_), th * .8, th * .62, up_, sides=7, mat='braid') for k in range(3)]; tie = sweep('tie', [path[-3] + up_ * .010 + (sd * math.cos(a) + up_ * math.sin(a)) * .0145 for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], .007, .0015, [sd * math.cos(a) + up_ * math.sin(a) for a in np.linspace(0, 2 * np.pi, 10, endpoint=False)], closed=True, mat='rope')
    K, A, F = Q['ThighL'], Q['ShinL'], Q['FootL']; left = st[:, 0] > 0; u = (b.co - A) @ unit(F - A) / np.linalg.norm(F - A); ring = cuff(b.keep(left & (st[:, 2] < .62)), A, F, .075, .335, (0, -1, .3), rows=20, far=.13); shin = wind(ring, np.ones(len(ring.co), bool), A, F, .05, (0, -1, .3), .004, name='bandage_shin', seed=.4, blood=[(A + (F - A) * .42 + V(-.02, -.05, .02), .05, 1.05)], tris=520, splits=2)
    E, H = Q['ForearmL'], Q['HandL']; u = (b.co - E) @ unit(H - E) / np.linalg.norm(H - E); ring = cuff(b.keep(b.W[:, [IX[k] for k in ('ArmL', 'ForearmL', 'HandL')]].sum(1) > .5), E, H, .05, np.linalg.norm(H - E) - .004, (0, 0, 1), rows=16, n=40, far=.09); arm = wind(ring, np.ones(len(ring.co), bool), E, H, .042, (0, 0, 1), .0035, name='bandage_arm', seed=2.2, blood=[(E + (H - E) * .55 + V(0, 0, .035), .032, .85)], tris=360, splits=2)
    legs = part(b, st[:, 2] < .50, 'legs', mat='skin', tris=1000, dens=1.1); legs.at.clear(); legs.at['grime'] = np.full(len(legs.co), .6); fore = part(b, (b.W[:, IX['ForearmL']] > .3) & (u > -.1) & (u < .3), 'fore', mat='skin', tris=80); fore.at.clear(); [follow(p, b, n) for p, n in ((low, 12), (top, 6))]; top = top.keep(~((top.co[:, 0] > .1) & (top.at['slv'] > .56))); bones_from(B, Z, shin, arm)
    rimmed(low, low.at['v'] > .5); rimmed(top, top.at['slv'] > .3); low.at['mud'] = .5 * low.at['v'] ** 2; top.at['mud'] = .3 * smooth(.6, .9, top.at['slv']); low.at['blood'] = np.zeros(len(low.co));
    for p, n in ((low, 1700), (top, 1500)): p.o.update(tris=n)
    for p in braid + [tie]: stick(p, Chest=1)
    finish('b', B, [*skins, legs, fore], [low, top, shin, arm, *group(braid + [tie], 'braid', 420), *eyes, h], dict(eye=at(e)), view=1.5, mid=.5, Z=Z)


if __name__ == '__main__':
    import pickle; who = sys.argv[1]; store = os.path.join(TMP, who + '_cloth.pkl'); hair.strands(os.path.join(TMP, 'strands.png'))
    who = who if who == 'acolyte' else 'cleric_' + who
    if 'again' in sys.argv: made = pickle.load(open(store, 'rb'))  # the cloth as it fell last time
    else: made = globals()[who](); pickle.dump(made, open(store, 'wb'))
    globals()['pack_' + who](*made)
