"""Long bodies: a spine from tail to neck that knows its thickness, its bones and which side is the belly; and a salamander's head."""
from anatomy import *

X = lambda *v: V(*v)


class Coil:
    """spine: [(bone, (x, y, z), radius)] from the tip of the tail to the head."""
    def __init__(s, spine):
        s.names = [b for b, _, _ in spine]; p = np.array([a for _, a, _ in spine], float); s.line = curve(p, 12); s.acc = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(s.line, axis=0), axis=1))]); s.L = s.acc[-1]; k = [int(np.argmin(((s.line - q) ** 2).sum(1))) for q in p]; s.at_joint = s.acc[k]; s.rad = np.array([r for _, _, r in spine], float); s.tan = np.array([unit(v) for v in np.gradient(s.line, axis=0)])
    def at(s, u): u = u * s.L; return np.array([np.interp(u, s.acc, s.line[:, a]) for a in range(3)])
    def way(s, u): return unit([np.interp(u * s.L, s.acc, s.tan[:, a]) for a in range(3)])
    def up(s, u): t = s.way(u); e = V(0, 1, 0) - t * t[1]; e = e if np.linalg.norm(e) > .25 else V(0, 0, -1) - t * -t[2]; return unit(e)
    def r(s, u): return float(np.interp(u * s.L, s.at_joint, s.rad))
    def bone(s, u): return s.names[int(np.argmin(np.abs(s.at_joint - u * s.L)))]
    def skin(s, pc, mat, n=70, k=.012, flat=None, u0=0., u1=1., swell=0., period=1):
        """Lays the body as short limbs; swell and period give it rings."""
        us = np.linspace(u0, u1, n)
        for i, (a, b) in enumerate(zip(us, us[1:])): w = 1 + swell * (abs(np.sin(np.pi * i / period)) - .5); v = 1 + swell * (abs(np.sin(np.pi * (i + 1) / period)) - .5); pc.add(limb(s.at(a), s.at(b), s.r(a) * w, s.r(b) * v, flat), mat, s.bone((a + b) / 2), k)
        return pc
    def near(s, P):
        """For each point: place along the spine 0..1, and 1 on the belly, 0 on the back."""
        u, b = np.empty(len(P), F), np.empty(len(P), F); L = s.line.astype(F); ups = np.array([s.up(a / s.L) for a in s.acc]).astype(F)
        for c in range(0, len(P), 60000): q = P[c:c + 60000]; i = ((q[:, None] - L[None]) ** 2).sum(2).argmin(1); d = q - L[i]; u[c:c + 60000] = s.acc[i] / s.L; b[c:c + 60000] = step(.30, -.50, (d * ups[i]).sum(1) / (np.linalg.norm(d, axis=1) + .01))
        return u, b


def salamander(pc, at, Q, s, mats, head, jaw=None, gape=16, gills=3, seed=0, crest=None, sweep=1.):
    """Broad blind head. mats: skin, pale, gum, tongue, tooth, gill. crest: material of a ridge of potsherds."""
    rng = np.random.default_rng(seed); skin, pale, gum, tongue, tooth, gill = mats; jaw = jaw or head; O = V(*at); Y = lambda x, y, z: O + Q @ (X(x, y, z) * s); JQ = Q @ euler(gape); A = O + Q @ (X(0, -.035, .01) * s); Z = lambda x, y, z: A + JQ @ (X(x, y, z) * s); B = lambda *r: tuple(a * s for a in r)
    pc.add(ball(Y(0, .012, .02), B(.120, .068, .115), Q), skin, head, .03 * s).add(path([Y(0, .010, .07), Y(0, .002, .17), Y(0, -.008, .235)], [.056 * s, .046 * s, .034 * s], 8, (Q @ X(1, 0, 0), 2.0)), skin, head, .03 * s)
    for m in (1, -1):
        pc.add(ball(Y(.088 * m, -.004, .01), B(.052, .050, .080), Q), skin, head, .02 * s).add(ball(Y(.062 * m, .054, .085), B(.024, .013, .026), Q), pale, head, .014 * s).cut(ball(Y(.026 * m, .022, .262), B(.007, .006, .010), Q), .003 * s)  # eyes grown over; nostrils
        pc.add(path([Z(.098 * m, .002, -.02), Z(.098 * m, -.014, .07), Z(.066 * m, -.014, .165), Z(.016 * m, -.010, .212)], [.026 * s, .024 * s, .020 * s, .017 * s]), skin, jaw, .012 * s)
        for i in range(gills):  # feathered gills
            a = (.10, -.02, -.13)[i % 3]; b = Y(.108 * m, .030 + a * .35, -.035 - .016 * i); d = unit(Q @ X(m, .55 + a * 3.2, -.75)); L = (.150, .175, .150)[i % 3] * s * sweep; q = curve([b, b + d * L * .55 + Q @ X(0, .10 * L, 0), b + d * L + Q @ X(0, -.12 * L, -.10 * L)], 7); pc.add(path([q[0], q[len(q) // 2], q[-1]], [.0135 * s, .0095 * s, .0035 * s]), gill, head, .006 * s)
            for j in range(3, len(q) - 1, 2):
                e = q[j]; pc.add(limb(e, e + Q @ (X(.004 * m, -.040 - .010 * rng.random(), -.012) * s), .0052 * s, .0018 * s), gill, head, .002 * s).add(limb(e, e + Q @ (X(.010 * m, .030, -.014) * s), .0048 * s, .0018 * s), gill, head, .002 * s)
    pc.cut(union(box(Y(0, -.046, .15), B(.080, .012, .105), Q, .010 * s), box(Y(0, -.044, .03), B(.090, .010, .06), Q, .008 * s)), .005 * s, gum)
    pc.add(path([Z(0, -.024, .0), Z(0, -.026, .10), Z(0, -.018, .20)], [.034 * s, .030 * s, .021 * s], 6, (Q @ X(1, 0, 0), 2.2)), skin, jaw, .02 * s).add(path([Z(0, -.004, .02), Z(0, .008, .10), Z(0, .0, .165)], [.022 * s, .024 * s, .012 * s], 6, (Q @ X(1, 0, 0), 1.7)), tongue, jaw, .003 * s)
    for i in range(12):
        t = i / 11; z = .045 + .185 * t; w = .100 * np.sqrt(max(1 - (t * .93) ** 2.6, .04))
        for m in (1, -1): pc.add(path([Y(w * m, -.030, z), Y(w * m, -.050, z + .002), Y(w * .97 * m, -.060, z - .004)], [.0062 * s, .0046 * s, .0010 * s]), tooth, head, .0015 * s).add(path([Z(w * .93 * m, .002, z - .015), Z(w * .92 * m, .022, z - .014)], [.0058 * s, .0011 * s]), tooth, jaw, .0015 * s)
    if crest:
        for i in range(5): h = (.060, .085, .095, .080, .055)[i] * s; b = Y(0, .058 + .006 * i, .085 - .050 * i); u = unit(Q @ X(0, 1, -.55)); R = Q @ euler(-26 - 6 * i, 0, rng.uniform(-5, 5)); pc.add(plate([(-.030 * s, -.02 * s), (-.034 * s, h * .55), (-.006 * s, h), (.026 * s, h * .7), (.030 * s, -.02 * s)], b, R @ X(0, 0, 1), R @ X(0, 1, 0), .0085 * s, .35), crest, head, .004 * s)
    return pc
