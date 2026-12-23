"""Things that were built, not born: a rig for thick bodies without flesh, and what they are made of (coursed stone, cables, riveted plate)."""
from anatomy import *

X = lambda *v: V(*v)
mixv = lambda a, b, t: V(*a) * (1 - t) + V(*b) * t


def frame(H=1.9, hip=.17, shoulder=.40, neck=1.50, reach=(.52, .60, .60), knee=.24, foot=.25, waist=.80, elbow=(1.02, .02), wrist=(.62, .10), extra=None):
    """Rig of a biped H tall. reach: x of elbow, wrist and grip."""
    e, w, g = reach; d = dict(Root=(None, (0, 0, 0)), Pelvis=('Root', (0, waist, -.02)), Spine=('Pelvis', (0, waist + .12, -.02)), Chest=('Spine', (0, waist + .34, -.01)), Neck=('Chest', (0, neck, .04)), Head=('Neck', (0, neck + .07, .08)), Jaw=('Head', (0, neck + .08, .14)), ClavicleL=('Chest', (.14, neck - .06, 0)), ArmL=('ClavicleL', (shoulder, neck - .08, 0)), ForearmL=('ArmL', (e, *elbow)), HandL=('ForearmL', (w, *wrist)), WeaponL=('HandL', (g, wrist[0] - .11, wrist[1] + .04)), ThighL=('Pelvis', (hip, waist - .03, -.02)), ShinL=('ThighL', (knee, waist * .54, .03)), FootL=('ShinL', (foot, .10, -.04)), ToesL=('FootL', (foot + .01, .035, .12)), Skirt=('Pelvis', (0, waist, -.02)), Cape=('Chest', (0, neck - .1, -.28)), Hem=('Cape', (0, neck - .55, -.32)))
    d.update(extra or {}); out = {}
    for n, (p, a) in d.items():
        out[n] = (p, tuple(float(c) for c in a))
        if n.endswith('L') and n[:-1] + 'R' not in d: out[n[:-1] + 'R'] = ((p[:-1] + 'R' if p.endswith('L') else p), (-float(a[0]), float(a[1]), float(a[2])))
    return out, {k: V(*a) for k, (_, a) in out.items()}


def course(prim, a, b, h, n, deep=.018, wide=.007, jitter=.012, seed=0):
    """The volume prim laid in courses of stones along a→b: joints of depth `deep`, each stone a little in or out. h: height of a course; n: stones round it."""
    a, b = V(*a), V(*b); d = unit(b - a); u = unit(np.cross(d, (0, .1, 1) if abs(d[2]) < .9 else (1, 0, 0))); w = np.cross(d, u); a_, d_, u_, w_ = (q.astype(F) for q in (a, d, u, w)); tab = np.random.default_rng(seed).uniform(-1, 1, 512).astype(F)
    def f(x, y, z):
        px, py, pz = x - a_[0], y - a_[1], z - a_[2]; t = (px * d_[0] + py * d_[1] + pz * d_[2]) / F(h); p, q = px * u_[0] + py * u_[1] + pz * u_[2], px * w_[0] + py * w_[1] + pz * w_[2]; i = np.floor(t); R = np.sqrt(p * p + q * q) + F(1e-4); g = np.arctan2(p, q) / F(2 * np.pi) * n + (i % 2) * F(.5) + F(.13) * np.sin(i * 2.3 + seed); j = np.floor(g)
        e = np.minimum((F(.5) - np.abs(t - i - F(.5))) * F(h), (F(.5) - np.abs(g - j - F(.5))) * F(2 * np.pi / n) * R); k = ((i * 37 + (j % n) * 11 + 200) % 512).astype(int); return prim(x, y, z) + F(jitter) * tab[k] + F(deep) * np.clip(1 - e / F(wide), 0, 1) ** 2
    return Prim(prim.lo - jitter, prim.hi + jitter, f)


def rock(c, h, R=None, seed=0, chips=5, r=.012):
    """A dressed block that has been dropped a few times."""
    rng = np.random.default_rng(seed); c, h = V(*c), V(*h); R = np.eye(3) if R is None else np.asarray(R); p = box(c, h, R, r)
    for _ in range(chips): s = np.sign(rng.normal(size=3)); d = unit(s * rng.uniform(.4, 1, 3)); p = both(p, half(R @ d, c + R @ (s * h * rng.uniform(.80, .95, 3))))
    return p


def disc(a, b, r, rb=None):
    """A wheel, a drum, a wall round something: limb() with its ends sawn flat."""
    a, b = V(*a), V(*b); return both(both(limb(a, b, r, rb), half(a - b, a)), half(b - a, b))


def plated(pc, c, r, R, mat, bone, open_, t=.012, k=.002):
    """A curved plate: the shell of an ellipsoid kept where open_ says."""
    e = ball(c, r, R); pc.add(both(less(e, grow(e, -t)), open_), mat, bone, k); return pc


def cable(pc, a, b, r, mat, bone, sag=0., n=3):
    """A rope of wire between two points: strands wound round each other."""
    a, b = V(*a), V(*b); L = np.linalg.norm(b - a); d = unit(b - a); u = unit(np.cross(d, (.2, .1, 1))); w = np.cross(d, u); m = max(int(L / (r * 2.2)), 4); c = [a + (b - a) * t - V(0, sag * 4 * t * (1 - t), 0) for t in np.linspace(0, 1, m + 1)]
    for s in range(n): q = [p + (u * np.cos(i * .95 + s * 6.283 / n) + w * np.sin(i * .95 + s * 6.283 / n)) * r * .55 for i, p in enumerate(c)]; [pc.add(limb(e, f, r * .62), mat, bone) for e, f in zip(q, q[1:])]
    return pc


def rivets(pc, pts, r, mat, bone): [pc.add(ball(p, r), mat, bone, r * .2) for p in pts]; return pc
