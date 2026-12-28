"""Rock faces for Caladen's gorge: a sheet hung along a line in plan and broken the way rock breaks, in blocks, beds and ledges."""
from village import *


@njit(cache=True)
def broken(u, v, s, size, tall):
    """The block a point of the face belongs to: how far it stands out and which way it tips, and the way to its nearest joint."""
    a, b = u / size, v / (size * tall); i0, j0 = int(math.floor(a)), int(math.floor(b)); d1 = d2 = 9.; w = 0.
    for j in range(j0 - 1, j0 + 2):
        for i in range(i0 - 1, i0 + 2):
            x, y = i + .1 + .8 * h3(i, j, 1, s), j + .1 + .8 * h3(i, j, 2, s); d = math.hypot(a - x, b - y)
            if d < d1: d2 = d1; d1 = d; w = h3(i, j, 3, s) - .5 + (a - x) * (h3(i, j, 4, s) - .5) * 1.3 + (b - y) * (h3(i, j, 5, s) - .65) * 1.1
            elif d < d2: d2 = d
    return w, d2 - d1


@njit(cache=True)
def relief(U, V, s, rough):
    """How far a face stands out at each point, and how open the rock is there."""
    r, c = U.shape; D, C = np.empty((r, c)), np.empty((r, c))
    for j in range(r):
        for i in range(c):
            u, v = U[j, i], V[j, i]; w = fbm(u * .45, v * .45, 3., s, 0, 3, False); q = (v + w * 1.3 + .35 * fbm(u * 1.3, 2., v * .2, s + 2, 0, 2, False)) / 1.15; f = q - math.floor(q)
            a, e = broken(u + w * .5, v + w * .4, s, 1.9, 1.35); b, g = broken(u + a * .4, v - a * .3, s + 7, .72, 1.1); c_, h = broken(u - b * .3, v + b * .3, s + 13, .27, 1.)
            ledge = -.16 * (math.floor(q) + min(1., max(0., (f - .80) / .20))) # each bed steps back over the one below
            D[j, i] = rough * (1.1 * fbm(u * .32, v * .25, 9., s + 1, 0, 3, False) + 1.25 * a + .50 * b + .13 * c_ + .06 * fbm(u * 4.1, v * 4.1, 1., s + 3, 0, 3, False)) + ledge
            C[j, i] = min(1., e / .10) * (.5 + .5 * min(1., g / .12)) * (.8 + .2 * min(1., h / .12))
    return D, C


@njit(cache=True)
def crop(X, Z, walk, bed, seed):
    """Rock coming up through the ground of cells nobody crosses: its height at each point, in broken blocks, sinking away here and there."""
    r, c = X.shape; H, C = np.zeros((r, c)), np.ones((r, c)); h, w = walk.shape
    for j in range(r):
        for i in range(c):
            x, z = X[j, i], Z[j, i]; u, v = int(x), int(z)
            if u < 0 or v < 0 or u >= w or v >= h or not bed[v, u]: continue
            d = 2.5
            for b in range(max(0, v - 2), min(h, v + 3)):
                for a in range(max(0, u - 2), min(w, u + 3)):
                    if not bed[b, a]: d = min(d, math.hypot(max(0., a - x, x - a - 1), max(0., b - z, z - b - 1)))
            q, e = broken(x + .4 * fbm(x * .8, 1., z * .8, seed, 0, 2, False), z, seed + 3, .95, 1.); p, g = broken(x - q * .3, z + q * .3, seed + 9, .36, 1.)
            k = min(1., max(0., fbm(x * .23, 5., z * .23, seed + 17, 0, 3, False) * 3.4 + .62)); k = k * k * (3 - 2 * k); t = min(1., max(0., (d - .10 - .10 * p) / .26)); t = t * t * (3 - 2 * t)
            H[j, i] = k * t * (.62 + .30 * min(1.6, d) + 1.25 * q + .42 * p + .08 * fbm(x * 4., 2., z * 4., seed, 0, 3, False)) - .34 * k * t * math.exp(-(e / .09) ** 2) - .10 * k * t * math.exp(-(g / .07) ** 2)
            C[j, i] = min(1., e / .13) * (.55 + .45 * min(1., g / .12))
    return H, C


# where the stream breaks: x, z, radius
STONES = ((10.05, 12.35, 0.34), (12.9, 13.75, 0.42), (10.1, 15.3, 0.3), (12.85, 16.8, 0.36), (11.6, 17.95, 0.3), (9.1, 20.2, 0.4), (11.95, 21.4, 0.32), (9.15, 23.6, 0.36), (11.7, 25.2, 0.4), (12.3, 27.4, 0.45), (13.6, 29.2, 0.4), (9.3, 6.2, 0.5), (12.5, 4.6, 0.42), (10.5, 2.3, 0.55), (12.9, 1.2, 0.5), (11.7, -1.4, 0.45))


class Rock(House):
    def __init__(self, seed): super().__init__(seed); self.stand = []

    def scarp(self, path, seed, rough=1., step=.085, lean=.05, cap=1.5, tone=1., slot='crag'):
        """A face along `path` (x, z, foot, top), open to the right hand of whoever walks it as in `Wall`; its head folds back into the land."""
        P = np.asarray(path, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T))]; m = int(s[-1] / step) + 1; u = np.linspace(0, s[-1], m); X = np.column_stack([np.interp(u, s, P[:, k]) for k in range(4)])
        for _ in range(int(.5 / step) ** 2): X[1:-1] = (X[:-2] + 2 * X[1:-1] + X[2:]) / 4
        d = unit(np.column_stack([np.gradient(X[:, 0]), np.zeros(m), np.gradient(X[:, 1])])); n = np.cross(d, UP); top = X[:, 3] + np.array([.55 * nz(a * .5, seed, 1.) + .22 * nz(a * 1.7, seed, 5.) for a in u]) * rough
        rows = max(6, int(np.max(top - X[:, 2]) / step)); t = np.linspace(0, 1, rows); k = np.linspace(0, 1, max(4, int(cap / step / 1.3)))[1:]
        Y = X[:, 2] + (top - X[:, 2]) * t[:, None]; D, C = relief(np.broadcast_to(u, Y.shape).copy(), Y, seed, rough); D -= D[0].mean() * .5 + np.median(D[:3], axis=0) * .5; D -= lean * (Y - X[:, 2])
        ends = np.clip(np.minimum(u, u[-1] - u) / 1.0, 0, 1) ** .5; D = D * (.25 + .75 * ends) - (1 - ends) * .7
        G = np.stack([X[:, 0], np.zeros(m), X[:, 1]], -1) + Y[..., None] * UP + D[..., None] * n
        back = np.stack([G[-1] - n * cap * a + UP * (.10 * math.sin(a * 3.) - 1.1 * a ** 2.2) + UP * np.array([.10 * nz(q * 1.9, a * 3, seed + 3.) for q in u])[:, None] for a in k]); G = np.vstack([G, back]); C = np.vstack([C, np.repeat(C[-1:], len(k), 0)])
        blur = D.copy()
        for ax in (0, 1):
            for _ in range(5): blur = (np.roll(blur, 1, ax) + blur + np.roll(blur, -1, ax)) / 3
        cave = np.vstack([np.clip(1 + (D - blur) * 3.2, .35, 1.45), np.ones((len(k), m))]); hue = np.array([[nz(a * .35, b * .35, seed + 11.) for a in u[::4]] for b in np.linspace(0, 6, len(G))]); hue = np.repeat(hue, 4, 1)[:, :m]; hue = np.pad(hue, ((0, 0), (0, m - hue.shape[1])), 'edge')
        col = (np.array((.96, .92, .86)) * tone + hue[..., None] * np.array((.75, .50, .20))) * (cave * (.45 + .55 * C))[..., None]; self.grid(slot, G, np.clip(col, .05, 1.9), flip=True); return G

    def scree(self, pts, seed, col=1.):
        """What has come off a face, heaped at its foot: (x, z, y, size)."""
        r = self.rnd
        for i, (x, z, y, s) in enumerate(pts): self.rock('crag', (x, y + s * .18, z), np.array((1.25, .85, 1.05)) * s * r.uniform(.8, 1.2, 3), seed + i, (12, 8) if s < .5 else (20, 14), .35, col * r.uniform(.75, 1.1), (r.uniform(-.3, .3), r.uniform(-.3, .3)))

    def crops(self, rows, taken, seed=5, step=.125, out=((0, 4), (2, 9))):
        """Crags along the edges of play and `out` cells past the board (north and south, west and east); returns the cells they fill."""
        (n0, n1), (w0, w1) = out; high_, wide = len(rows), len(rows[0]); A = np.pad(np.array([list(q) for q in rows]), out, constant_values='#'); taken = [(a + w0, b + n0, c + w0, d + n0) for a, b, c, d in taken]
        walk = ~np.isin(A, list('o#wWYb&')); bed = np.isin(A, ['o', '#'])
        for a, b, c, d in taken: bed[max(0, b):d + 1, max(0, a):c + 1] = False
        near = np.zeros_like(bed); [near.__ior__(np.roll(walk, (j, i), (0, 1))) for j in (-2, -1, 0, 1, 2) for i in (-2, -1, 0, 1, 2)]; near[21 + n0:] = True; near[:, w0 + wide:] = True; bed &= near; bed[[0, -1]] = False; bed[:, [0, -1]] = False; h, w = bed.shape
        x = np.arange(0, w, step) + step / 2; z = np.arange(0, h, step) + step / 2; X, Z = np.meshgrid(x, z); H, C = crop(X, Z, walk, bed, seed); X, Z = X - w0, Z - n0; P = np.stack([X, H - .05, Z], -1); N = unit(np.cross(np.gradient(P, axis=0), np.gradient(P, axis=1)))
        i = np.arange(X.size).reshape(X.shape); q = np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4); q = q[(H.ravel()[q] > .04).any(1)]; use = np.unique(q); at = np.zeros(X.size, int); at[use] = np.arange(len(use)); q = at[q]
        hue = np.array([nz(a * .3, b * .3, seed + 2.) for a, b in zip(X.ravel()[use], Z.ravel()[use])]); col = (np.array((.96, .93, .87)) + hue[:, None] * np.array((.5, .34, .14))) * (.42 + .58 * C.ravel()[use])[:, None]
        self.add('crag', P.reshape(-1, 3)[use], N.reshape(-1, 3)[use], np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]), np.clip(col, .05, 1.9), fold=np.column_stack([X.ravel()[use], Z.ravel()[use], np.full(len(use), -1.)]))
        n = round(1 / step); high = H.reshape(h, n, w, n).mean((1, 3)); return [[a - w0, b - n0] for b in range(h) for a in range(w) if high[b, a] > .22]

    def gorge(self):
        for i, (x, z, r) in enumerate(STONES): self.rock('crag', (x, -.34, z), (r * 2.1, r * 1.9, r * 1.9), 300 + i, (22, 14), .4, np.array((.62, .62, .58)) * self.rnd.uniform(.85, 1.1))
        # the head of the gorge: town rock on the west, the wall the fall comes over, the barbican's rock on the east
        self.scarp([(7.35, 4.3, -.9, 5.9), (7.25, 1.6, -.9, 6.2), (7.3, .2, -.9, 6.6), (8.2, -1.0, -.9, 7.1), (9.9, -2.7, -.9, 7.3), (11.2, -4.0, -.9, 7.4), (13.0, -4.6, -.9, 7.2), (14.6, -3.2, -.9, 6.8), (15.1, -.6, -.9, 6.4), (15.2, 1.8, -.9, 6.1), (15.35, 4.3, -.9, 5.4)], 3, 1.0, cap=2.2)
        # under the town, south of the bridge
        self.scarp([(-9., 14.6, .5, 7.0), (-5., 13.4, .4, 6.9), (-1.5, 12.3, .5, 6.7), (1.2, 11.75, .4, 6.6), (3.6, 11.4, .2, 6.7), (4.6, 11.0, -.2, 6.6), (5.15, 10.4, -.6, 6.3), (5.25, 9.4, -.8, 5.4), (5.25, 7., -.8, 5.2), (5.2, 4., -.8, 5.2)], 11, .8, cap=1.6)
        # under the barbican and the field: a lower face, a terrace, and the upper one
        self.scarp([(16.75, 9.9, -.6, 3.2), (17.4, 10.9, -.5, 3.5), (18.8, 12.0, -.2, 3.5), (19.2, 13.6, .0, 3.4), (19.4, 15.0, .2, 3.3), (20.6, 15.5, .6, 3.2), (22.6, 15.45, 1.1, 3.3), (24.6, 15.4, 1.7, 3.4), (26.6, 15.3, 2.3, 3.6)], 23, .8, cap=1.6)
        self.scarp([(17.3, 10.2, 2.2, 5.3), (18.5, 11.3, 2.3, 5.7), (20.6, 12.2, 2.4, 5.6), (22.8, 13.0, 2.5, 5.5), (24.6, 13.9, 2.5, 5.3), (25.7, 14.3, 2.7, 5.0), (26.6, 14.5, 3.4, 4.6)], 31, .85, cap=1.2)
        # between the field and the camp
        self.scarp([(30.5, 15.1, 2.3, 4.9), (31.4, 16.3, 1.9, 5.1), (33.4, 17.05, 1.6, 5.3), (35.4, 17.25, 1.6, 5.4), (37.2, 16.85, 1.6, 5.3), (38.2, 15.6, 2.0, 5.0), (38.0, 13.9, 2.8, 4.9)], 43, .45, lean=.10, cap=1.3)
        r = self.rnd; self.scree([(16.3, 11.9, .1, .55), (17.3, 12.0, .3, .8), (18.4, 13.2, .4, .5), (18.6, 15.6, .8, .65), (19.4, 16.4, .9, .9), (18.4, 16.4, .8, .45), (24.4, 16.5, 2.3, .9), (25.4, 16.4, 2.5, .6), (23.6, 15.9, 2.1, .4), (6.4, 12.1, .9, .75), (5.2, 11.7, 1.0, .5), (2.6, 12.0, 1.2, .6), (.6, 12.3, 1.5, .8), (8.45, 10.75, -.1, 1.55), (7.7, 11.45, .1, .95), (9.15, 11.45, -.25, .6), (9.0, 9.9, -.4, .8), (14.6, 10.7, -.1, .55), (8.1, 2.6, -.2, .7), (8.3, .9, -.3, .5), (14.1, 1.2, -.2, .8), (13.7, -1.8, -.2, .6), (14.2, 3.2, -.1, .5), (3.5, 11.6, .8, 1.35), (2.2, 11.8, 1.0, 1.1), (4.7, 11.4, .5, .95), (3.9, 10.35, 4.4, .95), (4.7, 10.25, 4.5, .75), (3.1, 10.7, 4.3, 1.0),
            (31.6, 16.5, 3.0, .7), (32.6, 16.9, 3.0, .95), (33.9, 17.1, 2.9, .7), (35.1, 17.2, 2.9, 1.05), (36.4, 17.0, 2.9, .8), (37.6, 16.6, 3.0, .6), (38.2, 15.6, 3.3, .7)], 50)
