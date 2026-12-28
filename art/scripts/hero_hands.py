"""Closes the hands of the heroes round a haft and gives them fingers that open.

The figures were sculpted with their hands relaxed: the fingers of some were bent blindly before rigging and others stayed open, and the
weapon lay across the back of the fist. Here the fingers are found on the exported mesh (how far along the hand every point lies, solved as
heat from the knuckles to the tips), laid round a haft of the thickness the weapons have, and the socket of the weapon is moved to its axis.
Three bones a hand, Fingers, Tips and Thumb, open what this closes: the clips turn them about the haft (hero_moves.py, `ol` and `or`).

    python art/scripts/hero_hands.py eldric [kael ...]     # rewrites apps/web/public/assets/models/characters/<hero>.glb
    python art/scripts/hero_hands.py --to <folder> kael    # writes a copy to look at instead

It works on the exported file, as limb_seams.py does, and running it twice changes nothing.
"""
import heapq, os, sys, tempfile
import numpy as np
from limb_seams import File, MODELS, compress, store
HAFT = .0185
#: open: relaxed fingers still to be bent, front: palms to the viewer, roll: degrees that lay the knuckles along the haft;
#: axis: middle of the hollow of an already bent fist, right and left, from the wrist (towards the palm, back to the forearm)
HAND = {
    'eldric': dict(open=1, front=1, roll=60), 'aldous': dict(open=1, front=1, roll=72), 'silvia': dict(open=1, front=1, roll=48), 'maelis': dict(open=1, roll=50),
    'kael': dict(axis=((0.017, -0.073), (0.022, -0.0705))), 'torvald': dict(axis=((0.02, -0.085), (0.0226, -0.082))), 'nilo': dict(axis=((0.0167, -0.061), (0.0205, -0.063))), 'sylra': dict(axis=((0.0148, -0.068), (-0.017, -0.05))),
    'ismere': dict(axis=((0.004, -0.073), (0.006, -0.072))), 'inigo': dict(axis=((0.003, -0.07), (0.0074, -0.074))), 'manveth': dict(axis=((0.0183, -0.074), (0.012, -0.078))), 'vesna': dict(axis=((0.0097, -0.062), (0.0125, -0.06))),
    'dorrin': dict(axis=((0.0092, -0.067), (0.022, -0.072))), 'ingrith': dict(axis=((0.0046, -0.07), (0.0054, -0.068))), 'kerra': dict(axis=((0.0123, -0.071), (0.017, -0.071))), 'liss': dict(axis=((0.0055, -0.073), (0.007, -0.062))),
    'martino': dict(axis=((0.006, -0.065), (0.003, -0.066))), 'runa': dict(axis=((0.006, -0.058), (0.004, -0.058))), 'orsen': dict(axis=((0.014, -0.058), (0.014, -0.057))), 'jarek': dict(roll=30, axis=((0.012, -0.068), (0.014, -0.066))),
    'sabeth': dict(axis=((0.028, -0.045), (0.008, -0.048))),
}


def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def spread(n, e, l, seeds):
    """Shortest way over the skin from the seeds."""
    near = [[] for _ in range(n)]
    for (a, b), d in zip(e, l): near[a].append((b, d)); near[b].append((a, d))
    g = np.full(n, np.inf); g[seeds] = 0; q = [(0., int(i)) for i in seeds]
    while q:
        d, i = heapq.heappop(q)
        if d > g[i]: continue
        for k, w in near[i]:
            if d + w < g[k]: g[k] = d + w; heapq.heappush(q, (d + w, k))
    return g
def pieces(n, e, on):
    p = np.where(on, np.arange(n), -1); e = e[on[e].all(1)]
    while len(e):
        lo = np.minimum(p[e[:, 0]], p[e[:, 1]]); was = p.copy(); np.minimum.at(p, e[:, 0], lo); np.minimum.at(p, e[:, 1], lo)
        if (was == p).all(): break
    return p


def roll(q, deg):
    """Turns the hand about its forearm; the forearm takes the twist little by little."""
    a = np.radians(deg) * (1 - smooth(0, .12, q[:, 1])); c, s = np.cos(a), np.sin(a); return np.stack([c * q[:, 0] + s * q[:, 2], q[:, 1], c * q[:, 2] - s * q[:, 0]], 1)


class Hand:
    """One hand in its own frame: x towards the palm, y back to the wrist, z along the haft to the thumb."""
    def __init__(self, P, I, weight, frame, k, how):
        self.frame, self.k, self.how = frame, k, how; q = (P - frame[:3, 3]) @ frame[:3, :3] * [k, 1, 1]; self.of = np.flatnonzero(weight > .3)
        self.w = np.unique(np.round(q[self.of], 5), axis=0, return_inverse=True)[1].ravel(); n = self.n = self.w.max() + 1; self.q = np.zeros((n, 3)); self.q[self.w] = q[self.of]
        at = np.full(len(P), -1); at[self.of] = self.w; t = at[I]; self.t = t = t[(t >= 0).all(1)]
        e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); e = np.unique(np.sort(e, 1), axis=0); self.e = e = e[e[:, 0] != e[:, 1]]; self.l = np.linalg.norm(self.q[e[:, 0]] - self.q[e[:, 1]], axis=1).clip(1e-4)
        q = self.q; g = spread(n, e, self.l, np.flatnonzero(q[:, 1] > -.012)); self.loose = ~np.isfinite(g); g[self.loose] = 0; self.g = g; self.long = L = np.quantile(g[~self.loose], .985); self.roll = 0.
        self.cut = cut = how.get('knuckle', .5) * L; self.fingers = g > cut; self.thumb = self.find(cut); self.turn()
    def turn(self):
        """Hands sculpted with the palm to the viewer: the row of knuckles is laid along the haft."""
        q, g = self.q, self.g; band = (g > .85 * self.cut) & (g < 1.2 * self.cut) & ~self.thumb; c = q[band][:, [0, 2]]; c = c - c.mean(0); v = np.linalg.eigh(c.T @ c)[1][:, 1]
        if v[1] < 0: v = -v
        a = np.degrees(np.arctan2(v[0], v[1])); self.lean = a; self.roll = r = self.how.get('roll', 0)
        self.q = roll(q, r)
    def find(self, cut):
        """The thumb: the piece past the knuckles that ends before the fingers do and stands to the thumb's side."""
        q, g, L = self.q, self.g, self.long; out = np.zeros(self.n, bool); side = np.array([-1., 0, .4]) if self.how.get('front') else np.array([0, 0, 1.])
        for c in np.linspace(.35, 1.1, 24) * cut:
            p = pieces(self.n, self.e, g > c)
            for k in np.unique(p[p >= 0]):
                m = p == k; tip = g[m].max()
                if 4 < m.sum() < .3 * self.n and tip < .93 * L and tip > c + .009 and (q[m].mean(0) - np.median(q[self.fingers], 0)) @ side > .012 and not self.how.get('thumbless'): out |= m
            if out.any(): break
        return out

    def close(self): return self.wrap() if self.how.get('open') else self.widen()
    def widen(self):
        """A fist already bent: its axis is the hollow of the fingers, which opens to the thickness of the haft as flesh would."""
        q, g = self.q, self.g; f = q[self.fingers & ~self.thumb & ~self.loose]; c = np.array(self.how['axis'][0 if self.k > 0 else 1])
        d = q[:, :2] - c; r = np.linalg.norm(d, axis=1).clip(1e-5); new = q.copy(); m = ~self.loose; p = 2.6; new[m, :2] = (c + d / r[:, None] * ((r ** p + HAFT ** p) ** (1 / p))[:, None])[m]
        d = new[:, :2] - c; r = np.linalg.norm(d, axis=1).clip(1e-5); m = self.fingers & ~self.thumb & ~self.loose; most = np.quantile(r[m], .88) * 1.04; m &= r > most; new[m, :2] = (c + d / r[:, None] * (most + (r - most) * .12)[:, None])[m]  # a finger that was left straight, and its shreds
        self.new, self.axis = new, np.array([*c, np.median(f[:, 2])]); self.turned = np.degrees(np.arctan2(-d[:, 1], -d[:, 0])) % 360; return self.axis
    def wrap(self):
        """Open fingers laid round the haft."""
        q, g, n = self.q, self.g, self.n; soft = self.fingers & ~self.thumb & ~self.loose; rim = (g > .82 * self.cut) & ~self.thumb & ~self.loose
        z0, z1 = np.quantile(q[soft, 2], [.05, .95]); Z = np.linspace(z0, z1, 9); r = q[rim]; end = np.array([np.quantile(g[soft & (np.abs(q[:, 2] - z) < .011)], .97) for z in Z]); end = np.convolve(np.pad(end, 1, 'edge'), [.25, .5, .25], 'valid')
        ends = np.interp(q[:, 2], Z, end); u = np.clip((g - self.cut) / (ends - self.cut), -.4, 1.1); ur = u[rim]; U = np.linspace(0, 1, 15); C = np.zeros((9, 15, 2))
        for i, z in enumerate(Z):
            for k, t in enumerate(U): a = np.exp(-((r[:, 2] - z) / .014) ** 2 - ((ur - t) / .13) ** 2); C[i, k] = (a[:, None] * r[:, :2]).sum(0) / a.sum()
        for _ in range(3): C[:, 1:-1] = C[:, 1:-1] * .5 + (C[:, :-2] + C[:, 2:]) * .25
        D = np.gradient(C, axis=1); S = np.concatenate([np.zeros((9, 1)), np.cumsum(np.linalg.norm(np.diff(C, axis=1), axis=2), 1)], 1); T = D / np.linalg.norm(D, axis=2, keepdims=True); zi = np.clip((q[:, 2] - z0) / (z1 - z0), 0, 1) * 8; ui = np.clip(u, 0, 1) * 14; i0, k0 = np.minimum(zi.astype(int), 7), np.minimum(ui.astype(int), 13); fi, fk = (zi - i0)[:, None], (ui - k0)[:, None]
        at = lambda M: (M[i0, k0] * (1 - fi) + M[i0 + 1, k0] * fi) * (1 - fk) + (M[i0, k0 + 1] * (1 - fi) + M[i0 + 1, k0 + 1] * fi) * fk; c_, t_ = at(C), at(T); s_ = at(S[..., None])[:, 0]; t_ /= np.linalg.norm(t_, axis=1, keepdims=True); v_ = np.stack([t_[:, 1], -t_[:, 0]], 1); d = q[:, :2] - c_; along, out = (d * t_).sum(1), (d * v_).sum(1)
        half = np.clip(np.quantile(np.abs(out[soft]), .7), .004, .009); R = HAFT + half; K = C[:, 0]; tk = T[:, :3].mean((0, 1)); tk /= np.linalg.norm(tk); vk = np.array([tk[1], -tk[0]]); c = np.median(K, 0) - vk * (R + self.how.get('off', 0)) - tk * self.how.get('up', .004)
        s = np.linspace(0, S[:, -1].max(), 40); F, G, O = np.zeros((9, 40)), np.zeros((9, 40)), np.zeros(9)
        for i in range(9):
            p = K[i] - c; G[i] = R + (np.linalg.norm(p) - R) * np.exp(-s / .011); a = np.concatenate([[0], np.cumsum(np.diff(s) / G[i, 1:])]); whole = np.interp(S[i, -1], s, a); F[i] = np.degrees(np.arctan2(p[1], p[0])) % 360 + np.degrees(a) * min(1, np.radians(205) / whole); O[i] = np.degrees(np.arctan2(-T[i, 0, 0], T[i, 0, 1])) % 360
        si = np.clip(s_ / s[-1], 0, 1) * 39; k1 = np.minimum(si.astype(int), 38); fs = si - k1; f0 = fi[:, 0]; on = lambda M: (M[i0, k1] * (1 - f0) + M[i0 + 1, k1] * f0) * (1 - fs) + (M[i0, k1 + 1] * (1 - f0) + M[i0 + 1, k1 + 1] * f0) * fs
        phi, rad = on(F), on(G); own = O[i0] * (1 - f0) + O[i0 + 1] * f0; lean = np.radians(own + (phi - own) * smooth(0, .014, s_)); hat = lambda a: np.stack([np.cos(a), np.sin(a)], 1); m = soft; new = q.copy()
        new[m, :2] = (c + rad[:, None] * hat(np.radians(phi)) + np.clip(out, -half, None)[:, None] * hat(lean) + along[:, None] * hat(lean + np.pi / 2))[m]
        d = new[:, :2] - c; far = np.linalg.norm(d, axis=1).clip(1e-5); m = ~self.loose & (far < HAFT * 1.6); new[m, :2] = (c + d / far[:, None] * np.maximum(far, HAFT + .001 + .15 * far)[:, None])[m]
        self.new, self.axis = new, np.array([*c, np.median(q[soft, 2])]); d = new[:, :2] - c; self.turned = np.degrees(np.arctan2(-d[:, 1], -d[:, 0])) % 360; return self.axis
    def hinges(self):
        """Where the knuckles, the first joints and the thumb turn, and how much of every point follows each."""
        g, x, t, c = self.g, self.new, self.turned, self.axis; F = smooth(.92, 1.14, g / self.cut) * (~self.thumb & ~self.loose); T = F * smooth(100, 138, t) * (t < 330); H = np.zeros(self.n); mid = lambda m, d: x[m].mean(0) if m.any() else d
        k = mid((np.abs(g / self.cut - 1) < .08) & ~self.thumb & ~self.loose, c); b = mid((F > .5) & (np.abs(t - 118) < 16), c + [HAFT * .5, -HAFT, 0]); a = k
        if self.thumb.any(): g0 = np.quantile(g[self.thumb], .05); H = smooth(g0 - .002, g0 + .010, g) * self.thumb; a = mid(self.thumb & (g < g0 + .008), k)
        return {'Fingers': (k, F - T), 'Tips': (b, T), 'Thumb': (a, H)}


def hands(f, hero):
    sk = f.j['skins'][0]; nodes = f.j['nodes']; names = [nodes[i]['name'] for i in sk['joints']]; B = f.read(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float); M = np.linalg.inv(B); how = HAND[hero]; done = []
    pr = max((p for m in f.j['meshes'] for p in m['primitives'] if 'JOINTS_0' in p['attributes']), key=lambda p: f.j['accessors'][p['attributes']['POSITION']]['count']); at = pr['attributes']; D = {k: f.read(at[k]).astype(float) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0') if k in at}; P = D['POSITION']; I = f.read(pr['indices']).reshape(-1, 3).astype(int)
    W = np.zeros((len(P), len(names) + 6)); np.add.at(W, (np.repeat(np.arange(len(P)), 4), f.read(at['JOINTS_0']).astype(int).ravel()), f.read(at['WEIGHTS_0']).ravel()); W /= W.sum(1, keepdims=True); moved = np.zeros(len(P), bool)
    for s, k in (('R', 1), ('L', -1)):
        ih = names.index('Hand' + s); h = Hand(P, I, W[:, ih], M[ih], k, how); h.close(); out = lambda q: M[ih][:3, 3] + q * [k, 1, 1] @ M[ih][:3, :3].T
        arm = W[:, ih] + W[:, names.index('Forearm' + s)] + W[:, names.index('Weapon' + s)]; rest = arm > .3; rest[h.of] = False
        if how.get('roll'): q = (P[rest] - M[ih][:3, 3]) @ M[ih][:3, :3] * [k, 1, 1]; P[rest] = out(q + (roll(q, how['roll']) - q) * np.minimum(arm[rest] / .6, 1)[:, None]); moved |= rest
        P[h.of] = out(h.new[h.w]); moved[h.of] = True
        for bone, (p, w) in h.hinges().items():
            w = w[h.w]; j = len(names) + len(done); W[h.of, j] = w * W[h.of, ih]; W[h.of, ih] *= 1 - w if bone != 'Tips' else 1
            m = M[ih].copy(); m[:3, 3] = out(p[None])[0]; done.append((bone + s, 'Hand' + s if bone != 'Tips' else 'Fingers' + s, m))
        iw = names.index('Weapon' + s); M[iw][:3, 3] = out(h.axis[None])[0]; nodes[sk['joints'][iw]]['translation'] = (np.linalg.inv(M[ih]) @ M[iw])[:3, 3].tolist()
    W /= W.sum(1, keepdims=True); at_ = {n: M[i] for i, n in enumerate(names)}
    for name, parent, m in done:
        up = np.linalg.inv(at_[parent]) @ m; at_[name] = m; nodes.append(dict(name=name, translation=up[:3, 3].tolist())); i = len(nodes) - 1; nodes[next(j for j, n in enumerate(nodes) if n.get('name') == parent)].setdefault('children', []).append(i); sk['joints'].append(i)
    M = np.concatenate([M, np.stack([m for *_, m in done])]); sk['inverseBindMatrices'] = f.add(np.linalg.inv(M).transpose(0, 2, 1).reshape(-1, 16), 'MAT4', 5126)
    # the light follows the new shape
    w = np.unique(np.round(P, 5), axis=0, return_inverse=True)[1].ravel(); n = np.zeros((w.max() + 1, 3)); up = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); [np.add.at(n, w[I[:, c]], up) for c in range(3)]; n = n[w]; n /= np.linalg.norm(n, axis=1, keepdims=True).clip(1e-12); D['NORMAL'][moved] = n[moved]
    store(f, pr, D, W, I); f.j['asset'].setdefault('extras', {})['hands'] = True


if __name__ == '__main__':
    args = sys.argv[1:]; to = args.pop(args.index('--to') + 1) if '--to' in args else MODELS; args = [a for a in args if a != '--to']
    for hero in args:
        path = os.path.join(MODELS, hero + '.glb'); tmp = os.path.join(tempfile.gettempdir(), f'{hero}-hands.glb'); compress('--decode', path, tmp); f = File(tmp)
        if f.j['asset'].get('extras', {}).get('hands'): print(hero, 'has its hands closed')
        else: hands(f, hero); f.write(tmp); compress(tmp, os.path.join(to, hero + '.glb')); print(hero, 'hands closed')
        os.remove(tmp)
