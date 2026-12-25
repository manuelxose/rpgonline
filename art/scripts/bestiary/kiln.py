"""What the Order of the Crucible is made of: fired slip that has cracked, iron with soot on its shoulders, copper, and turned vessels."""
import matter as M
from golem import *

EMBER = M.C(1., .36, .06)


def glaze(tone=(.60, .55, .46), light=(.87, .82, .72), clay=(.33, .19, .12), size=.050, seed=5, heat=None, soot=.7, seam=None):
    """Glaze over red clay: it crazes, chips at the corners and keeps the soot in its hollows. heat(P): how much shows through the cracks. seam: metal the cracks were mended with."""
    def crack(P): e = cells(P + .010 * noise(P, .03, 9)[:, None], size, seed)[1]; return step(.060, .014, e) * step(-.55, .20, noise(P, size * 1.9, 3))
    def paint(s):
        n = fbm(s.P, .06, 3, 6); rgb = M.mix(M.C(*tone), M.C(*light), np.clip(.55 + .45 * n, 0, 1)); chip = step(.62, 1.0, s.edge + .45 * noise(s.P, .016, 4)); rgb = M.mix(rgb, M.C(*clay), .9 * chip); c = crack(s.P)
        dirt = np.clip(.75 * s.cav + .55 * (1 - s.ao) + .30 * step(.1, .8, fbm(s.P, .11, 3, 2)), 0, 1) * soot; rgb = M.mix(rgb, M.C(.060, .050, .046), .88 * dirt); rough = .34 + .48 * np.clip(chip + dirt, 0, 1)
        if seam: return M.mix(rgb, M.C(*seam), c), rough * (1 - c) + .30 * c, c
        h = 0 if heat is None else np.clip(heat(s.P), 0, 1) * c; rgb = M.mix(rgb, M.C(.045, .034, .030), .93 * c); return (rgb, rough, 0.) if heat is None else (M.mix(rgb, EMBER, .8 * h), rough, 0., (h * .95)[:, None] * EMBER)
    return M.Matter(paint, lambda P: (.0004 if seam else -.0016) * crack(P), lambda P: .0003 * noise(P, .009, 2))


def sooty(base, amount=.8, ash=.35):
    """Soot on what looks up, pale ash where it settles."""
    def paint(s):
        a = base.paint(s); up = step(.15, .85, s.N[:, 1] + .35 * noise(s.P, .05, 8)); rgb = M.mix(a[0], M.C(.028, .025, .024), amount * np.clip(.75 * up + .6 * s.cav, 0, 1)); f = ash * up * step(.1, .7, noise(s.P, .035, 12)); return (M.mix(rgb, M.C(.40, .37, .34), f), np.clip(a[1] + .35 * up + .2 * s.cav, 0, .97), a[2] * (1 - .8 * up)) + tuple(a[3:])
    return M.Matter(paint, base.relief, base.micro)


def lathe(c, prof, thick=None, R=None):
    """A vessel turned round the axis +Y of R through c. prof: (height, radius) from the bottom up. thick: hollow and open; None: solid."""
    c = V(*c); y_, r_ = (np.array(a, F) for a in zip(*prof)); lo, hi = y_[0], y_[-1]; M_ = (np.eye(3) if R is None else np.asarray(R)).astype(F); e = np.hypot(float(r_.max()) + (thick or 0), max(abs(lo), abs(hi))); e = V(e, e, e) if R is not None else V(1, 1, 1) * (float(r_.max()) + (thick or 0))
    def f(x, y, z):
        x, y, z = x - F(c[0]), y - F(c[1]), z - F(c[2]); X_, h, Z_ = (M_[0, i] * x + M_[1, i] * y + M_[2, i] * z for i in range(3)); d = np.sqrt(X_ ** 2 + Z_ ** 2) - np.interp(h, y_, r_).astype(F); d = np.abs(d) - F(thick / 2) if thick else d; return np.maximum(d, np.maximum(lo - h, h - hi)) * F(.78)
    return Prim(c - e, c + e, f) if R is not None else Prim(c + X(-e[0], lo, -e[0]), c + X(e[0], hi, e[0]), f)


def split(region, n, phase=0., gap=.0022, c=(0, 0), keep=0.):
    """The region parted into n tiles round the vertical through (x, z) = c; whole within keep of it."""
    def f(x, y, z): a = np.arctan2(x - F(c[0]), z - F(c[1])); r = np.sqrt((x - F(c[0])) ** 2 + (z - F(c[1])) ** 2); q = a * F(n / (2 * np.pi)) + F(phase); u = q - np.floor(q); return np.maximum(region(x, y, z), np.minimum(F(gap) - (F(.5) - np.abs(u - F(.5))) * F(2 * np.pi / n) * r, (r - F(keep)) if keep else F(9)))
    return Prim(region.lo, region.hi, f)


def funnel(pc, a, d, L, r, mat, bone, fire=None, flare=1.35):
    """A small vent: a pipe with a lip, hollow, and what burns at the bottom of it."""
    a, d = V(*a), unit(V(*d)); e = a + d * L; pc.add(limb(a - d * r, e, r, r * flare), mat, bone, r * .4).add(ring(e, d, r * flare, r * .26), mat, bone, r * .1).cut(limb(a + d * L * .35, e + d * r * 2, r * .66, r * flare * .84), .001)
    if fire: pc.add(ball(a + d * L * .34, r * .62), fire, bone)
    return pc
