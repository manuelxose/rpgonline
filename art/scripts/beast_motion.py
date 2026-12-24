"""Pose language for four-legged beasts: paws are placed on the ground, the joints are solved (NumPy only). Used by barghest_motion.py.

glTF axes: +Y up, +Z forward, +X left; every rest rotation is the identity. Angles in degrees, + pitch tips the nose down.
A pose is a dict of:
  p, pr    pelvis offset and euler (pitch, yaw, roll)          b, by, br  back: arch (+ rounds it up), side bend, twist, spread from loin to chest
  n        pitch of the neck                                    h, hy, hr  pitch, yaw and roll of the head, against the trunk's heading
  jaw      mouth opening                                        ear        + lays the ears back
  t, ts    tail: lift of the root and curl, side sweep          mane       lift of the mane
  FL FR HL HR   paw: x, lift, z against its place at rest, and roll of the foot over its toes
  fold     (4,) 0 the leg carries, 1 it folds under the body    lie        0 paws on the ground .. 1 paws hang from the trunk
"""
import numpy as np
from beast_sdf import euler, unit

LEGS = ('FL', 'FR', 'HL', 'HR')
REST = dict(p=(0, 0, 0), pr=(0, 0, 0), b=0, by=0, br=0, n=0, h=0, hy=0, hr=0, jaw=4, ear=0, t=(0, 0), ts=0, mane=0, FL=(0, 0, 0, 0), FR=(0, 0, 0, 0), HL=(0, 0, 0, 0), HR=(0, 0, 0, 0), fold=(0, 0, 0, 0), lie=0)
ang = lambda a, b: np.degrees(np.arctan2(np.cross(a, b)[..., 0], (a * b).sum(-1)))   # turn from a to b about +X


def rx(d): return euler(d, 0, 0)
def frame(u, h): u = unit(u); h = unit(h - u * (h @ u)); return np.stack([u, h, np.cross(u, h)], 1)
def quat(m):
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; return np.array([(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4])
    i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1 + m[i, i] - m[j, j] - m[k, k], 1e-9)) * 2; q = np.zeros(4)
    q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s; return q


class Beast:
    def __init__(s, joints):
        s.parent = {k: p for k, (p, _) in joints.items()}; s.J = {k: np.array(v, float) for k, (_, v) in joints.items()}; s.names = list(joints); s.off = {k: s.J[k] - (s.J[p] if p else 0) for k, p in s.parent.items()}
        s.tip = {'F': np.array([.118, 0, .392]), 'H': np.array([.108, 0, -.332])}   # where a paw rolls over: the points of its claws

    def two_bone(s, S, H, u0, f0, h0, pole):
        """Global rotations of both bones of a limb from S to H; h0 is the normal of its plane at rest."""
        a, b = np.linalg.norm(u0), np.linalg.norm(f0); d = H - S; L = np.clip(np.linalg.norm(d), abs(a - b) + .01, (a + b) * .992); n = unit(d); x = (a * a - b * b + L * L) / (2 * L); y = np.sqrt(max(a * a - x * x, 0))
        side = unit(pole - n * (pole @ n)); E = S + n * x + side * y; W = S + n * L; h = np.cross(E - S, W - E); h = h * np.sign(h @ h0 + 1e-12)
        return frame(E - S, h) @ frame(u0, h0).T, frame(W - E, h) @ frame(f0, h0).T, E, W

    def leg(s, k, pose, G, at):
        """Solves one leg: the two lower joints share the bending as the tendons of a wolf make them do."""
        J, sd, fore = s.J, k[1], k[0] == 'F'; m = 1 if sd == 'L' else -1; M = np.array([m, 1, 1]); up, lo, foot, toe = [n + sd for n in (('Arm', 'Forearm', 'Hand', 'Paw') if fore else ('Thigh', 'Shin', 'Foot', 'Toes'))]
        trunk = 'Chest' if fore else 'Pelvis'; x, lift, z, roll = pose[k]; fold = pose['fold'][LEGS.index(k)]; lie = pose['lie']; T0 = s.tip[k[0]] * M; yaw = G[trunk]
        R = rx(roll); T = T0 + (x, lift, z)
        if lie: B = G[trunk] @ euler(roll, 0, 0); T = T * (1 - lie) + (at(trunk) + G[trunk] @ (T0 + (x, lift, z) - J[trunk])) * lie; R = s.mid(R, B, lie)
        K = T + R @ (J[toe] - T0)
        loc = {}
        if fore:
            piv = at('Scapula' + sd); S0 = G['Chest'] @ (J[up] - J['Scapula' + sd]); line = G['Chest'].T @ (K - (piv + S0)); swing = np.clip(ang(unit(J[toe] - J[up]), unit(line)) * .42, -20, 20); short = np.linalg.norm(K - piv - S0) / np.linalg.norm(J[toe] - J[up])
            loc['Scapula' + sd] = rx(swing - 10 * np.clip(short - 1, -.4, .3)); G['Scapula' + sd] = G['Chest'] @ loc['Scapula' + sd]
        S = at(up); u0, f0, m0 = J[lo] - J[up], J[foot] - J[lo], J[toe] - J[foot]; h0 = np.cross(u0, f0); pole = G[trunk] @ np.array([m * .10, 0, -1. if fore else 1.])
        r_lo, r_foot = ang(u0, f0), ang(f0, m0); Yw = euler(0, np.degrees(np.arctan2(G[trunk][0, 2], G[trunk][2, 2])) * .5, 0) if not lie else np.eye(3)
        base = s.mid(Yw, G[trunk], lie) if lie else Yw
        def cost(q):
            c, s_ = np.cos(np.radians(q)), np.sin(np.radians(q)); mv = np.stack([np.full_like(q, m0[0]), m0[1] * c - m0[2] * s_, m0[1] * s_ + m0[2] * c], 1) @ base.T; W = K - mv; d = W - S; D = np.linalg.norm(d, axis=1); l1, l2 = np.linalg.norm(u0), np.linalg.norm(f0); L = np.clip(D, abs(l1 - l2) + .01, (l1 + l2) * .992); n = d / D[:, None]
            x = (l1 * l1 - l2 * l2 + L * L) / (2 * L); y = np.sqrt(np.maximum(l1 * l1 - x * x, 0)); side = unit(pole - n * (n @ pole)[:, None]); E = n * x[:, None] + side * y[:, None]; f = n * L[:, None] - E
            lo_, ft = (ang(E @ base, f @ base) - r_lo + 180) % 360 - 180, (ang(f @ base, mv @ base) - r_foot + 180) % 360 - 180; want = fold * 78 - 6 * min(1, roll / 8) if fore else lo_ * -.85 - fold * 14
            return ((ft - want) / 30) ** 2 + ((D - L) * 60) ** 2 + (q / 150) ** 2
        q = np.linspace(-95, 95, 39); a = q[np.argmin(cost(q))]
        for w in (5., .5): q = np.linspace(a - w, a + w, 21); a = q[np.argmin(cost(q))]
        Mr = base @ rx(a); W = K - Mr @ m0; A, F, E, H = s.two_bone(S, W, u0, f0, h0, pole); miss = np.linalg.norm(H - W)
        par = G['Scapula' + sd] if fore else G['Pelvis']; loc[up] = par.T @ A; loc[lo] = A.T @ F; loc[foot] = F.T @ Mr; droop = R @ rx(28 * fold) if fold else R; loc[toe] = Mr.T @ (base @ droop if not lie else droop)
        G.update({up: A, lo: F, foot: Mr, toe: Mr @ loc[toe]}); return loc, miss

    def mid(s, A, B, t):
        D = A.T @ B; a = np.arccos(np.clip((np.trace(D) - 1) / 2, -1, 1)); 
        if a < 1e-5: return A
        w = np.array([D[2, 1] - D[1, 2], D[0, 2] - D[2, 0], D[1, 0] - D[0, 1]]) / (2 * np.sin(a)) if abs(np.sin(a)) > 1e-4 else np.array([0, 0, 1.]); a *= t; K = np.array([[0, -w[2], w[1]], [w[2], 0, -w[0]], [-w[1], w[0], 0]]); return A @ (np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K)

    def solve(s, P):
        L = {n: np.eye(3) for n in s.names}; G = {'Root': np.eye(3)}; X = {'Root': np.zeros(3)}
        def put(n, m): L[n] = m; q = s.parent[n]; G[n] = G[q] @ m; X[n] = X[q] + G[q] @ s.off[n]
        def at(n): q = s.parent[n]; return (X[q] if q in X else at(q)) + G[q] @ s.off[n]
        L['Pelvis'] = euler(*P['pr']); G['Pelvis'] = L['Pelvis']; X['Pelvis'] = s.J['Pelvis'] + P['p']
        for n, k in (('Spine', .30), ('Loin', .38), ('Chest', .32)): put(n, euler(P['b'] * k, P['by'] * k, P['br'] * k))
        C = G['Chest']; lie = P['lie']; pitch = np.degrees(np.arcsin(np.clip(-C[1, 2], -1, 1))); B = euler(0, np.degrees(np.arctan2(C[0, 2], C[2, 2])), 0) @ euler(pitch * .25, 0, 0); B = s.mid(B, C, lie) if lie else B
        for n, m in (('Neck', (P['n'], .30, .2)), ('Nape', (P['n'] * .6 + P['h'] * .4, .62, .5)), ('Head', (P['h'], 1, 1))): put(n, G[s.parent[n]].T @ B @ euler(m[0], P['hy'] * m[1], P['hr'] * m[2]))
        put('Jaw', rx(P['jaw'] - s.open)); put('WeaponR', np.eye(3))
        for sd, k in (('L', 1), ('R', -1)): put('Ear' + sd, euler(-P['ear'] * .5, k * P['ear'] * .7 + P.get('ear' + sd, 0), 0))
        put('Mane', rx(P['mane'])); put('Hackle', rx(P['mane'] * .8)); lift, curl = P['t']
        for i in range(5): put(f'Tail{i}', euler(lift if i == 0 else curl, 0, 0) @ euler(0, 0, P['ts'] * (.5 if i == 0 else .32)))
        miss = {}
        for k in LEGS:
            loc, miss[k] = s.leg(k, P, G, lambda n: X[n] if n in X else (X[s.parent[n]] if s.parent[n] in X else X['Chest'] + G['Chest'] @ s.off['Scapula' + n[-1]]) + G[s.parent[n]] @ s.off[n]); L.update(loc)
        return L, X['Pelvis'], miss

    def world(s, L, pel):
        G, X = {}, {}
        for n in s.names:
            q = s.parent[n]; G[n] = L[n] if q is None else G[q] @ L[n]; X[n] = pel if n == 'Pelvis' else np.zeros(3) if q is None else X[q] + G[q] @ s.off[n]
        return G, X


def pchip(x, y, q):
    """Monotone cubic through the keys: no stop at each one, no overshoot."""
    x, y = np.array(x, float), np.array(y, float); h = np.diff(x)[:, None]; d = np.diff(y, axis=0) / h; m = np.zeros_like(y)
    if len(x) > 2:
        a, b = d[:-1], d[1:]; w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        with np.errstate(all='ignore'): m[1:-1] = np.where(a * b > 0, (w1 + w2) / (w1 / a + w2 / b), 0)
    i = np.clip(np.searchsorted(x, q, 'right') - 1, 0, len(h) - 1); t = ((q - x[i]) / h[i, 0])[:, None]; t = np.clip(t, 0, 1); H = h[i]
    return (2 * t ** 3 - 3 * t ** 2 + 1) * y[i] + (t ** 3 - 2 * t ** 2 + t) * H * m[i] + (-2 * t ** 3 + 3 * t ** 2) * y[i + 1] + (t ** 3 - t ** 2) * H * m[i + 1]


def merged(a, **o): return {**a, **o}
def act(base, dur, keys, steps=(), end=None, fps=30):
    """keys: [(second, overrides)], each built on the one before. steps: [(leg, from second, to second, (x, z), height[, < 1 to reach forward early])]: a paw leaves the ground only here."""
    n = max(2, round(dur * fps)); q = np.linspace(0, dur, n + 1); ks = [(0, dict(base))]
    for t, o in keys: ks.append((t, dict(base) if o is None else {**ks[-1][1], **o}))
    if ks[-1][0] < dur - 1e-6: ks.append((dur, dict(end or base)))
    T = [k[0] for k in ks]; tr = {f: pchip(T, [np.atleast_1d(np.array(k[1][f], float)) for k in ks], q) for f in base}
    for leg in LEGS:
        mine = [z for z in steps if z[0] == leg]
        if not mine: continue
        cur = np.array(base[leg], float); w = np.tile(cur, (n + 1, 1)); fi = LEGS.index(leg)
        for _, t0, t1, to, high, *early in mine:
            f = np.clip((q - t0) / (t1 - t0), 0, 1); e = f ** early[0] if early else f; e = e * e * (3 - 2 * e); a = (f > 0) & (f < 1); w[f > 0, 0] = cur[0] + (to[0] - cur[0]) * e[f > 0]; w[f > 0, 2] = cur[2] + (to[1] - cur[2]) * e[f > 0]; w[a, 1] = high * np.sin(np.pi * f[a]) ** .8; w[a, 3] = 34 * np.sin(np.pi * np.minimum(1, f[a] * 1.6)) * (1 - f[a]); tr['fold'][:, fi] = np.maximum(tr['fold'][:, fi], np.where(a, np.sin(np.pi * f) * min(1, high / .10), 0)); cur = np.array([to[0], 0, to[1], 0])
        tr[leg] = w
    return [{f: (tr[f][i] if np.ndim(base[f]) else float(tr[f][i][0])) for f in base} for i in range(n + 1)]


SPRINGS = dict(t0=(9, .45), t1=(8, .38), t2=(7, .34), ts0=(8, .4), ts1=(6.5, .32), ts2=(5.5, .28), mane=(11, .35), ear=(16, .5))
def finish(beast, frames, loop, fps=30):
    """Solves the frames and lets tail, mane and ears trail behind the body on damped springs. → times, quaternions, pelvis path, worst miss of a planted paw."""
    n = len(frames); order = list(range(n - 1)) * 3 + list(range(n)) if loop else [0] * 12 + list(range(n)); dt = 1 / fps; st = {k: 0. for k in SPRINGS}; ve = dict(st); out = {}; prev = None
    pel = np.array([f['p'] for f in frames], float); pr = np.array([f['pr'] for f in frames], float); up = np.array([[f['n'], f['h']] for f in frames], float); ch = np.array([[f['pr'][0] + f['b'], f['pr'][1] + f['by']] for f in frames], float)
    for c, i in enumerate(order):
        j = order[max(c - 1, 0)]; vy, vz = (pel[i] - pel[j])[1:] / dt; wp, wy = (pr[i] - pr[j])[:2] / dt; wc = (ch[i] - ch[j])[0] / dt; wn = (up[i] - up[j])[0] / dt
        lift, curl = frames[i]['t']; ts = frames[i]['ts']; kick = np.clip(-vy * 14 + wp * .09, -30, 30)
        goal = dict(t0=lift + kick * .5, t1=curl + kick * .35, t2=curl + kick * .45, ts0=ts * .5 - wy * .10, ts1=ts * .34 - wy * .12, ts2=ts * .36 - wy * .14, mane=frames[i]['mane'] + np.clip(-vy * 16 + wn * .05 + wc * .04, -16, 22), ear=frames[i]['ear'] + np.clip(vy * 10, -8, 12))
        for k, (w, z) in SPRINGS.items():
            for _ in range(3): ve[k] += (w * w * (goal[k] - st[k]) - 2 * z * w * ve[k]) * dt / 3; st[k] += ve[k] * dt / 3
        out[i] = dict(st)
    if loop: out[n - 1] = out[0]
    Q = {b: [] for b in beast.names}; pos = []; worst = 0
    for i, f in enumerate(frames):
        o = out[i]; f = {**f, 'mane': o['mane'], 'ear': o['ear']}; L, p, miss = beast.solve(f); lim = lambda v, a: float(np.clip(v, -a, a))
        for k, (a, sw) in enumerate(((o['t0'], o['ts0']), (o['t1'], o['ts1']), (o['t1'], o['ts1']), (o['t2'], o['ts2']), (o['t2'], o['ts2']))): L[f'Tail{k}'] = euler(lim(a, 75), 0, 0) @ euler(0, 0, lim(sw, 40))
        worst = max(worst, max((m for k, m in miss.items() if f[k][1] < .004), default=0) * (1 - f['lie'])); pos.append(p)
        for b in beast.names: q = quat(L[b]); Q[b].append(q if not Q[b] or q @ Q[b][-1] >= 0 else -q)
    t = np.arange(n) / fps; same = lambda v: np.abs(v - v[0]).max() < 1e-5
    rot = {b: np.array(v) for b, v in Q.items()}; rot = {b: (v[:1].repeat(2, 0) if False else v) for b, v in rot.items() if not (same(v) and abs(abs(v[0][3]) - 1) < 1e-7)}
    return t, rot, np.array(pos), worst
