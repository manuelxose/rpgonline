"""Jointed-leg bodies: rig and limbs for crabs, beetles, spiders and whatever stands on legs of shell. Left side is +X."""
from anatomy import *

X = lambda *v: V(*v)


def stand(base, legs, root='Pelvis', phase=None):
    """base: joints of the trunk. legs: [(hip, knee, foot)] of the left side. Gives BONES, LEGS and the joints as vectors."""
    J, out = dict(base), []
    for i, trio in enumerate(legs):
        for a, s in ((1, 'L'), (-1, 'R')):
            up = root
            for part, p in zip(('Hip', 'Knee', 'Foot'), trio): n = f'{part}{i}{s}'; J[n] = (up, (float(p[0] * a), float(p[1]), float(p[2]))); up = n
            out.append((f'Hip{i}{s}', f'Knee{i}{s}', f'Foot{i}{s}', ((i + (a < 0)) % 2 * .5 + i * .05) if phase is None else phase(i, a)))
    return J, out, {k: V(*p) for k, (_, p) in J.items()}


def leg(pc, JP, i, r, mat, joint=None, tip='claw', toe=.05, arch=.02, spines=0, seed=0, k=.004, long=.03):
    """Coxa, femur, tibia and tarsus. r: radii at hip, knee and ankle."""
    rng = np.random.default_rng(seed + i); h, n, f = JP[f'Hip{i}L'], JP[f'Knee{i}L'], JP[f'Foot{i}L']; A, B, C = f'Hip{i}L', f'Knee{i}L', f'Foot{i}L'; joint = joint or mat; up = X(0, 1, 0); out = unit((f - h) * (1, 0, 1)); e = f + out * toe; e[1] = .005; a, b, c = r
    pc.pair(ball(h, a * 1.25), joint, A).pair(path([h, h * .6 + n * .4 + up * arch, h * .2 + n * .8 + up * arch * .6, n], [a, a * 1.22, a * .98, b * .95], 6), mat, A, k).pair(ball(n + up * b * .1, b * 1.16), joint, B, k * .5)
    pc.pair(path([n, n * .7 + f * .3 + out * arch * .9, n * .3 + f * .7 + out * arch * .6, f], [b * .98, b * 1.06, (b + c) * .52, c], 6), mat, B, k).pair(ball(f, c * 1.18), joint, C, k * .5).pair(path([f, f * .5 + e * .5 + out * toe * .12, e], [c * .96, c * .72, c * .16]), tip, C, k * .5)
    for _ in range(spines):
        t = rng.uniform(.1, .95); femur = rng.random() < .45; p, q, w, s = (h, n, A, a) if femur else (n, f, B, b); m = p * (1 - t) + q * t + (up * arch if femur else out * arch * .8) * (1 - abs(2 * t - 1)); d = unit(np.cross(q - p, rng.normal(size=3)) + (q - p) * .6); pc.pair(limb(m + d * s * .6, m + d * (s + long * rng.uniform(.6, 1.2)), s * .20, .0009), tip, w, .002)
    return pc


def pincer(pc, at, d, side, L, w, mat, tooth, palm, thumb, gape=.35, k=.01, teeth=6):
    """Claw with a fixed finger and a thumb. d: where it points; side: towards the thumb; L: length; w: half width of the palm."""
    d = unit(d); side = unit(side - d * (side @ d)); up = np.cross(d, side); c = at + d * L * .30; R = np.stack([side, up, d], 1); pc.add(ball(c, (w, w * .62, L * .33), R), mat, palm, k).add(ball(at + d * L * .06, w * .45), mat, palm, k)
    fix = [c + d * L * .12 - side * w * .45, c + d * L * .42 - side * w * .72, c + d * L * .70 - side * w * .18]; mov = [c + d * L * .14 + side * w * .55, c + d * L * .42 + side * w * (.55 + gape), c + d * L * .66 + side * w * (.10 + gape * .55)]
    pc.add(path(fix, [w * .50, w * .36, w * .06], 8, (up, .82)), mat, palm, k).add(path(mov, [w * .40, w * .30, w * .06], 8, (up, .82)), mat, thumb, k * .4)
    for line, b, s in ((fix, palm, 1), (mov, thumb, -1)):
        q = curve(line, 10)
        for j in range(teeth): t = q[int((.32 + .60 * j / teeth) * (len(q) - 1))]; r = w * (.17 - .014 * j) * (1.35 if j == 1 else 1); pc.add(ball(t + side * s * w * (.30 - .035 * j), (r, r * .9, r)), tooth, b, r * .5)
    return pc


def lace(pc, bone, O, tip, back, vein, web, r=.006, n=6, holes=9, seed=0, up=(0, 1, 0), thick=.0022, sag=.02):
    """Insect wing: a leading vein from O to tip, a fan of veins swept towards back, membrane between them, and the cells it has lost."""
    rng = np.random.default_rng(seed); O, tip, back, up = V(*O), V(*tip), V(*back), V(*up); L = np.linalg.norm(tip - O); a = unit(tip - O); b = back - O; b = b - a * (b @ a) * .2; w = np.linalg.norm(b); nrm = unit(np.cross(a, b)); nrm = nrm if nrm @ up > 0 else -nrm
    rim = [O + a * L * u + unit(b) * w * v + nrm * sag * np.sin(np.pi * u) for u, v in ((.02, .12), (.10, .62), (.30, .98), (.55, 1.), (.78, .80), (.94, .42), (1., .06))]; lead = [O, O + a * L * .35 - unit(b) * w * .10 + nrm * sag, O + a * L * .72 - unit(b) * w * .07 + nrm * sag * .8, O + a * L * 1.0]
    c = curve(rim, 5); e = curve(lead, 8); fan = lambda t: V(*[np.interp(t, np.linspace(0, 1, len(c)), c[:, i]) for i in range(3)]); edge = lambda t: V(*[np.interp(t, np.linspace(0, 1, len(e)), e[:, i]) for i in range(3)])
    P = [np.array([edge(u) for u in np.linspace(0, 1, 9)]), np.array([fan(u) for u in np.linspace(0, 1, 9)])]
    for i in range(8):
        p, q, s, t = P[0][i], P[0][i + 1], P[1][i + 1], P[1][i]; pc.add(tri(p, q, s, thick), web, bone); np.linalg.norm(p - t) > .004 and pc.add(tri(p, s, t, thick), web, bone)
    for _ in range(holes): u = rng.uniform(.25, .92); v = rng.uniform(.45, 1.02); pc.cut(ball(edge(u) * (1 - v) + fan(u) * v, (w * rng.uniform(.04, .10),) * 3))
    pc.add(path(lead, [r * 1.7, r * 1.4, r, r * .5], 8), vein, bone, r * .5); lines = [curve([O + a * L * .03, (O + a * L * .1) * .3 + edge(.3 + .1 * j / n) * .25 + fan((j + .7) / n) * .45, fan((j + .7) / n)], 6) for j in range(n)]
    for j, l in enumerate(lines): pc.add(path(l[::3], [r * (1.1 - .6 * k / max(len(l[::3]) - 1, 1)) for k in range(len(l[::3]))], 3), vein, bone, r * .4)
    for l, m in zip(lines, lines[1:]):
        for t in (.45, .68, .88): i = int(t * (len(l) - 1)); pc.add(limb(l[i], m[i], r * .42), vein, bone)
    pc.add(path(rim, r * .5, 5), vein, bone); return pc
